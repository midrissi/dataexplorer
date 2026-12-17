import {
  addRelationsEntityNode,
  createEmptyRelationsDocument,
  entityKeyOf,
  entityNodeId,
  expandRelationsNode,
  hideRelationsNode,
  type RelationsDocument,
  selectRelationsNode,
  unlinkRelationsEdge,
  visibleRelationsNodes,
} from '@4d/entity-orbit'
import { useConfirm, useToast } from '@4d/ui'
import { Network } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { EmptyPanel } from '~/components/EmptyPanel'
import { ResizableHandle } from '~/components/ResizablePanel'
import { useTranslation } from '~/i18n'
import { api, formatThrownError } from '~/lib/api'
import { loadRelationsDocument, loadRelationsEntityHop } from '~/lib/entity-orbit/load-relations'
import { sanitizeForDuplication } from '~/lib/entitySanitizer'
import { getRelationsDetailsWidth, setRelationsDetailsWidth } from '~/lib/storage'
import { useDataclassCustomizations, useReadonlyMode } from '~/store/settings'
import {
  type EntityOrbitUiState,
  isDataclassTab,
  isEntityOrbitTab,
  useTabsStore,
} from '~/store/tabs'
import { EntityOrbitEmpty } from './EntityOrbitEmpty'
import { EntityOrbitError } from './EntityOrbitError'
import { EntityOrbitLoading } from './EntityOrbitLoading'
import { RelationsDetailsPanel } from './RelationsDetailsPanel'
import { RelationsGraphHeader } from './RelationsGraphHeader'
import { RelationsGraphLegend } from './RelationsGraphLegend'
import { RelationsGraphToolbar } from './RelationsGraphToolbar'
import { RelationsOrbitCanvas, type RelationsOrbitCanvasHandle } from './RelationsOrbitCanvas'
import {
  normalizeSelectionHistory,
  type SelectionHistoryEntry,
  type SelectionHistoryState,
} from './selection-history'
import { useRelationsSelectionHistory } from './use-relations-selection-history'

const DETAILS_MIN = 280
const DETAILS_MAX = 560
const DETAILS_DEFAULT = 360

function historyEntriesInDocument(
  history: SelectionHistoryState,
  document: RelationsDocument
): SelectionHistoryState {
  const entries = history.entries.filter((e) =>
    Boolean(document.nodes[e.selectedId] && document.nodes[e.orbitCenterId])
  )
  if (entries.length === 0) return { entries: [], index: -1 }
  const index = Math.min(entries.length - 1, Math.max(0, history.index))
  return { entries, index }
}

export function EntityOrbitTabView() {
  const { t } = useTranslation()
  const tabs = useTabsStore((state) => state.tabs)
  // Read the singleton Relations tab even when inactive so keep-alive does not
  // treat a tab switch as “no focus” and wipe / reload the graph.
  const orbitTab = useMemo(() => tabs.find(isEntityOrbitTab) ?? null, [tabs])
  const openEntityOrbitTab = useTabsStore((state) => state.openEntityOrbitTab)
  const setEntityOrbitUi = useTabsStore((state) => state.setEntityOrbitUi)
  const readonlyMode = useReadonlyMode()
  const customizations = useDataclassCustomizations()
  const { confirm, ConfirmDialog } = useConfirm()
  const toast = useToast()
  const canvasRef = useRef<RelationsOrbitCanvasHandle>(null)
  const [zoomState, setZoomState] = useState({ canZoomIn: true, canZoomOut: true })
  const [canvasZoom, setCanvasZoom] = useState(1)
  const [pendingZoom, setPendingZoom] = useState<number | null>(null)
  const zoomPersistTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const latestCanvasZoomRef = useRef(1)
  const handleZoomChange = useCallback(
    (state: { zoom: number; canZoomIn: boolean; canZoomOut: boolean }) => {
      latestCanvasZoomRef.current = state.zoom
      // Toolbar flags update immediately; debounced zoom avoids writing the
      // persisted tabs store (and re-rendering the shell) on every wheel tick.
      setZoomState((prev) =>
        prev.canZoomIn === state.canZoomIn && prev.canZoomOut === state.canZoomOut
          ? prev
          : { canZoomIn: state.canZoomIn, canZoomOut: state.canZoomOut }
      )
      if (zoomPersistTimerRef.current) clearTimeout(zoomPersistTimerRef.current)
      zoomPersistTimerRef.current = setTimeout(() => {
        zoomPersistTimerRef.current = null
        setCanvasZoom(latestCanvasZoomRef.current)
      }, 200)
    },
    []
  )

  useEffect(() => {
    return () => {
      if (zoomPersistTimerRef.current) {
        clearTimeout(zoomPersistTimerRef.current)
        zoomPersistTimerRef.current = null
      }
    }
  }, [])

  const [doc, setDoc] = useState<RelationsDocument>(createEmptyRelationsDocument)
  const [orbitCenterId, setOrbitCenterId] = useState('')
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null)
  const [entitiesByNode, setEntitiesByNode] = useState<Record<string, Record<string, unknown>>>({})
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [detailsWidth, setDetailsWidth] = useState(() => {
    if (typeof window === 'undefined') return DETAILS_DEFAULT
    const stored = getRelationsDetailsWidth()
    return Math.min(DETAILS_MAX, Math.max(DETAILS_MIN, stored))
  })
  const abortRef = useRef<AbortController | null>(null)
  const restoringRef = useRef(false)
  const persistReadyRef = useRef(false)
  const focusKey = orbitTab ? `${orbitTab.dataclassName ?? ''}\0${orbitTab.entityKey ?? ''}` : ''

  const {
    push: pushSelection,
    hydrate,
    back: historyBack,
    forward: historyForward,
    runWithoutPush,
    canGoBack,
    canGoForward,
    history,
  } = useRelationsSelectionHistory(focusKey)

  const hasSelection = tabs.some((tab) => isDataclassTab(tab) && Boolean(tab.selectedEntityId))

  const reload = useCallback(async () => {
    if (!orbitTab?.dataclassName || !orbitTab.entityKey) return
    abortRef.current?.abort()
    const ac = new AbortController()
    abortRef.current = ac
    setLoading(true)
    setError(null)
    persistReadyRef.current = false
    restoringRef.current = true
    try {
      const savedUi: EntityOrbitUiState | undefined = useTabsStore
        .getState()
        .tabs.find(isEntityOrbitTab)?.ui

      const result = await loadRelationsDocument(
        orbitTab.dataclassName,
        orbitTab.entityKey,
        ac.signal
      )
      if (ac.signal.aborted) return

      let nextDoc = result.document
      let nextEntities: Record<string, Record<string, unknown>> = {
        [result.document.rootId]: result.entity,
      }
      let nextCenter = result.document.rootId
      let nextSelected = result.document.rootId
      let nextHistory: SelectionHistoryState | null = null
      let nextZoom: number | null = null

      const wantedCenter = savedUi?.orbitCenterId
      if (
        wantedCenter &&
        wantedCenter !== result.document.rootId &&
        nextDoc.nodes[wantedCenter]?.kind === 'entity'
      ) {
        const node = nextDoc.nodes[wantedCenter]
        if (node?.kind === 'entity' && node.entityKey && !node.expanded) {
          try {
            const hop = await loadRelationsEntityHop(node.dataclassName, node.entityKey, ac.signal)
            if (ac.signal.aborted) return
            nextEntities = { ...nextEntities, [wantedCenter]: hop.entity }
            nextDoc = expandRelationsNode(nextDoc, wantedCenter, {
              entity: hop.entity,
              dataclassName: node.dataclassName,
              schema: hop.schema,
            })
            nextCenter = wantedCenter
          } catch {
            // Fall back to root center if the saved center cannot be expanded.
          }
        } else if (node?.kind === 'entity') {
          nextCenter = wantedCenter
        }
      }

      const wantedSelected = savedUi?.selectedId
      if (
        wantedSelected &&
        nextDoc.nodes[wantedSelected] &&
        !nextDoc.nodes[wantedSelected]?.hidden
      ) {
        nextSelected = wantedSelected
      } else {
        nextSelected = nextCenter
      }

      nextDoc = selectRelationsNode(nextDoc, nextSelected)

      if (savedUi?.selectionHistory) {
        nextHistory = historyEntriesInDocument(
          normalizeSelectionHistory(savedUi.selectionHistory),
          nextDoc
        )
      }

      if (typeof savedUi?.zoom === 'number' && Number.isFinite(savedUi.zoom) && savedUi.zoom > 0) {
        nextZoom = savedUi.zoom
      }

      if (ac.signal.aborted) return

      setDoc(nextDoc)
      setOrbitCenterId(nextCenter)
      setSelectedEdgeId(null)
      setEntitiesByNode(nextEntities)
      setPendingZoom(nextZoom)
      if (nextZoom != null) {
        latestCanvasZoomRef.current = nextZoom
        setCanvasZoom(nextZoom)
      }

      if (nextHistory && nextHistory.entries.length > 0) {
        hydrate(nextHistory)
      } else if (nextSelected && nextCenter) {
        pushSelection({ selectedId: nextSelected, orbitCenterId: nextCenter })
      }
    } catch (err) {
      if (ac.signal.aborted) return
      setError(err instanceof Error ? err.message : t('entityOrbit.loadError'))
    } finally {
      restoringRef.current = false
      persistReadyRef.current = true
      if (!ac.signal.aborted) setLoading(false)
    }
  }, [hydrate, orbitTab?.dataclassName, orbitTab?.entityKey, pushSelection, t])

  useEffect(() => {
    persistReadyRef.current = false
  }, [])

  useEffect(() => {
    void reload()
    return () => abortRef.current?.abort()
  }, [reload])

  // Persist chrome (selection, center, zoom, history) onto the tab for session reload.
  useEffect(() => {
    if (!persistReadyRef.current || restoringRef.current) return
    if (pendingZoom != null) return
    if (!orbitTab?.dataclassName || !orbitTab.entityKey || !doc.rootId) return
    setEntityOrbitUi({
      selectedId: doc.selectedId,
      orbitCenterId: orbitCenterId || doc.rootId,
      zoom: canvasZoom,
      selectionHistory:
        history.index >= 0 && history.entries.length > 0
          ? { entries: history.entries, index: history.index }
          : undefined,
    })
  }, [
    canvasZoom,
    doc.rootId,
    doc.selectedId,
    history,
    orbitCenterId,
    orbitTab?.dataclassName,
    orbitTab?.entityKey,
    pendingZoom,
    setEntityOrbitUi,
  ])

  const selectedNode = doc.selectedId ? doc.nodes[doc.selectedId] : null
  const panelNode =
    !selectedEdgeId && selectedNode && selectedNode.kind !== 'nullRelation' ? selectedNode : null
  const selectedEntity =
    panelNode?.kind === 'entity' && panelNode.id ? (entitiesByNode[panelNode.id] ?? null) : null
  const selectedEdge = selectedEdgeId ? (doc.edges[selectedEdgeId] ?? null) : null
  const edgeSource = selectedEdge ? (doc.nodes[selectedEdge.source] ?? null) : null
  const edgeTarget = selectedEdge ? (doc.nodes[selectedEdge.target] ?? null) : null

  const { linkedCount, emptyCount } = useMemo(() => {
    let linked = 0
    let empty = 0
    for (const node of visibleRelationsNodes(doc)) {
      if (node.id === doc.rootId) continue
      if (node.kind === 'nullRelation') empty += 1
      else linked += 1
    }
    return { linkedCount: linked, emptyCount: empty }
  }, [doc])

  const ensureEntityLoaded = useCallback(
    async (nodeId: string) => {
      const node = doc.nodes[nodeId]
      if (node?.kind !== 'entity' || !node.entityKey) return
      if (entitiesByNode[nodeId]) return
      try {
        const hop = await loadRelationsEntityHop(node.dataclassName, node.entityKey)
        setEntitiesByNode((prev) => ({ ...prev, [nodeId]: hop.entity }))
      } catch {
        // keep selection; panel may stay empty
      }
    },
    [doc.nodes, entitiesByNode]
  )

  /** Select entity for props only — does not expand or recenter. */
  const applySelectEntity = useCallback(
    async (nodeId: string) => {
      const node = doc.nodes[nodeId]
      if (!node || node.hidden || node.kind === 'nullRelation') return
      setSelectedEdgeId(null)
      setDoc((d) => selectRelationsNode(d, nodeId))
      await ensureEntityLoaded(nodeId)
    },
    [doc.nodes, ensureEntityLoaded]
  )

  const handleSelectNode = useCallback(
    async (nodeId: string) => {
      pushSelection({ selectedId: nodeId, orbitCenterId: orbitCenterId || doc.rootId })
      await applySelectEntity(nodeId)
    },
    [applySelectEntity, doc.rootId, orbitCenterId, pushSelection]
  )

  const makeCenter = useCallback(
    async (nodeId: string) => {
      const node = doc.nodes[nodeId]
      if (!node || node.hidden || node.kind !== 'entity' || !node.entityKey) return

      setSelectedEdgeId(null)
      setOrbitCenterId(nodeId)
      setDoc((d) => selectRelationsNode(d, nodeId))
      pushSelection({ selectedId: nodeId, orbitCenterId: nodeId })

      if (node.expanded) {
        await ensureEntityLoaded(nodeId)
        return
      }

      setLoading(true)
      try {
        const hop = await loadRelationsEntityHop(node.dataclassName, node.entityKey)
        setEntitiesByNode((prev) => ({ ...prev, [nodeId]: hop.entity }))
        setDoc((d) =>
          expandRelationsNode(selectRelationsNode(d, nodeId), nodeId, {
            entity: hop.entity,
            dataclassName: node.dataclassName,
            schema: hop.schema,
          })
        )
      } catch (err) {
        setError(err instanceof Error ? err.message : t('entityOrbit.loadError'))
      } finally {
        setLoading(false)
      }
    },
    [doc.nodes, ensureEntityLoaded, pushSelection, t]
  )

  const handleHistorySelect = useCallback(
    async (entry: SelectionHistoryEntry | null) => {
      if (!entry) return
      await runWithoutPush(async () => {
        setSelectedEdgeId(null)
        const centerNode = doc.nodes[entry.orbitCenterId]
        if (
          centerNode?.kind === 'entity' &&
          centerNode.entityKey &&
          !centerNode.expanded &&
          entry.orbitCenterId !== doc.rootId
        ) {
          setLoading(true)
          try {
            const hop = await loadRelationsEntityHop(centerNode.dataclassName, centerNode.entityKey)
            setEntitiesByNode((prev) => ({ ...prev, [entry.orbitCenterId]: hop.entity }))
            setOrbitCenterId(entry.orbitCenterId)
            setDoc((d) =>
              expandRelationsNode(selectRelationsNode(d, entry.selectedId), entry.orbitCenterId, {
                entity: hop.entity,
                dataclassName: centerNode.dataclassName,
                schema: hop.schema,
              })
            )
          } catch (err) {
            setError(err instanceof Error ? err.message : t('entityOrbit.loadError'))
            setOrbitCenterId(entry.orbitCenterId)
            await applySelectEntity(entry.selectedId)
          } finally {
            setLoading(false)
          }
          return
        }
        setOrbitCenterId(entry.orbitCenterId)
        await applySelectEntity(entry.selectedId)
      })
    },
    [applySelectEntity, doc.nodes, doc.rootId, runWithoutPush, t]
  )

  const handleRemove = useCallback(
    (nodeId: string) => {
      if (selectedEdgeId && doc.edges[selectedEdgeId]?.target === nodeId) {
        setSelectedEdgeId(null)
      }
      const nextCenter = orbitCenterId === nodeId && doc.rootId ? doc.rootId : orbitCenterId
      if (nextCenter !== orbitCenterId) setOrbitCenterId(nextCenter)

      if (doc.selectedId === nodeId && doc.rootId) {
        setDoc((d) => selectRelationsNode(hideRelationsNode(d, nodeId), doc.rootId))
        pushSelection({
          selectedId: doc.rootId,
          orbitCenterId: nextCenter || doc.rootId,
        })
        return
      }
      setDoc((d) => hideRelationsNode(d, nodeId))
    },
    [doc.edges, doc.rootId, doc.selectedId, orbitCenterId, pushSelection, selectedEdgeId]
  )

  const handleEntityChange = useCallback((nodeId: string, entity: Record<string, unknown>) => {
    setEntitiesByNode((prev) => ({ ...prev, [nodeId]: entity }))
  }, [])

  const handleEntityDeleted = useCallback(
    (nodeId: string) => {
      setEntitiesByNode((prev) => {
        const next = { ...prev }
        delete next[nodeId]
        return next
      })
      if (nodeId === doc.rootId) {
        setDoc(createEmptyRelationsDocument())
        setOrbitCenterId('')
        setSelectedEdgeId(null)
        return
      }
      handleRemove(nodeId)
    },
    [doc.rootId, handleRemove]
  )

  const handleDuplicate = useCallback(
    async (nodeId: string) => {
      if (readonlyMode) return
      const node = doc.nodes[nodeId]
      if (node?.kind !== 'entity' || !node.entityKey) return

      const ok = await confirm({
        title: t('entityOrbit.duplicateTitle'),
        description: t('entityOrbit.duplicateDescription', {
          dataclass: node.dataclassName,
          key: node.entityKey,
        }),
        confirmText: t('entityOrbit.actionDuplicate'),
      })
      if (!ok) return

      try {
        let entity = entitiesByNode[nodeId]
        if (!entity) {
          const hop = await loadRelationsEntityHop(node.dataclassName, node.entityKey)
          entity = hop.entity
          setEntitiesByNode((prev) => ({ ...prev, [nodeId]: hop.entity }))
        }
        const sanitized = await sanitizeForDuplication(entity, node.dataclassName)
        const created = await api.createEntity(node.dataclassName, sanitized)
        const key = entityKeyOf(created.entity as Record<string, unknown>)
        const id = entityNodeId(node.dataclassName, key)
        const dataclassName = node.dataclassName
        setEntitiesByNode((prev) => ({
          ...prev,
          [id]: created.entity as Record<string, unknown>,
        }))
        setDoc((d) => {
          const added = addRelationsEntityNode(d, {
            id,
            dataclassName,
            entityKey: key,
            label: key,
          })
          // Keep current selection — the duplicate has no spoke to the center yet,
          // so selecting it alone would not show it on the canvas.
          return selectRelationsNode(added, d.selectedId)
        })
        toast.success(t('entityOrbit.duplicateSuccess', { key }), {
          duration: 8000,
          action: {
            label: t('entityOrbit.duplicateSelect'),
            onClick: () => {
              setSelectedEdgeId(null)
              setOrbitCenterId(id)
              setDoc((d) => selectRelationsNode(d, id))
              pushSelection({ selectedId: id, orbitCenterId: id })
              void (async () => {
                try {
                  const hop = await loadRelationsEntityHop(dataclassName, key)
                  setEntitiesByNode((prev) => ({ ...prev, [id]: hop.entity }))
                  setDoc((d) =>
                    expandRelationsNode(selectRelationsNode(d, id), id, {
                      entity: hop.entity,
                      dataclassName,
                      schema: hop.schema,
                    })
                  )
                } catch {
                  // Selection still applies; expand can be retried via Make center
                }
              })()
            },
          },
        })
      } catch (err) {
        toast.error(t('entityOrbit.duplicateError'), {
          description: formatThrownError(err, t('entityOrbit.loadError')),
        })
      }
    },
    [confirm, doc.nodes, entitiesByNode, pushSelection, readonlyMode, t, toast]
  )

  const handleCopyKey = useCallback(
    async (nodeId: string) => {
      const node = doc.nodes[nodeId]
      if (!node?.entityKey) return
      try {
        await navigator.clipboard.writeText(node.entityKey)
      } catch {
        // silent — clipboard may be denied
      }
    },
    [doc.nodes]
  )

  const handleSelectEdge = useCallback(
    (edgeId: string) => {
      const edge = doc.edges[edgeId]
      if (!edge) return
      const target = doc.nodes[edge.target]
      if (target?.kind === 'nullRelation') return
      setSelectedEdgeId(edgeId)
      // Keep props selection on the edge; do not select the source node (that
      // would highlight every spoke from the center).
    },
    [doc.edges, doc.nodes]
  )

  const handleUnlink = useCallback(
    async (edgeKey: string) => {
      if (readonlyMode) return
      const edge = doc.edges[edgeKey]
      if (!edge?.foreignKey) return
      const source = doc.nodes[edge.source]
      if (!source?.entityKey || source.kind !== 'entity') return

      const ok = await confirm({
        title: t('entityOrbit.unlinkTitle'),
        description: t('entityOrbit.unlinkDescription', { relation: edge.relation }),
        confirmText: t('entityOrbit.unlink'),
        variant: 'destructive',
      })
      if (!ok) return

      await api.updateEntity(source.dataclassName, source.entityKey, {
        [edge.foreignKey]: null,
      })
      const unlinkedTarget = edge.target
      setDoc((d) => selectRelationsNode(unlinkRelationsEdge(d, edgeKey), edge.source))
      setSelectedEdgeId(null)
      if (orbitCenterId === unlinkedTarget) {
        setOrbitCenterId(edge.source)
      }
      const hop = await loadRelationsEntityHop(source.dataclassName, source.entityKey)
      setEntitiesByNode((prev) => ({ ...prev, [source.id]: hop.entity }))
    },
    [confirm, doc.edges, doc.nodes, orbitCenterId, readonlyMode, t]
  )

  const edgeIdForTarget = useCallback(
    (nodeId: string): string | null => {
      for (const edge of Object.values(doc.edges)) {
        if (edge.target === nodeId && edge.foreignKey) return edge.id
      }
      return null
    },
    [doc.edges]
  )

  const handleUnlinkNode = useCallback(
    async (nodeId: string) => {
      const edgeId = edgeIdForTarget(nodeId)
      if (!edgeId) return
      await handleUnlink(edgeId)
    },
    [edgeIdForTarget, handleUnlink]
  )

  const onDetailsResize = useCallback((delta: number) => {
    setDetailsWidth((w) => {
      const next = Math.min(DETAILS_MAX, Math.max(DETAILS_MIN, w - delta))
      setRelationsDetailsWidth(next)
      return next
    })
  }, [])

  const canUnlinkSelected = Boolean(
    !readonlyMode && panelNode && panelNode.id !== doc.rootId && edgeIdForTarget(panelNode.id)
  )
  const canMakeCenter = Boolean(
    panelNode && panelNode.kind === 'entity' && panelNode.id !== orbitCenterId && !selectedEdgeId
  )

  if (!orbitTab?.dataclassName || !orbitTab.entityKey) {
    return (
      <div className="h-full min-h-0" data-testid="entity-orbit-empty">
        <EntityOrbitEmpty
          canUseSelection={hasSelection}
          onUseSelection={() => openEntityOrbitTab()}
        />
      </div>
    )
  }

  return (
    <div className="bg-background flex h-full min-h-0 flex-col" data-testid="entity-orbit">
      <RelationsGraphHeader
        dataclassName={orbitTab.dataclassName}
        entityKey={orbitTab.entityKey}
        linkedCount={linkedCount}
        emptyCount={emptyCount}
        loading={loading}
        customization={customizations[orbitTab.dataclassName]}
        onReload={() => void reload()}
      />

      <div className="flex min-h-0 flex-1">
        <div className="relative min-h-0 min-w-0 flex-1">
          {error ? (
            <EntityOrbitError message={error} onRetry={() => void reload()} />
          ) : loading && !doc.rootId ? (
            <EntityOrbitLoading />
          ) : doc.rootId && Object.keys(doc.nodes).length > 0 ? (
            <>
              <RelationsOrbitCanvas
                ref={canvasRef}
                document={doc}
                orbitCenterId={orbitCenterId || doc.rootId}
                selectedId={doc.selectedId}
                selectedEdgeId={selectedEdgeId}
                emptyLabel={t('entityOrbit.emptyEntity')}
                customizations={customizations}
                readonlyMode={readonlyMode}
                onSelectNode={(id) => void handleSelectNode(id)}
                onSelectEdge={handleSelectEdge}
                onBackgroundClick={() => {
                  setSelectedEdgeId(null)
                  setDoc((d) => selectRelationsNode(d, null))
                }}
                onMakeCenter={(id) => void makeCenter(id)}
                onUnlinkNode={(id) => void handleUnlinkNode(id)}
                onDuplicate={(id) => void handleDuplicate(id)}
                onCopyKey={(id) => void handleCopyKey(id)}
                onZoomChange={handleZoomChange}
                pendingZoom={pendingZoom}
                onPendingZoomApplied={() => setPendingZoom(null)}
              />
              <RelationsGraphToolbar
                canGoBack={canGoBack}
                canGoForward={canGoForward}
                canUnlink={canUnlinkSelected}
                canMakeCenter={canMakeCenter}
                canZoomIn={zoomState.canZoomIn}
                canZoomOut={zoomState.canZoomOut}
                onBack={() => void handleHistorySelect(historyBack())}
                onForward={() => void handleHistorySelect(historyForward())}
                onZoomIn={() => canvasRef.current?.zoomIn()}
                onZoomOut={() => canvasRef.current?.zoomOut()}
                onFitToView={() => canvasRef.current?.fitToView()}
                onUnlink={() => {
                  if (doc.selectedId) void handleUnlinkNode(doc.selectedId)
                }}
                onMakeCenter={() => {
                  if (doc.selectedId) void makeCenter(doc.selectedId)
                }}
              />
              <RelationsGraphLegend />
            </>
          ) : (
            <EmptyPanel
              icon={Network}
              title={t('entityOrbit.noRelationsTitle')}
              description={t('entityOrbit.noRelationsDescription')}
              badgeTone="cyan"
              ghost="cards"
              size="md"
              className="h-full min-h-0"
            />
          )}
        </div>

        <ResizableHandle onResize={onDetailsResize} />

        <RelationsDetailsPanel
          width={detailsWidth}
          selectedNode={panelNode}
          selectedEntity={selectedEntity}
          selectedEdge={selectedEdge}
          edgeSource={edgeSource}
          edgeTarget={edgeTarget}
          loading={loading}
          readonlyMode={readonlyMode}
          onEntityChange={handleEntityChange}
          onEntityDeleted={handleEntityDeleted}
          onUnlinkEdge={() => {
            if (selectedEdgeId) void handleUnlink(selectedEdgeId)
          }}
        />
      </div>
      <ConfirmDialog />
    </div>
  )
}
