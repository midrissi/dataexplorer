import { Tabs, TabsContent, TabsList, TabsTrigger } from '@4d/ui'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ResizableHandle, ResizableVerticalHandle } from '~/components/ResizablePanel'
import { useTranslation } from '~/i18n'
import type { FlowNode, FlowNodeType } from '~/lib/flows/types'
import {
  clampFlowsDockHeight,
  clampFlowsLibraryWidth,
  clampFlowsPaletteWidth,
  DEFAULT_FLOWS_UI,
  type FlowsDockTab,
  type FlowsUiState,
} from '~/lib/flows/ui-state'
import { getFlowsUi, saveFlowsUi } from '~/lib/storage'
import { useActiveFlow, useFlowRun, useFlowsStore } from '~/store/flows'
import { FlowCanvas } from './FlowCanvas'
import { FlowInspector } from './FlowInspector'
import { FlowLibrary } from './FlowLibrary'
import { FlowPalette } from './FlowPalette'
import { FlowRunLog } from './FlowRunLog'
import { FlowRunToolbar } from './FlowRunToolbar'
import { FlowsEmptyCanvas } from './FlowsEmptyCanvas'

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
    useFlowsStore.getState().hydrate()
    return true
  })

  const hydrate = useFlowsStore((s) => s.hydrate)
  const hydrated = useFlowsStore((s) => s.hydrated)
  const doc = useActiveFlow()
  const run = useFlowRun()
  const updateSelectedFlow = useFlowsStore((s) => s.updateSelectedFlow)
  const createFlow = useFlowsStore((s) => s.createFlow)
  const addTemplate = useFlowsStore((s) => s.addTemplate)
  const flows = useFlowsStore((s) => s.flows)
  const followCurrentStep = useFlowsStore((s) => s.followCurrentStep)
  const [ui, setUi] = useState(loadUi)
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null)
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null)
  const addNodeRef = useRef<((type: FlowNodeType) => void) | null>(null)
  const focusNodeRef = useRef<((nodeId: string) => void) | null>(null)
  const skipNodePersistRef = useRef(false)
  const suppressInspectorSwitchRef = useRef(false)
  const selectedNodeIdRef = useRef(selectedNodeId)
  selectedNodeIdRef.current = selectedNodeId

  // Re-sync UI prefs after mount / remount; hydrate is idempotent.
  useLayoutEffect(() => {
    hydrate()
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
    setSelectedNodeId(saved && active.nodes.some((n) => n.id === saved) ? saved : null)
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
      setUi((prev) => {
        if (prev.dockTab === 'inspector') return prev
        const next = { ...prev, dockTab: 'inspector' as const }
        saveFlowsUi({ dockTab: 'inspector' })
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
        if (prev.dockTab === 'log') return prev
        const next = { ...prev, dockTab: 'log' as const }
        saveFlowsUi({ dockTab: 'log' })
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
    (id: string) => {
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

  const onLibraryResize = useCallback((delta: number) => {
    setUi((prev) => {
      const libraryWidth = clampFlowsLibraryWidth(prev.libraryWidth + delta)
      saveFlowsUi({ libraryWidth })
      return { ...prev, libraryWidth }
    })
  }, [])

  const onPaletteResize = useCallback((delta: number) => {
    setUi((prev) => {
      const paletteWidth = clampFlowsPaletteWidth(prev.paletteWidth + delta)
      saveFlowsUi({ paletteWidth })
      return { ...prev, paletteWidth }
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

  if (!hydrated) {
    return (
      <div
        role="status"
        className="h-full min-h-0 w-full bg-muted/15"
        aria-busy="true"
        aria-label={t('flows.library')}
      />
    )
  }

  if (flows.length === 0) {
    return (
      <FlowsEmptyCanvas
        onNewFlow={() => createFlow()}
        onTemplate={(kind) => {
          void addTemplate(kind)
        }}
      />
    )
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex min-h-0 flex-1">
        <FlowLibrary width={ui.libraryWidth} />
        <ResizableHandle
          onResize={onLibraryResize}
          onDoubleClick={() => patchUi({ libraryWidth: DEFAULT_FLOWS_UI.libraryWidth })}
        />
        <FlowPalette
          width={ui.paletteWidth}
          nodes={doc?.nodes ?? []}
          selectedNodeId={selectedNodeId}
          onSelectNode={selectAndFocusNode}
          onAdd={(type) => {
            addNodeRef.current?.(type)
          }}
        />
        <ResizableHandle
          onResize={onPaletteResize}
          onDoubleClick={() => patchUi({ paletteWidth: DEFAULT_FLOWS_UI.paletteWidth })}
        />
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          {doc ? (
            <>
              <FlowCanvas
                document={doc}
                selectedNodeId={selectedNodeId}
                selectedEdgeId={selectedEdgeId}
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
              <ResizableVerticalHandle
                onResize={onDockResize}
                onDoubleClick={() => patchUi({ dockHeight: DEFAULT_FLOWS_UI.dockHeight })}
              />
              <div
                className="flex min-h-0 shrink-0 flex-col border-t bg-muted/10"
                style={{ height: ui.dockHeight }}
              >
                <Tabs
                  value={ui.dockTab}
                  onValueChange={(v) => setDockTab(v as FlowsDockTab)}
                  className="flex min-h-0 flex-1 flex-col"
                >
                  <div className="flex items-center gap-2 border-b px-2">
                    <TabsList className="h-8 bg-transparent p-0">
                      <TabsTrigger value="inspector" className="h-8 px-3 text-xs">
                        {t('flows.dockInspector')}
                      </TabsTrigger>
                      <TabsTrigger value="log" className="h-8 px-3 text-xs">
                        {t('flows.dockLog')}
                      </TabsTrigger>
                    </TabsList>
                    <FlowRunToolbar />
                  </div>
                  <TabsContent
                    value="inspector"
                    className="mt-0 flex min-h-0 flex-1 flex-col overflow-hidden data-[state=inactive]:hidden"
                  >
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
                    />
                  </TabsContent>
                  <TabsContent
                    value="log"
                    className="mt-0 min-h-0 flex-1 overflow-hidden data-[state=inactive]:hidden"
                  >
                    <FlowRunLog embedded />
                  </TabsContent>
                </Tabs>
              </div>
            </>
          ) : (
            <div className="flex flex-1 items-center justify-center p-6">
              <p className="max-w-xs text-center text-muted-foreground text-sm leading-relaxed">
                {t('flows.noFlowSelected')}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
