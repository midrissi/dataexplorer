import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useAssistantLlmConfigured } from '~/hooks/useAssistantLlmConfigured'
import { useTranslation } from '~/i18n'
import { ensureFlowBoundaries } from '~/lib/flows/boundaries'
import { enableFlowNodes, patchFlowNodeFlags } from '~/lib/flows/outline-node-flags'
import type { FlowNode, FlowNodeType } from '~/lib/flows/types'
import {
  clampFlowsDockHeight,
  DEFAULT_FLOWS_UI,
  type FlowsDockTab,
  type FlowsUiState,
} from '~/lib/flows/ui-state'
import { getFlowsUi, saveFlowsUi } from '~/lib/storage'
import { useActiveFlow, useFlowRun, useFlowsStore } from '~/store/flows'
import { FlowCanvas } from './FlowCanvas'
import { FlowFileSourcePopover } from './FlowFileSourcePopover'
import { FlowInspector } from './FlowInspector'
import { FlowLibrary } from './FlowLibrary'
import { FlowLogSelectNodeContext } from './FlowLogSelectNodeContext'
import { FlowPalette } from './FlowPalette'
import { FlowRunLog } from './FlowRunLog'
import { FlowsAiChat } from './FlowsAiChat'
import { FlowsEditorDock } from './FlowsEditorDock'
import { FlowsEmptyCanvas } from './FlowsEmptyCanvas'
import { useImportFlowJson } from './use-import-flow-json'

function loadUi(): FlowsUiState {
  try {
    return getFlowsUi()
  } catch {
    return { ...DEFAULT_FLOWS_UI }
  }
}

export function FlowsWorkspace() {
  const { t } = useTranslation()

  // Hydrate before reading the store so the first paint never shows the empty canvas.
  useState(() => {
    void useFlowsStore.getState().hydrate()
    return true
  })

  const hydrate = useFlowsStore((s) => s.hydrate)
  const hydrated = useFlowsStore((s) => s.hydrated)
  const doc = useActiveFlow()
  const run = useFlowRun()
  const updateSelectedFlow = useFlowsStore((s) => s.updateSelectedFlow)
  const createFlow = useFlowsStore((s) => s.createFlow)
  const addTemplate = useFlowsStore((s) => s.addTemplate)
  const importFlowJson = useImportFlowJson()
  const flows = useFlowsStore((s) => s.flows)
  const followCurrentStep = useFlowsStore((s) => s.followCurrentStep)
  const llmConfigured = useAssistantLlmConfigured()
  const fileStatus = useFlowsStore((s) => (doc ? s.fileStatus[doc.id] : undefined))
  const fileSource = useFlowsStore((s) => (doc ? s.fileSources[doc.id] : undefined))
  const readOnly = Boolean(fileSource && fileStatus && fileStatus !== 'ok')
  const [ui, setUi] = useState(loadUi)
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null)
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null)
  const addNodeRef = useRef<((type: FlowNodeType) => void) | null>(null)
  const focusNodeRef = useRef<((nodeId: string) => void) | null>(null)
  const skipNodePersistRef = useRef(false)
  const suppressInspectorSwitchRef = useRef(false)
  const skipInspectorFromOutlineRef = useRef(false)
  const selectedNodeIdRef = useRef(selectedNodeId)
  selectedNodeIdRef.current = selectedNodeId

  // Re-sync UI prefs after mount / remount; hydrate is idempotent.
  useLayoutEffect(() => {
    void hydrate()
    setUi(getFlowsUi())
  }, [hydrate])

  const activeFlowId = doc?.id ?? null

  useEffect(() => {
    skipNodePersistRef.current = true
    if (!activeFlowId) {
      setSelectedNodeId(null)
      setSelectedEdgeId(null)
      return
    }
    // Read the latest flow from the store so we don't depend on `doc` identity
    // (which changes on every edit and would reset selection incorrectly).
    const active = useFlowsStore.getState().flows.find((f) => f.id === activeFlowId)
    if (!active) {
      setSelectedNodeId(null)
      setSelectedEdgeId(null)
      return
    }
    const saved = getFlowsUi().selectedNodeByFlowId[activeFlowId]
    const nextSelected = saved && active.nodes.some((n) => n.id === saved) ? saved : null
    setSelectedNodeId(nextSelected)
    setSelectedEdgeId(null)
  }, [activeFlowId])

  // Keep selection valid if the selected node/edge is removed from the active flow.
  useEffect(() => {
    if (!doc) return
    if (selectedNodeId && !doc.nodes.some((n) => n.id === selectedNodeId)) {
      setSelectedNodeId(null)
    }
    if (selectedEdgeId && !doc.edges.some((e) => e.id === selectedEdgeId)) {
      setSelectedEdgeId(null)
    }
  }, [doc, selectedNodeId, selectedEdgeId])

  useEffect(() => {
    if (skipNodePersistRef.current) {
      skipNodePersistRef.current = false
      return
    }
    if (!doc?.id) return
    setUi((prev) => {
      const nextMap = { ...prev.selectedNodeByFlowId }
      if (selectedNodeId) nextMap[doc.id] = selectedNodeId
      else delete nextMap[doc.id]
      const next = { ...prev, selectedNodeByFlowId: nextMap }
      saveFlowsUi({ selectedNodeByFlowId: nextMap })
      return next
    })
  }, [selectedNodeId, doc?.id])

  useEffect(() => {
    if (selectedNodeId || selectedEdgeId) {
      // Follow-step auto-select must not yank the dock off Log during a run.
      if (suppressInspectorSwitchRef.current) {
        suppressInspectorSwitchRef.current = false
        return
      }
      // Outline clicks stay on the Nodes tab so the list remains visible.
      if (skipInspectorFromOutlineRef.current) {
        skipInspectorFromOutlineRef.current = false
        return
      }
      // Keep the debugger (log) dock while the runner is stopped.
      if (useFlowsStore.getState().run?.status === 'paused') return
      setUi((prev) => {
        if (prev.dockTab === 'inspector' && !prev.dockCollapsed) return prev
        const next = { ...prev, dockTab: 'inspector' as const, dockCollapsed: false }
        saveFlowsUi({ dockTab: 'inspector', dockCollapsed: false })
        return next
      })
    }
  }, [selectedNodeId, selectedEdgeId])

  useEffect(() => {
    if (
      run?.status === 'running' ||
      run?.status === 'paused' ||
      run?.status === 'pausing' ||
      run?.status === 'error'
    ) {
      setUi((prev) => {
        if (prev.dockTab === 'log' && !prev.dockCollapsed) return prev
        const next = { ...prev, dockTab: 'log' as const, dockCollapsed: false }
        saveFlowsUi({ dockTab: 'log', dockCollapsed: false })
        return next
      })
    }
  }, [run?.status])

  const selectedNode = doc?.nodes.find((n) => n.id === selectedNodeId) ?? null
  const selectedEdge = doc?.edges.find((e) => e.id === selectedEdgeId) ?? null

  const selectNodeId = useCallback((id: string | null) => {
    setSelectedNodeId(id)
    if (id) setSelectedEdgeId(null)
  }, [])

  const selectAndFocusNode = useCallback(
    (id: string, fromOutline = false) => {
      if (fromOutline) skipInspectorFromOutlineRef.current = true
      selectNodeId(id)
      focusNodeRef.current?.(id)
    },
    [selectNodeId]
  )

  useEffect(() => {
    if (!followCurrentStep) return
    const status = run?.status
    if (
      status !== 'running' &&
      status !== 'paused' &&
      status !== 'pausing' &&
      status !== 'stopping'
    ) {
      return
    }
    const nodeId = run?.currentNodeId
    if (!nodeId) return
    // Only suppress the dock switch when selection actually changes.
    suppressInspectorSwitchRef.current = nodeId !== selectedNodeIdRef.current
    selectAndFocusNode(nodeId)
  }, [followCurrentStep, run?.currentNodeId, run?.status, selectAndFocusNode])

  const selectEdgeId = useCallback((id: string | null) => {
    setSelectedEdgeId(id)
    if (id) setSelectedNodeId(null)
  }, [])

  const onNodeChange = useCallback(
    (node: FlowNode) => {
      updateSelectedFlow((d) => {
        const exists = d.nodes.some((n) => n.id === node.id)
        // Ignore stale flushes from unmounted editors (HTTP/Method debounce).
        // Re-adding here made deleted nodes immediately reappear.
        if (!exists) return d
        return {
          ...d,
          nodes: d.nodes.map((n) => (n.id === node.id ? node : n)),
        }
      })
      // Do not call setSelectedNodeId here: departing editors (e.g. HTTP debounce flush
      // on unmount) would steal selection back to the previously inspected node.
    },
    [updateSelectedFlow]
  )

  const patchUi = useCallback((patch: Partial<FlowsUiState>) => {
    setUi((prev) => {
      const next = { ...prev, ...patch }
      saveFlowsUi(patch)
      return next
    })
  }, [])

  const onDockResize = useCallback((delta: number) => {
    // Positive delta = pointer moved down → shrink the bottom dock (same as console).
    setUi((prev) => {
      const dockHeight = clampFlowsDockHeight(prev.dockHeight - delta)
      saveFlowsUi({ dockHeight })
      return { ...prev, dockHeight }
    })
  }, [])

  const setDockTab = useCallback(
    (dockTab: FlowsDockTab) => {
      patchUi({ dockTab })
    },
    [patchUi]
  )

  // If LLM was turned off while the AI tab was active, fall back to inspector.
  useEffect(() => {
    if (!llmConfigured && ui.dockTab === 'ai') {
      patchUi({ dockTab: 'inspector' })
    }
  }, [llmConfigured, ui.dockTab, patchUi])

  if (!hydrated) {
    return (
      <div
        role="status"
        className="bg-muted/15 h-full min-h-0 w-full"
        aria-busy="true"
        aria-label={t('flows.library')}
      />
    )
  }

  if (flows.length === 0) {
    return (
      <FlowsEmptyCanvas
        onNewFlow={() => createFlow()}
        onImport={importFlowJson}
        onTemplate={(kind) => {
          void addTemplate(kind)
        }}
      />
    )
  }

  const inspector = doc ? (
    <FlowInspector
      node={selectedNode}
      edge={selectedEdge}
      document={doc}
      layout="dock"
      onChange={onNodeChange}
      onDocumentChange={(next) => {
        updateSelectedFlow(() => next)
      }}
      onDeleteNode={(nodeId) => {
        setSelectedNodeId(null)
        updateSelectedFlow((d) => ({
          ...d,
          nodes: d.nodes.filter((n) => n.id !== nodeId),
          edges: d.edges.filter((e) => e.source !== nodeId && e.target !== nodeId),
          updatedAt: new Date().toISOString(),
        }))
      }}
      onDeleteEdge={(edgeId) => {
        setSelectedEdgeId(null)
        updateSelectedFlow((d) => ({
          ...d,
          edges: d.edges.filter((e) => e.id !== edgeId),
          updatedAt: new Date().toISOString(),
        }))
      }}
      onSelectNode={(nodeId) => selectAndFocusNode(nodeId)}
    />
  ) : null

  return (
    <FlowLogSelectNodeContext.Provider value={selectAndFocusNode}>
      <div className="flex h-full min-h-0 min-w-0 flex-col">
        {doc ? (
          <>
            <div className="relative min-h-0 min-w-0 flex-1">
              <FlowCanvas
                document={doc}
                selectedNodeId={selectedNodeId}
                selectedEdgeId={selectedEdgeId}
                readOnly={readOnly}
                onSelectNodeId={selectNodeId}
                onSelectEdgeId={selectEdgeId}
                onDocumentChange={(next) => {
                  updateSelectedFlow(() => next)
                }}
                onAddNodeType={(add) => {
                  addNodeRef.current = add
                }}
                onFocusNode={(focus) => {
                  focusNodeRef.current = focus
                }}
              />
              {fileSource ? (
                <div className="pointer-events-none absolute top-2 right-2 z-20">
                  <div className="pointer-events-auto">
                    <FlowFileSourcePopover flowId={doc.id} size="md" />
                  </div>
                </div>
              ) : null}
            </div>
            <FlowsEditorDock
              collapsed={ui.dockCollapsed}
              height={ui.dockHeight}
              tab={ui.dockTab}
              onTabChange={setDockTab}
              onToggleCollapsed={() => patchUi({ dockCollapsed: !ui.dockCollapsed })}
              onResize={onDockResize}
              onResetHeight={() => patchUi({ dockHeight: DEFAULT_FLOWS_UI.dockHeight })}
              library={<FlowLibrary />}
              nodes={
                <FlowPalette
                  nodes={doc.nodes}
                  edges={doc.edges}
                  selectedNodeId={selectedNodeId}
                  onSelectNode={(id) => selectAndFocusNode(id, true)}
                  onPatchNodeFlags={(nodeId, patch) => {
                    updateSelectedFlow((d) => patchFlowNodeFlags(d, nodeId, patch))
                  }}
                  onEnableNodes={(nodeIds) => {
                    updateSelectedFlow((d) => enableFlowNodes(d, nodeIds))
                  }}
                  onDeleteNodes={(nodeIds) => {
                    const remove = new Set(
                      nodeIds.filter((id) => {
                        const n = doc.nodes.find((node) => node.id === id)
                        return n && n.type !== 'manual' && n.type !== 'end'
                      })
                    )
                    if (remove.size === 0) return
                    if (selectedNodeId && remove.has(selectedNodeId)) setSelectedNodeId(null)
                    updateSelectedFlow((d) =>
                      ensureFlowBoundaries({
                        ...d,
                        nodes: d.nodes.filter((n) => !remove.has(n.id)),
                        edges: d.edges.filter(
                          (e) => !remove.has(e.source) && !remove.has(e.target)
                        ),
                        updatedAt: new Date().toISOString(),
                      })
                    )
                  }}
                  onAdd={(type) => {
                    addNodeRef.current?.(type)
                  }}
                />
              }
              inspector={inspector}
              log={<FlowRunLog embedded />}
              showAiTab={llmConfigured}
              ai={llmConfigured ? <FlowsAiChat /> : null}
            />
          </>
        ) : (
          <div className="flex flex-1 items-center justify-center p-6">
            <p className="text-muted-foreground max-w-xs text-center text-sm leading-relaxed">
              {t('flows.noFlowSelected')}
            </p>
          </div>
        )}
      </div>
    </FlowLogSelectNodeContext.Provider>
  )
}
