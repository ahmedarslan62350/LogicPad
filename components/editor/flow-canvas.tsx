"use client"

import { useEffect, useMemo } from "react"
import {
  Background,
  BackgroundVariant,
  MiniMap,
  Panel,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type NodeTypes,
} from "@xyflow/react"
import { Maximize, Minus, Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { NODE_H, NODE_W, layoutProgram } from "@/lib/flow/layout"
import { validateProgram } from "@/lib/flow/validate"
import { useEditorStore } from "@/lib/store/editor-store"
import { EdgeLayer } from "./edge-layer"
import { FlowNode, type FlowNodeType } from "./flow-node"

const nodeTypes: NodeTypes = { flow: FlowNode }

function ZoomControls() {
  const { zoomIn, zoomOut, fitView } = useReactFlow()
  const controls = [
    { label: "Zoom in", icon: Plus, action: () => zoomIn({ duration: 200 }) },
    { label: "Zoom out", icon: Minus, action: () => zoomOut({ duration: 200 }) },
    { label: "Fit to screen", icon: Maximize, action: () => fitView({ duration: 300, padding: 0.2 }) },
  ]
  return (
    <Panel position="bottom-left" className="m-3!">
      <div className="flex flex-col overflow-hidden rounded-lg border bg-background shadow-soft" role="toolbar" aria-label="Zoom">
        {controls.map(({ label, icon: Icon, action }) => (
          <Tooltip key={label}>
            <TooltipTrigger
              render={<Button variant="ghost" size="icon" className="rounded-none" aria-label={label} onClick={action} />}
            >
              <Icon />
            </TooltipTrigger>
            <TooltipContent side="right">{label}</TooltipContent>
          </Tooltip>
        ))}
      </div>
    </Panel>
  )
}

function Canvas() {
  const blocks = useEditorStore((s) => s.program.blocks)
  const select = useEditorStore((s) => s.select)
  const setDragging = useEditorStore((s) => s.setDragging)

  const layout = useMemo(() => layoutProgram(blocks), [blocks])
  const active = useEditorStore(s => s.activeId)
  const selected = useEditorStore(s => s.selectedId)
  const { setCenter, getZoom, viewportInitialized } = useReactFlow()
  useEffect(() => {
    if (!viewportInitialized || !window.matchMedia("(max-width: 1023px)").matches) return
    const target = active || selected
    const node = target ? layout.nodes.find(n => n.id === target) : layout.nodes[0]
    if (!node) return
    const frame = requestAnimationFrame(() => {
      const zoom = Math.max(0.95, getZoom())
      const offset = target ? 0 : Math.min(210, window.innerHeight * 0.24)
      setCenter(node.x + NODE_W / 2, node.y + NODE_H / 2 + offset, { zoom })
    })
    return () => cancelAnimationFrame(frame)
  }, [active, selected, layout, viewportInitialized, setCenter, getZoom])
  const issues = useMemo(() => validateProgram(blocks), [blocks])

  const nodes = useMemo<FlowNodeType[]>(
    () =>
      layout.nodes.map((node) => ({
        id: node.id,
        type: "flow",
        position: { x: node.x, y: node.y },
        width: NODE_W,
        height: NODE_H,
        draggable: false,
        selectable: false,
        connectable: false,
        data: { kind: node.kind, block: node.block, error: issues.get(node.id)?.message },
      })),
    [layout, issues],
  )

  return (
    <div
      className="flow-animated relative h-full w-full bg-canvas"
      onDragEnd={() => setDragging(null)}
      onDragOver={(event) => event.preventDefault()}
      onDrop={() => setDragging(null)}
    >
      <ReactFlow
        nodes={nodes}
        edges={[]}
        nodeTypes={nodeTypes}
        fitView
        fitViewOptions={{ padding: 0.2, maxZoom: 1 }}
        minZoom={0.2}
        maxZoom={2}
        nodesDraggable={false}
        nodesConnectable={false}
        elementsSelectable={false}
        panOnScroll
        zoomOnDoubleClick={false}
        onPaneClick={() => select(null)}
        // A node handler keeps React Flow from disabling pointer events on non-selectable nodes.
        onNodeClick={() => {}}
        attributionPosition="bottom-right"
        aria-label="Flowchart canvas"
      >
        <Background variant={BackgroundVariant.Dots} gap={20} size={1.2} color="var(--canvas-dot)" />
        <EdgeLayer layout={layout} />
        <ZoomControls />
        <MiniMap
          position="top-right"
          pannable
          zoomable
          ariaLabel="Flowchart overview"
          className="m-3! hidden! overflow-hidden rounded-lg border bg-background! lg:block!"
          nodeColor="var(--muted-foreground)"
          nodeStrokeWidth={0}
          nodeBorderRadius={4}
          maskColor="color-mix(in oklch, var(--background) 60%, transparent)"
          style={{ width: 160, height: 110 }}
        />
      </ReactFlow>
    </div>
  )
}

export function FlowCanvas() {
  return (
    <ReactFlowProvider>
      <Canvas />
    </ReactFlowProvider>
  )
}
