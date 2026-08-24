import {
  addEdge,
  applyEdgeChanges,
  applyNodeChanges,
  Background,
  BackgroundVariant,
  type Connection,
  ConnectionLineType,
  type Edge,
  type EdgeChange,
  getViewportForBounds,
  MarkerType,
  MiniMap,
  type Node,
  type NodeChange,
  ReactFlow,
  ReactFlowProvider,
  reconnectEdge,
  useEdgesState,
  useNodesState,
  useReactFlow,
  useStoreApi,
  useUpdateNodeInternals,
  type Viewport,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import './flow-canvas.css'
import { TooltipProvider, useConfirm } from '@4d/ui'
import { type DragEvent, useCallback, useEffect, useMemo, useRef } from 'react'
import { useTranslation } from '~/i18n'
import { isAssistantLlmConfigured } from '~/lib/assistant-llm-configured'
import { isExecutableFlowNodeType } from '~/lib/flows/blocks'
import {
  createFlowNode,
  decodeFlowNodeDragType,
  FLOW_NODE_DND_MIME,
  FLOW_PALETTE_DROP_EVENT,
  type FlowPaletteDropDetail,
  markFlowNodeDragDropped,
  peekFlowNodeDragType,
} from '~/lib/flows/create-node'
import { duplicateFlowNode } from '~/lib/flows/duplicate-node'
import {
  edgeHitSegmentsFromGraph,
  hitEdgeForNodeMove,
  hitFlowEdgeInsertTarget,
  nearestEdgeOnSegments,
} from '~/lib/flows/hit-edge-insert'
import { insertFlowNodeOnEdge, moveFlowNodeOntoEdge } from '~/lib/flows/insert-on-edge'
import { layoutFlowElements } from '~/lib/flows/layout'
import { flowNodeTypeLabelKey } from '~/lib/flows/node-meta'
import { estimateNoteNodeSize, noteTextFromNode } from '~/lib/flows/note-size'
import {
  clearPaletteInsertHover,
  setNodeMoveInsertActive,
  setPaletteInsertHover,
} from '~/lib/flows/palette-insert-hover'
import { ensureNodePorts } from '~/lib/flows/ports'
import {
  FLOW_NODE_TYPES,
  type FlowDocument,
  type FlowNode,
  type FlowNodeRunStatus,
  type FlowNodeType,
} from '~/lib/flows/types'
import { isMobileShell } from '~/lib/platform'
import { getFlowsUi } from '~/lib/storage'
import { useTheme } from '~/providers/ThemeProvider'
import { useFlowRun, useFlowsStore } from '~/store/flows'
import { FlowCanvasControls } from './FlowCanvasControls'
import { FlowCanvasEdge } from './FlowCanvasEdge'
import { FlowCanvasEdgeHoverProvider, useFlowCanvasEdgeHover } from './FlowCanvasEdgeHover'
import { FlowCanvasNode, type FlowCanvasNodeData } from './FlowCanvasNode'
import { type FlowCanvasNodeActions, FlowCanvasNodeActionsProvider } from './FlowCanvasNodeActions'

const nodeTypes = { flowNode: FlowCanvasNode }
const edgeTypes = { flowEdge: FlowCanvasEdge }

/** Size hints so onlyRenderVisibleElements can cull before first measure. */
function estimateFlowNodeSize(node: FlowNode): { width: number; height: number } {
  if (node.type === 'note') return estimateNoteNodeSize(noteTextFromNode(node), node)
  const n = ensureNodePorts(node)
  const inputs = n.data.inputs?.length ?? 0
  const outputs = n.data.outputs?.length ?? 0
  const rows = Math.max(inputs, outputs, node.type === 'manual' || node.type === 'end' ? 1 : 0, 1)
  const isCompact = node.type === 'log'
  const hasBody = inputs > 0 || outputs > 0 || node.type === 'manual' || node.type === 'end'
  const header = isCompact ? 36 : 48
  const body = hasBody ? 16 + rows * 28 : 0
  return {
    width: isCompact ? 180 : 220,
    height: header + body,
  }
}

const FIT_VIEW_OPTIONS = { padding: 0.2, maxZoom: 1.25 } as const
/** Hide MiniMap on large graphs — it redraws every viewport frame. */
const MINIMAP_NODE_LIMIT = 48

function isValidFlowViewport(value: unknown): value is Viewport {
  if (!value || typeof value !== 'object') return false
  const v = value as Viewport
  return (
    typeof v.x === 'number' &&
    Number.isFinite(v.x) &&
    typeof v.y === 'number' &&
    Number.isFinite(v.y) &&
    typeof v.zoom === 'number' &&
    Number.isFinite(v.zoom) &&
    v.zoom > 0
  )
}

function viewportsEqual(a: Viewport | undefined, b: Viewport): boolean {
  if (!a) return false
  return a.x === b.x && a.y === b.y && a.zoom === b.zoom
}

function viewportToFitNode(
  node: Pick<Node, 'position'> & {
    measured?: { width?: number; height?: number }
    width?: number
    height?: number
  },
  paneWidth: number,
  paneHeight: number
): Viewport {
  const width = node.measured?.width ?? node.width ?? 220
  const height = node.measured?.height ?? node.height ?? 88
  return getViewportForBounds(
    { x: node.position.x, y: node.position.y, width, height },
    paneWidth,
    paneHeight,
    0.35,
    1.15,
    0.45
  )
}

const DEFAULT_EDGE_OPTIONS = {
  type: 'flowEdge' as const,
  animated: false,
  selectable: true,
  focusable: true,
  deletable: true,
  reconnectable: true,
  interactionWidth: 28,
  style: { stroke: 'var(--muted-foreground)', strokeWidth: 1.5, opacity: 0.75 },
  markerEnd: {
    type: MarkerType.ArrowClosed,
    width: 14,
    height: 14,
    color: 'var(--muted-foreground)',
  },
}

function toRfNodes(
  doc: FlowDocument,
  runStatus: Record<string, FlowNodeRunStatus> | undefined,
  selectedNodeId: string | null
): Node[] {
  return doc.nodes.map((raw) => {
    const n = ensureNodePorts(raw)
    const size = estimateFlowNodeSize(n)
    const boundary = n.type === 'manual' || n.type === 'end'
    const isNote = n.type === 'note'
    return {
      id: n.id,
      type: 'flowNode',
      position: n.position,
      selected: n.id === selectedNodeId,
      // Notes annotate; keep them under executable blocks if they overlap.
      zIndex: isNote ? 0 : 1,
      width: size.width,
      height: size.height,
      ...(isNote ? { style: { width: size.width, height: size.height } } : {}),
      deletable: !boundary,
      data: {
        name: n.data.name,
        color: n.data.color,
        disabled: n.data.disabled,
        breakpoint: n.data.breakpoint,
        nodeType: n.type,
        runStatus: runStatus?.[n.id],
        inputs: n.data.inputs,
        outputs: n.data.outputs,
        config: n.data.config,
        notes: n.data.notes,
      } satisfies FlowCanvasNodeData,
    }
  })
}

function toRfEdges(doc: FlowDocument, selectedEdgeId: string | null): Edge[] {
  return doc.edges.map((e) => {
    const selected = e.id === selectedEdgeId
    return {
      ...DEFAULT_EDGE_OPTIONS,
      id: e.id,
      source: e.source,
      target: e.target,
      sourceHandle: e.sourceHandle ?? undefined,
      targetHandle: e.targetHandle ?? undefined,
      selected,
      style: selected
        ? { stroke: 'var(--primary)', strokeWidth: 2.25, opacity: 1 }
        : DEFAULT_EDGE_OPTIONS.style,
      markerEnd: selected
        ? {
            type: MarkerType.ArrowClosed,
            width: 14,
            height: 14,
            color: 'var(--primary)',
          }
        : DEFAULT_EDGE_OPTIONS.markerEnd,
    }
  })
}

function rfNodeIdsChanged(prev: Node[], next: Node[]): boolean {
  if (prev.length !== next.length) return true
  return prev.some((n, i) => n.id !== next[i]?.id)
}

function rfEdgesStale(prev: Edge[], next: Edge[]): boolean {
  if (prev.length !== next.length) return true
  return prev.some((e, i) => {
    const b = next[i]
    if (!b) return true
    return (
      e.id !== b.id ||
      e.source !== b.source ||
      e.target !== b.target ||
      (e.sourceHandle ?? undefined) !== (b.sourceHandle ?? undefined) ||
      (e.targetHandle ?? undefined) !== (b.targetHandle ?? undefined)
    )
  })
}

function pointerShiftHeld(event: unknown): boolean {
  return Boolean(
    event &&
      typeof event === 'object' &&
      'shiftKey' in event &&
      (event as { shiftKey?: boolean }).shiftKey
  )
}

function pointerClient(event: unknown): { clientX: number; clientY: number } | null {
  if (!event || typeof event !== 'object') return null
  if (!('clientX' in event) || !('clientY' in event)) return null
  const { clientX, clientY } = event as { clientX: unknown; clientY: unknown }
  if (typeof clientX !== 'number' || typeof clientY !== 'number') return null
  return { clientX, clientY }
}

function fromRf(
  nodes: Node[],
  edges: Edge[],
  prev: FlowDocument
): { nodes: FlowNode[]; edges: FlowDocument['edges'] } {
  const byId = new Map(prev.nodes.map((n) => [n.id, n]))
  return {
    nodes: nodes.map((n) => {
      const prevNode = byId.get(n.id)
      const data = n.data as FlowCanvasNodeData
      const isNote = (prevNode?.type ?? data.nodeType) === 'note'
      const width = isNote ? (n.width ?? n.measured?.width ?? prevNode?.width) : prevNode?.width
      const height = isNote
        ? (n.height ?? n.measured?.height ?? prevNode?.height)
        : prevNode?.height
      return {
        id: n.id,
        type: (prevNode?.type ?? data.nodeType) as FlowNodeType,
        position: n.position,
        ...(typeof width === 'number' && width > 0 ? { width: Math.round(width) } : {}),
        ...(typeof height === 'number' && height > 0 ? { height: Math.round(height) } : {}),
        data: {
          name: data.name ?? prevNode?.data.name ?? n.id,
          color: data.color ?? prevNode?.data.color,
          notes: prevNode?.data.notes,
          disabled: data.disabled ?? prevNode?.data.disabled,
          breakpoint: data.breakpoint ?? prevNode?.data.breakpoint,
          inputs: data.inputs ?? prevNode?.data.inputs,
          outputs: data.outputs ?? prevNode?.data.outputs,
          config: prevNode?.data.config ?? {},
        },
      }
    }),
    edges: edges.map((e) => ({
      id: e.id,
      source: e.source,
      target: e.target,
      sourceHandle: e.sourceHandle ?? null,
      targetHandle: e.targetHandle ?? null,
    })),
  }
}

export function FlowCanvas(props: {
  document: FlowDocument
  selectedNodeId: string | null
  selectedEdgeId: string | null
  onSelectNodeId: (id: string | null) => void
  onSelectEdgeId: (id: string | null) => void
  onDocumentChange: (doc: FlowDocument) => void
  onAddNodeType?: (add: (type: FlowNodeType, position?: { x: number; y: number }) => void) => void
  onFocusNode?: (focus: (nodeId: string) => void) => void
  showMinimap?: boolean
  readOnly?: boolean
}) {
  return (
    <ReactFlowProvider>
      <FlowCanvasEdgeHoverProvider>
        <FlowCanvasInner {...props} />
      </FlowCanvasEdgeHoverProvider>
    </ReactFlowProvider>
  )
}

function FlowCanvasInner({
  document,
  selectedNodeId,
  selectedEdgeId,
  onSelectNodeId,
  onSelectEdgeId,
  onDocumentChange,
  onAddNodeType,
  onFocusNode,
  showMinimap = true,
  readOnly = false,
}: {
  document: FlowDocument
  selectedNodeId: string | null
  selectedEdgeId: string | null
  onSelectNodeId: (id: string | null) => void
  onSelectEdgeId: (id: string | null) => void
  onDocumentChange: (doc: FlowDocument) => void
  onAddNodeType?: (add: (type: FlowNodeType, position?: { x: number; y: number }) => void) => void
  onFocusNode?: (focus: (nodeId: string) => void) => void
  showMinimap?: boolean
  readOnly?: boolean
}) {
  const { t } = useTranslation()
  const fileReloadSeq = useFlowsStore((s) => s.fileReloadSeq)
  const fileBacked = useFlowsStore((s) => Boolean(s.fileSources[document.id]))
  const fileStatus = useFlowsStore((s) => s.fileStatus[document.id])
  const mobile = isMobileShell()
  const { confirm, ConfirmDialog } = useConfirm()
  const { theme } = useTheme()
  const { screenToFlowPosition, getNodes, fitView, getViewport, setViewport } = useReactFlow()
  const storeApi = useStoreApi()
  const updateNodeInternals = useUpdateNodeInternals()
  const run = useFlowRun()
  const runStatus = run?.nodeStatus
  const organizeRequestRef = useRef(0)
  const programmaticViewportRef = useRef(false)
  const viewportSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const appliedViewportDocIdRef = useRef<string | null>(null)

  const documentRef = useRef(document)
  documentRef.current = document

  const savedViewport = useMemo(() => {
    return isValidFlowViewport(document.viewport) ? document.viewport : null
  }, [document.viewport])

  const selectedNodeIdRef = useRef(selectedNodeId)
  selectedNodeIdRef.current = selectedNodeId
  const selectedEdgeIdRef = useRef(selectedEdgeId)
  selectedEdgeIdRef.current = selectedEdgeId

  const initialNodes = useMemo(
    () => toRfNodes(document, runStatus, selectedNodeId),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- initial mount / flow switch only
    [document.id, runStatus, selectedNodeId, document]
  )
  const initialEdges = useMemo(
    () => toRfEdges(document, selectedEdgeId),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- initial mount / flow switch only
    [document.id, document, selectedEdgeId]
  )

  const [nodes, setNodes] = useNodesState(initialNodes)
  const [edges, setEdges] = useEdgesState(initialEdges)

  const nodesRef = useRef(nodes)
  const edgesRef = useRef(edges)
  nodesRef.current = nodes
  edgesRef.current = edges

  const lastSyncedDocId = useRef(document.id)
  const lastFileReloadSeq = useRef(fileReloadSeq)
  useEffect(() => {
    const fromDisk = lastFileReloadSeq.current !== fileReloadSeq
    if (lastSyncedDocId.current !== document.id || fromDisk) {
      lastSyncedDocId.current = document.id
      lastFileReloadSeq.current = fileReloadSeq
      setNodes(toRfNodes(document, runStatus, selectedNodeIdRef.current))
      setEdges(toRfEdges(document, selectedEdgeIdRef.current))
      return
    }
    setNodes((prev) => {
      const next = toRfNodes(document, runStatus, selectedNodeIdRef.current)
      if (rfNodeIdsChanged(prev, next)) return next
      return prev.map((n) => {
        const docNode = document.nodes.find((d) => d.id === n.id)
        const status = runStatus?.[n.id]
        return {
          ...n,
          selected: n.id === selectedNodeIdRef.current,
          data: {
            ...(n.data as FlowCanvasNodeData),
            name: docNode?.data.name ?? (n.data as FlowCanvasNodeData).name,
            color: docNode?.data.color,
            disabled: docNode?.data.disabled,
            breakpoint: docNode?.data.breakpoint,
            nodeType: (docNode?.type ?? (n.data as FlowCanvasNodeData).nodeType) as FlowNodeType,
            runStatus: status,
            inputs: docNode?.data.inputs ?? (n.data as FlowCanvasNodeData).inputs,
            outputs: docNode?.data.outputs ?? (n.data as FlowCanvasNodeData).outputs,
            config: docNode?.data.config ?? (n.data as FlowCanvasNodeData).config,
            notes: docNode?.data.notes ?? (n.data as FlowCanvasNodeData).notes,
          },
        }
      })
    })
    setEdges((prev) => {
      const next = toRfEdges(document, selectedEdgeIdRef.current)
      if (rfEdgesStale(prev, next)) return next
      return prev.map((e) => ({
        ...e,
        selected: e.id === selectedEdgeIdRef.current,
      }))
    })
  }, [document, runStatus, setNodes, setEdges, fileReloadSeq])

  // Keep RF `selected` flags in sync with inspector selection.
  useEffect(() => {
    setNodes((nds) =>
      nds.map((n) =>
        n.selected === (n.id === selectedNodeId) ? n : { ...n, selected: n.id === selectedNodeId }
      )
    )
  }, [selectedNodeId, setNodes])

  useEffect(() => {
    setEdges((eds) =>
      eds.map((e) => {
        const selected = e.id === selectedEdgeId
        if (e.selected === selected) return e
        return {
          ...e,
          selected,
          style: selected
            ? { stroke: 'var(--primary)', strokeWidth: 2.25, opacity: 1 }
            : DEFAULT_EDGE_OPTIONS.style,
          markerEnd: selected
            ? {
                type: MarkerType.ArrowClosed,
                width: 14,
                height: 14,
                color: 'var(--primary)',
              }
            : DEFAULT_EDGE_OPTIONS.markerEnd,
        }
      })
    )
  }, [selectedEdgeId, setEdges])

  const restoreFocusNodeId = useMemo(() => {
    const saved = getFlowsUi().selectedNodeByFlowId[document.id]
    const id = selectedNodeId ?? saved
    return id && document.nodes.some((n) => n.id === id) ? id : null
  }, [document.id, document.nodes, selectedNodeId])

  const applyViewportRestore = useCallback(() => {
    if (fileBacked && fileStatus !== 'ok' && fileStatus !== 'error') {
      return
    }
    if (appliedViewportDocIdRef.current === document.id) return
    programmaticViewportRef.current = true

    const finish = () => {
      appliedViewportDocIdRef.current = document.id
      window.setTimeout(() => {
        programmaticViewportRef.current = false
      }, 50)
    }

    const viewport = document.viewport
    const focusId = restoreFocusNodeId

    if (focusId) {
      const { width: paneW, height: paneH } = storeApi.getState()
      const docNode = document.nodes.find((n) => n.id === focusId)
      const pos = docNode?.position
      if (!pos || paneW <= 0 || paneH <= 0) {
        programmaticViewportRef.current = false
        return
      }
      const rf = getNodes().find((n) => n.id === focusId)
      const next = viewportToFitNode(
        {
          position: pos,
          width: rf?.measured?.width ?? rf?.width ?? 220,
          height: rf?.measured?.height ?? rf?.height ?? 88,
        },
        paneW,
        paneH
      )
      void Promise.resolve(setViewport(next, { duration: 0 })).finally(finish)
      return
    }

    if (isValidFlowViewport(viewport)) {
      void Promise.resolve(setViewport(viewport, { duration: 0 })).finally(finish)
      return
    }

    void Promise.resolve(fitView({ ...FIT_VIEW_OPTIONS, duration: 0 }))
      .then(() => {
        const fitted = getViewport()
        if (isValidFlowViewport(fitted)) {
          const prev = documentRef.current
          if (prev.id === document.id && !viewportsEqual(prev.viewport, fitted)) {
            onDocumentChange({
              ...prev,
              viewport: fitted,
              updatedAt: new Date().toISOString(),
            })
          }
        }
      })
      .finally(finish)
  }, [
    document.id,
    document.nodes,
    document.viewport,
    fileBacked,
    fileStatus,
    fitView,
    getNodes,
    getViewport,
    onDocumentChange,
    restoreFocusNodeId,
    setViewport,
    storeApi,
  ])

  useEffect(() => {
    applyViewportRestore()
  }, [applyViewportRestore])

  const persistViewport = useCallback(
    (viewport: Viewport) => {
      if (!isValidFlowViewport(viewport)) return
      const prev = documentRef.current
      if (viewportsEqual(prev.viewport, viewport)) return
      onDocumentChange({
        ...prev,
        viewport,
        updatedAt: new Date().toISOString(),
      })
    },
    [onDocumentChange]
  )

  const canvasRootRef = useRef<HTMLElement>(null)

  const handleMoveStart = useCallback(() => {
    canvasRootRef.current?.setAttribute('data-graph-moving', 'true')
  }, [])

  const handleMoveEnd = useCallback(() => {
    canvasRootRef.current?.removeAttribute('data-graph-moving')
    if (programmaticViewportRef.current) return
    if (viewportSaveTimerRef.current) clearTimeout(viewportSaveTimerRef.current)
    viewportSaveTimerRef.current = setTimeout(() => {
      if (programmaticViewportRef.current) return
      persistViewport(getViewport())
    }, 200)
  }, [getViewport, persistViewport])

  useEffect(() => {
    const flush = () => {
      if (viewportSaveTimerRef.current) {
        clearTimeout(viewportSaveTimerRef.current)
        viewportSaveTimerRef.current = null
      }
      if (programmaticViewportRef.current) return
      persistViewport(getViewport())
    }
    window.addEventListener('pagehide', flush)
    return () => {
      window.removeEventListener('pagehide', flush)
      if (viewportSaveTimerRef.current) clearTimeout(viewportSaveTimerRef.current)
    }
  }, [getViewport, persistViewport])

  const commit = useCallback(
    (nextNodes: Node[], nextEdges: Edge[]) => {
      const prev = documentRef.current
      const mapped = fromRf(nextNodes, nextEdges, prev)
      // Reject accidental empty graphs from partial RF updates (not real deletes).
      if (mapped.nodes.length === 0 && prev.nodes.length > 0) {
        return
      }
      onDocumentChange({
        ...prev,
        nodes: mapped.nodes,
        edges: mapped.edges,
        updatedAt: new Date().toISOString(),
      })
    },
    [onDocumentChange]
  )

  const confirmDeleteNodes = useCallback(
    async (nodesToDelete: Node[]) => {
      if (nodesToDelete.length === 0) return true
      if (nodesToDelete.length === 1) {
        const n = nodesToDelete[0]
        if (!n) return true
        const data = n.data as FlowCanvasNodeData
        const typeKey = flowNodeTypeLabelKey(data.nodeType)
        const typeLabel = t(typeKey)
        const name = data.name?.trim() || (typeLabel === typeKey ? data.nodeType : typeLabel)
        return confirm({
          title: t('flows.deleteNodeConfirmTitle'),
          description: t('flows.deleteNodeConfirmDescription', { name }),
          confirmText: t('flows.deleteNode'),
          cancelText: t('common.cancel'),
          variant: 'destructive',
        })
      }
      return confirm({
        title: t('flows.deleteNodesConfirmTitle', { count: nodesToDelete.length }),
        description: t('flows.deleteNodesConfirmDescription'),
        confirmText: t('flows.deleteNode'),
        cancelText: t('common.cancel'),
        variant: 'destructive',
      })
    },
    [confirm, t]
  )

  const patchNodeData = useCallback(
    (nodeId: string, patch: Partial<Pick<FlowCanvasNodeData, 'disabled' | 'breakpoint'>>) => {
      const existing = documentRef.current.nodes.find((n) => n.id === nodeId)
      if (existing && !isExecutableFlowNodeType(existing.type)) return
      setNodes((nds) => {
        const next = nds.map((n) =>
          n.id === nodeId ? { ...n, data: { ...(n.data as FlowCanvasNodeData), ...patch } } : n
        )
        nodesRef.current = next
        return next
      })
      const prev = documentRef.current
      onDocumentChange({
        ...prev,
        nodes: prev.nodes.map((n) =>
          n.id === nodeId ? { ...n, data: { ...n.data, ...patch } } : n
        ),
        updatedAt: new Date().toISOString(),
      })
    },
    [onDocumentChange, setNodes]
  )

  const removeNodesFromDocument = useCallback(
    (ids: Set<string>) => {
      const prev = documentRef.current
      const removable = new Set(
        [...ids].filter((id) => {
          const n = prev.nodes.find((node) => node.id === id)
          return n && n.type !== 'manual' && n.type !== 'end'
        })
      )
      if (removable.size === 0) return
      onDocumentChange({
        ...prev,
        nodes: prev.nodes.filter((n) => !removable.has(n.id)),
        edges: prev.edges.filter((e) => !removable.has(e.source) && !removable.has(e.target)),
        updatedAt: new Date().toISOString(),
      })
      if (selectedNodeIdRef.current && removable.has(selectedNodeIdRef.current)) {
        onSelectNodeId(null)
      }
    },
    [onDocumentChange, onSelectNodeId]
  )

  const nodeActions = useMemo<FlowCanvasNodeActions>(
    () => ({
      setNodeDisabled: (nodeId, disabled) => patchNodeData(nodeId, { disabled }),
      setNodeBreakpoint: (nodeId, breakpoint) => patchNodeData(nodeId, { breakpoint }),
      duplicateNode: (nodeId) => {
        const result = duplicateFlowNode(documentRef.current, nodeId)
        if (!result) return
        onSelectNodeId(result.nodeId)
        onDocumentChange(result.document)
      },
      requestDeleteNode: (nodeId) => {
        const node = nodesRef.current.find((n) => n.id === nodeId)
        if (!node) return
        if (node.data.nodeType === 'manual' || node.data.nodeType === 'end') return
        void (async () => {
          const ok = await confirmDeleteNodes([node])
          if (!ok) return
          selectedNodeIdRef.current = null
          onSelectNodeId(null)
          removeNodesFromDocument(new Set([nodeId]))
          setNodes((nds) => {
            const next = nds.filter((n) => n.id !== nodeId)
            nodesRef.current = next
            return next
          })
          setEdges((eds) => {
            const next = eds.filter((e) => e.source !== nodeId && e.target !== nodeId)
            edgesRef.current = next
            return next
          })
        })()
      },
    }),
    [
      confirmDeleteNodes,
      onDocumentChange,
      onSelectNodeId,
      patchNodeData,
      removeNodesFromDocument,
      setEdges,
      setNodes,
    ]
  )

  const handleBeforeDelete = useCallback(
    async ({ nodes: deletedNodes, edges: deletedEdges }: { nodes: Node[]; edges: Edge[] }) => {
      // Edge-only deletes (hover × / deleteElements) — never escalate to nodes.
      if (deletedNodes.length === 0 && deletedEdges.length > 0) {
        return { nodes: [], edges: deletedEdges }
      }

      // App selection is the source of truth for Delete / Backspace.
      const edgeId = selectedEdgeIdRef.current
      if (edgeId) {
        const edge = edgesRef.current.find((e) => e.id === edgeId)
        if (edge) return { nodes: [], edges: [edge] }
      }

      const nodeId = selectedNodeIdRef.current
      if (nodeId) {
        const node = nodesRef.current.find((n) => n.id === nodeId)
        if (node) {
          if (node.data.nodeType === 'manual' || node.data.nodeType === 'end') return false
          const ok = await confirmDeleteNodes([node])
          if (!ok) return false
          const connected = edgesRef.current.filter(
            (e) => e.source === nodeId || e.target === nodeId
          )
          return { nodes: [node], edges: connected }
        }
      }

      // RF multi-select: only edges selected
      const selectedEdges = edgesRef.current.filter((e) => e.selected)
      if (selectedEdges.length > 0 && deletedNodes.every((n) => !n.selected)) {
        return { nodes: [], edges: selectedEdges }
      }

      if (deletedNodes.length === 0) return true

      const removable = deletedNodes.filter(
        (n) => n.data?.nodeType !== 'manual' && n.data?.nodeType !== 'end'
      )
      if (removable.length === 0) return false
      return confirmDeleteNodes(removable)
    },
    [confirmDeleteNodes]
  )

  // Ensure Delete/Backspace removes the inspector-selected item even when RF
  // selection flags are momentarily out of sync.
  useEffect(() => {
    const isEditableTarget = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false
      if (target.isContentEditable) return true
      if (target.closest('[contenteditable="true"], .monaco-editor')) return true
      const field = target.closest('input, textarea, select, [role="textbox"]')
      if (!field) return false
      // Native buttons/checkboxes inside forms shouldn't block canvas Delete.
      if (field instanceof HTMLInputElement) {
        const type = field.type
        if (type === 'button' || type === 'submit' || type === 'checkbox' || type === 'radio') {
          return false
        }
      }
      return true
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Delete' && event.key !== 'Backspace') return
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return

      // Backspace in text fields edits text; Delete still removes the selected block
      // unless the caret is inside a multiline editor (textarea / Monaco).
      const editable = isEditableTarget(event.target)
      if (editable && event.key === 'Backspace') return
      if (
        editable &&
        event.key === 'Delete' &&
        (event.target instanceof HTMLTextAreaElement ||
          (event.target instanceof HTMLElement &&
            Boolean(event.target.closest('.monaco-editor, textarea'))))
      ) {
        return
      }

      const edgeId = selectedEdgeIdRef.current
      if (edgeId) {
        event.preventDefault()
        event.stopPropagation()
        const edge = edgesRef.current.find((e) => e.id === edgeId)
        if (!edge) return
        setEdges((eds) => {
          const next = eds.filter((e) => e.id !== edgeId)
          edgesRef.current = next
          return next
        })
        const prev = documentRef.current
        onDocumentChange({
          ...prev,
          edges: prev.edges.filter((e) => e.id !== edgeId),
          updatedAt: new Date().toISOString(),
        })
        selectedEdgeIdRef.current = null
        onSelectEdgeId(null)
        return
      }

      const nodeId = selectedNodeIdRef.current
      if (!nodeId) return

      const node = nodesRef.current.find((n) => n.id === nodeId)
      if (!node) return

      event.preventDefault()
      event.stopPropagation()
      void (async () => {
        const ok = await confirmDeleteNodes([node])
        if (!ok) return
        // Clear selection first so unmounting editors flush against a cleared selection
        // and cannot race with the document update.
        selectedNodeIdRef.current = null
        onSelectNodeId(null)
        removeNodesFromDocument(new Set([nodeId]))
        setNodes((nds) => {
          const next = nds.filter((n) => n.id !== nodeId)
          nodesRef.current = next
          return next
        })
        setEdges((eds) => {
          const next = eds.filter((e) => e.source !== nodeId && e.target !== nodeId)
          edgesRef.current = next
          return next
        })
      })()
    }

    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [
    confirmDeleteNodes,
    onDocumentChange,
    onSelectEdgeId,
    onSelectNodeId,
    removeNodesFromDocument,
    setEdges,
    setNodes,
  ])

  const onConnect = useCallback(
    (connection: Connection) => {
      const next = addEdge(connection, edgesRef.current)
      edgesRef.current = next
      setEdges(next)
      commit(nodesRef.current, next)
    },
    [commit, setEdges]
  )

  const onReconnect = useCallback(
    (oldEdge: Edge, newConnection: Connection) => {
      const next = reconnectEdge(oldEdge, newConnection, edgesRef.current)
      edgesRef.current = next
      setEdges(next)
      commit(nodesRef.current, next)
    },
    [commit, setEdges]
  )

  const { setHoveredEdgeId, clearHoveredEdgeIdSoon } = useFlowCanvasEdgeHover()

  const handleEdgeMouseEnter = useCallback(
    (_event: unknown, edge: Edge) => {
      setHoveredEdgeId(edge.id)
    },
    [setHoveredEdgeId]
  )

  const handleEdgeMouseLeave = useCallback(() => {
    clearHoveredEdgeIdSoon()
  }, [clearHoveredEdgeIdSoon])

  const handleNodesChange = useCallback(
    (changes: NodeChange[]) => {
      const removes = changes.filter(
        (c): c is NodeChange & { type: 'remove' } => c.type === 'remove'
      )

      const next = applyNodeChanges(changes, nodesRef.current)
      nodesRef.current = next
      setNodes(next)

      if (removes.length > 0) {
        const removedIds = new Set(removes.map((c) => c.id))
        const prev = documentRef.current
        const ghostRename = [...removedIds].every((id) => !prev.nodes.some((n) => n.id === id))
        if (!ghostRename) {
          const nextEdges = edgesRef.current.filter(
            (e) => !removedIds.has(e.source) && !removedIds.has(e.target)
          )
          edgesRef.current = nextEdges
          setEdges(nextEdges)
          commit(next, nextEdges)
          if (selectedNodeIdRef.current && removedIds.has(selectedNodeIdRef.current)) {
            onSelectNodeId(null)
          }
        }
      } else if (
        !fileBacked &&
        changes.some((c) => c.type === 'dimensions' && c.resizing === false)
      ) {
        commit(next, edgesRef.current)
      }

      for (const change of changes) {
        if (change.type !== 'select') continue
        if (change.selected) {
          selectedEdgeIdRef.current = null
          onSelectEdgeId(null)
          onSelectNodeId(change.id)
        } else if (selectedNodeIdRef.current === change.id) {
          // Don't clear when another node was selected in the same batch.
          const selectingOther = changes.some(
            (c) => c.type === 'select' && c.selected && c.id !== change.id
          )
          if (!selectingOther) onSelectNodeId(null)
        }
      }
    },
    [commit, onSelectEdgeId, onSelectNodeId, setEdges, setNodes, fileBacked]
  )

  const handleEdgesChange = useCallback(
    (changes: EdgeChange[]) => {
      const before = edgesRef.current
      const next = applyEdgeChanges(changes, before)

      if (changes.some((c) => c.type === 'remove')) {
        const prev = documentRef.current
        const staleAfterRename = changes.some((c) => {
          if (c.type !== 'remove') return false
          const rf = before.find((e) => e.id === c.id)
          const docEdge = prev.edges.find((e) => e.id === c.id)
          if (!rf || !docEdge) return false
          return rf.source !== docEdge.source || rf.target !== docEdge.target
        })
        if (staleAfterRename) {
          const restored = toRfEdges(prev, selectedEdgeIdRef.current)
          edgesRef.current = restored
          setEdges(restored)
          return
        }
        edgesRef.current = next
        setEdges(next)
        onDocumentChange({
          ...prev,
          edges: next.map((e) => ({
            id: e.id,
            source: e.source,
            target: e.target,
            sourceHandle: e.sourceHandle ?? null,
            targetHandle: e.targetHandle ?? null,
          })),
          updatedAt: new Date().toISOString(),
        })
        if (selectedEdgeIdRef.current && !next.some((e) => e.id === selectedEdgeIdRef.current)) {
          onSelectEdgeId(null)
        }
      } else {
        edgesRef.current = next
        setEdges(next)
      }

      for (const change of changes) {
        if (change.type !== 'select') continue
        if (change.selected) {
          selectedEdgeIdRef.current = change.id
          onSelectEdgeId(change.id)
          selectedNodeIdRef.current = null
          onSelectNodeId(null)
        } else if (selectedEdgeIdRef.current === change.id) {
          const selectingOther = changes.some(
            (c) => c.type === 'select' && c.selected && c.id !== change.id
          )
          if (!selectingOther) {
            selectedEdgeIdRef.current = null
            onSelectEdgeId(null)
          }
        }
      }
    },
    [onDocumentChange, onSelectEdgeId, onSelectNodeId, setEdges]
  )

  const handleNodesDelete = useCallback(
    (deleted: Node[]) => {
      const removedIds = new Set(deleted.map((n) => n.id))
      const prev = documentRef.current
      if ([...removedIds].every((id) => !prev.nodes.some((n) => n.id === id))) return
      onDocumentChange({
        ...prev,
        nodes: prev.nodes.filter((n) => !removedIds.has(n.id)),
        edges: prev.edges.filter((e) => !removedIds.has(e.source) && !removedIds.has(e.target)),
        updatedAt: new Date().toISOString(),
      })
      if (selectedNodeIdRef.current && removedIds.has(selectedNodeIdRef.current)) {
        onSelectNodeId(null)
      }
    },
    [onDocumentChange, onSelectNodeId]
  )

  const handleEdgesDelete = useCallback(
    (deleted: Edge[]) => {
      if (deleted.length === 0) return
      const removedIds = new Set(deleted.map((e) => e.id))
      setEdges((eds) => {
        const next = eds.filter((e) => !removedIds.has(e.id))
        edgesRef.current = next
        return next
      })
      const prev = documentRef.current
      onDocumentChange({
        ...prev,
        edges: prev.edges.filter((e) => !removedIds.has(e.id)),
        updatedAt: new Date().toISOString(),
      })
      if (selectedEdgeIdRef.current && removedIds.has(selectedEdgeIdRef.current)) {
        selectedEdgeIdRef.current = null
        onSelectEdgeId(null)
      }
    },
    [onDocumentChange, onSelectEdgeId, setEdges]
  )

  const handleNodeClick = useCallback(
    (_event: unknown, node: Node) => {
      selectedEdgeIdRef.current = null
      onSelectEdgeId(null)
      onSelectNodeId(node.id)
    },
    [onSelectEdgeId, onSelectNodeId]
  )

  const handleEdgeClick = useCallback(
    (_event: unknown, edge: Edge) => {
      // Sync refs immediately so Delete in the same tick is treated as edge-only.
      selectedNodeIdRef.current = null
      selectedEdgeIdRef.current = edge.id
      onSelectNodeId(null)
      onSelectEdgeId(edge.id)
      setNodes((nds) => {
        const next = nds.map((n) => (n.selected ? { ...n, selected: false } : n))
        nodesRef.current = next
        return next
      })
      setEdges((eds) => {
        const next = eds.map((e) => {
          const selected = e.id === edge.id
          return {
            ...e,
            selected,
            style: selected
              ? { stroke: 'var(--primary)', strokeWidth: 2.25, opacity: 1 }
              : DEFAULT_EDGE_OPTIONS.style,
            markerEnd: selected
              ? {
                  type: MarkerType.ArrowClosed,
                  width: 14,
                  height: 14,
                  color: 'var(--primary)',
                }
              : DEFAULT_EDGE_OPTIONS.markerEnd,
          }
        })
        edgesRef.current = next
        return next
      })
    },
    [onSelectEdgeId, onSelectNodeId, setEdges, setNodes]
  )

  const handlePaneClick = useCallback(() => {
    selectedNodeIdRef.current = null
    selectedEdgeIdRef.current = null
    onSelectNodeId(null)
    onSelectEdgeId(null)
  }, [onSelectEdgeId, onSelectNodeId])

  const addNode = useCallback(
    (type: FlowNodeType, position?: { x: number; y: number }, edgeId?: string) => {
      if (type === 'ai' && !isAssistantLlmConfigured()) return
      const dropAt =
        position ??
        (() => {
          const pane = globalThis.document.querySelector('.react-flow') as HTMLElement | null
          const rect = pane?.getBoundingClientRect()
          if (rect && rect.width > 0 && rect.height > 0) {
            return screenToFlowPosition({
              x: rect.left + rect.width / 2,
              y: rect.top + rect.height / 2,
            })
          }
          return { x: 80 + Math.random() * 120, y: 80 + Math.random() * 120 }
        })()

      if (edgeId) {
        const prev = documentRef.current
        const inserted = insertFlowNodeOnEdge(prev, edgeId, type, dropAt)
        if (inserted) {
          onDocumentChange(inserted.document)
          selectedEdgeIdRef.current = null
          onSelectEdgeId(null)
          onSelectNodeId(inserted.nodeId)
          return
        }
      }

      const flowNode = createFlowNode(type, dropAt)
      const prev = documentRef.current
      onDocumentChange({
        ...prev,
        nodes: [...prev.nodes, flowNode],
        updatedAt: new Date().toISOString(),
      })
      selectedEdgeIdRef.current = null
      onSelectEdgeId(null)
      onSelectNodeId(flowNode.id)
    },
    [onDocumentChange, onSelectEdgeId, onSelectNodeId, screenToFlowPosition]
  )

  useEffect(() => {
    onAddNodeType?.(addNode)
  }, [addNode, onAddNodeType])

  const focusNode = useCallback(
    (nodeId: string) => {
      const target = getNodes().find((n) => n.id === nodeId)
      const docNode = documentRef.current.nodes.find((n) => n.id === nodeId)
      const pos = docNode?.position ?? target?.position
      if (!pos) return
      const { width: paneW, height: paneH } = storeApi.getState()
      if (paneW <= 0 || paneH <= 0) return
      const next = viewportToFitNode(
        {
          position: pos,
          width: target?.measured?.width ?? target?.width ?? 220,
          height: target?.measured?.height ?? target?.height ?? 88,
        },
        paneW,
        paneH
      )
      programmaticViewportRef.current = true
      void Promise.resolve(setViewport(next, { duration: 280 })).then(() => {
        window.setTimeout(() => {
          programmaticViewportRef.current = false
        }, 50)
      })
    },
    [getNodes, setViewport, storeApi]
  )

  useEffect(() => {
    onFocusNode?.(focusNode)
  }, [focusNode, onFocusNode])

  const resolvePaletteInsertEdge = useCallback(
    (clientX: number, clientY: number, flowPos: { x: number; y: number }) => {
      const fromDom = hitFlowEdgeInsertTarget(clientX, clientY)
      if (fromDom) return fromDom
      const zoom = Math.max(getViewport().zoom, 0.2)
      return nearestEdgeOnSegments(
        flowPos,
        edgeHitSegmentsFromGraph(nodesRef.current, edgesRef.current),
        36 / zoom
      )
    },
    [getViewport]
  )

  const onDragOver = useCallback((event: DragEvent) => {
    const types = Array.from(event.dataTransfer.types)
    const isPaletteDrag =
      Boolean(peekFlowNodeDragType()) ||
      types.includes(FLOW_NODE_DND_MIME) ||
      types.includes('text/plain') ||
      types.includes('Text')
    if (!isPaletteDrag) return
    event.preventDefault()
    event.dataTransfer.dropEffect = 'copy'
  }, [])

  const onDrop = useCallback(
    (event: DragEvent) => {
      if (readOnly) return
      const raw = decodeFlowNodeDragType(event.dataTransfer)
      if (!raw || !(FLOW_NODE_TYPES as string[]).includes(raw)) return
      event.preventDefault()
      event.stopPropagation()
      markFlowNodeDragDropped()
      const position = screenToFlowPosition({
        x: event.clientX,
        y: event.clientY,
      })
      addNode(
        raw as FlowNodeType,
        position,
        resolvePaletteInsertEdge(event.clientX, event.clientY, position)
      )
    },
    [addNode, readOnly, resolvePaletteInsertEdge, screenToFlowPosition]
  )

  // Pointer DnD from palette (required on Tauri/WKWebView — HTML5 dragover never fires).
  useEffect(() => {
    const root = canvasRootRef.current
    if (!root) return
    const onPaletteDrop = (event: Event) => {
      const { type, clientX, clientY, edgeId } = (event as CustomEvent<FlowPaletteDropDetail>)
        .detail
      if (!(FLOW_NODE_TYPES as string[]).includes(type)) return
      const position = screenToFlowPosition({ x: clientX, y: clientY })
      addNode(
        type as FlowNodeType,
        position,
        edgeId ?? resolvePaletteInsertEdge(clientX, clientY, position)
      )
    }
    root.addEventListener(FLOW_PALETTE_DROP_EVENT, onPaletteDrop)
    return () => root.removeEventListener(FLOW_PALETTE_DROP_EVENT, onPaletteDrop)
  }, [addNode, resolvePaletteInsertEdge, screenToFlowPosition])

  const handleNodeDrag = useCallback(
    (event: unknown, dragged: Node) => {
      const shift = pointerShiftHeld(event)
      setNodeMoveInsertActive(shift)
      if (!shift) {
        clearPaletteInsertHover()
        return
      }
      const client = pointerClient(event)
      if (!client) return
      const flowPos = screenToFlowPosition({ x: client.clientX, y: client.clientY })
      const zoom = Math.max(getViewport().zoom, 0.2)
      const edgeId = hitEdgeForNodeMove(
        client.clientX,
        client.clientY,
        flowPos,
        dragged.id,
        nodesRef.current,
        edgesRef.current,
        72 / zoom
      )
      setPaletteInsertHover(edgeId, client.clientX, client.clientY)
    },
    [getViewport, screenToFlowPosition]
  )

  const handleNodeDragStop = useCallback(
    (event: unknown, dragged: Node, draggedNodes?: Node[]) => {
      const moved = draggedNodes?.length ? draggedNodes : [dragged]
      const client = pointerClient(event)
      let spliced = false
      if (pointerShiftHeld(event) && moved.length === 1 && client) {
        const flowPos = screenToFlowPosition({ x: client.clientX, y: client.clientY })
        const zoom = Math.max(getViewport().zoom, 0.2)
        const edgeId = hitEdgeForNodeMove(
          client.clientX,
          client.clientY,
          flowPos,
          dragged.id,
          nodesRef.current,
          edgesRef.current,
          72 / zoom
        )
        if (edgeId) {
          const prev = documentRef.current
          const withDragPos: FlowDocument = {
            ...prev,
            nodes: prev.nodes.map((n) =>
              n.id === dragged.id ? { ...n, position: { ...dragged.position } } : n
            ),
          }
          const result = moveFlowNodeOntoEdge(withDragPos, dragged.id, edgeId, dragged.position)
          if (result) {
            spliced = true
            const rfNodes = toRfNodes(result.document, runStatus, result.nodeId)
            const rfEdges = toRfEdges(result.document, null)
            nodesRef.current = rfNodes
            edgesRef.current = rfEdges
            setNodes(rfNodes)
            setEdges(rfEdges)
            selectedEdgeIdRef.current = null
            onSelectEdgeId(null)
            onSelectNodeId(result.nodeId)
            onDocumentChange(result.document)
          }
        }
      }
      setNodeMoveInsertActive(false)
      clearPaletteInsertHover()
      if (spliced) return
      const movedById = new Map(moved.map((n) => [n.id, n]))
      const next = nodesRef.current.map((n) => {
        const m = movedById.get(n.id)
        return m ? { ...n, position: { ...m.position } } : n
      })
      nodesRef.current = next
      setNodes(next)
      commit(next, edgesRef.current)
    },
    [
      commit,
      getViewport,
      onDocumentChange,
      onSelectEdgeId,
      onSelectNodeId,
      runStatus,
      screenToFlowPosition,
      setEdges,
      setNodes,
    ]
  )

  useEffect(() => {
    return () => {
      setNodeMoveInsertActive(false)
      clearPaletteInsertHover()
    }
  }, [])

  const handleOrganize = useCallback(async () => {
    const requestId = ++organizeRequestRef.current
    const ids = getNodes().map((n) => n.id)
    if (ids.length === 0) return

    updateNodeInternals(ids)
    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
    })
    if (requestId !== organizeRequestRef.current) return

    const layouted = await layoutFlowElements(getNodes(), edgesRef.current)
    if (requestId !== organizeRequestRef.current) return

    nodesRef.current = layouted
    setNodes(layouted)
    commit(layouted, edgesRef.current)

    programmaticViewportRef.current = true
    requestAnimationFrame(() => {
      if (requestId !== organizeRequestRef.current) return
      void fitView({
        ...FIT_VIEW_OPTIONS,
        duration: 200,
      }).then(() => {
        persistViewport(getViewport())
        window.setTimeout(() => {
          programmaticViewportRef.current = false
        }, 50)
      })
    })
  }, [commit, fitView, getNodes, getViewport, persistViewport, setNodes, updateNodeInternals])

  return (
    <section
      ref={canvasRootRef}
      aria-label={t('flows.title')}
      className="flow-canvas h-full min-h-0 w-full flex-1"
      onDragOver={onDragOver}
      onDrop={onDrop}
    >
      <ConfirmDialog />
      <TooltipProvider delayDuration={250}>
        <FlowCanvasNodeActionsProvider value={nodeActions}>
          <ReactFlow
            className="h-full w-full"
            nodes={nodes}
            edges={edges}
            onNodesChange={handleNodesChange}
            onEdgesChange={handleEdgesChange}
            onBeforeDelete={handleBeforeDelete}
            onNodesDelete={handleNodesDelete}
            onEdgesDelete={handleEdgesDelete}
            onNodeClick={handleNodeClick}
            onEdgeClick={handleEdgeClick}
            onPaneClick={handlePaneClick}
            onNodeDrag={handleNodeDrag}
            onNodeDragStop={handleNodeDragStop}
            onConnect={onConnect}
            onReconnect={onReconnect}
            onEdgeMouseEnter={handleEdgeMouseEnter}
            onEdgeMouseLeave={handleEdgeMouseLeave}
            onDragOver={onDragOver}
            onDrop={onDrop}
            onMoveStart={handleMoveStart}
            onMoveEnd={handleMoveEnd}
            nodeTypes={nodeTypes}
            edgeTypes={edgeTypes}
            defaultEdgeOptions={DEFAULT_EDGE_OPTIONS}
            connectionLineType={ConnectionLineType.Straight}
            connectionLineStyle={{ stroke: 'var(--muted-foreground)', strokeWidth: 1.5 }}
            nodesDraggable={!readOnly}
            nodesConnectable={!readOnly}
            elementsSelectable
            edgesFocusable
            edgesReconnectable
            elevateEdgesOnSelect
            selectNodesOnDrag={false}
            onlyRenderVisibleElements
            // Shift is used to drop a node onto a wire; keep Cmd/Ctrl-click for multi-select.
            selectionKeyCode={null}
            // Selection-aware Delete/Backspace is handled in a window keydown listener
            // so the inspector-selected node or edge is always the one removed.
            deleteKeyCode={null}
            colorMode={theme}
            defaultViewport={restoreFocusNodeId ? undefined : (savedViewport ?? undefined)}
            fitView={false}
            onInit={() => applyViewportRestore()}
            fitViewOptions={FIT_VIEW_OPTIONS}
            minZoom={0.2}
            maxZoom={2}
            proOptions={{ hideAttribution: true }}
          >
            <Background
              id="flows-dots"
              variant={BackgroundVariant.Dots}
              color="var(--border)"
              gap={18}
              size={1.25}
            />
            <FlowCanvasControls onOrganize={handleOrganize} />
            {showMinimap && nodes.length <= MINIMAP_NODE_LIMIT ? (
              <MiniMap
                pannable
                zoomable
                position="bottom-right"
                nodeStrokeColor="var(--border)"
                nodeStrokeWidth={2}
                maskColor="color-mix(in oklab, var(--foreground) 30%, transparent)"
                style={{
                  width: mobile ? 96 : 200,
                  height: mobile ? 72 : 150,
                  backgroundColor: 'var(--card)',
                  border: '1px solid var(--border)',
                  borderRadius: '6px',
                }}
              />
            ) : null}
          </ReactFlow>
        </FlowCanvasNodeActionsProvider>
      </TooltipProvider>
    </section>
  )
}
