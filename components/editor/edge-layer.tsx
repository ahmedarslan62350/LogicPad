"use client"

import { memo } from "react"
import { ViewportPortal } from "@xyflow/react"
import { pointsToPath, type FlowLayout } from "@/lib/flow/layout"
import { InsertButton } from "./insert-menu"

/**
 * Edges, branch labels, join dots and insert buttons live in flow coordinates
 * inside React Flow's viewport, so they pan and zoom with the nodes.
 */
function EdgeLayerComponent({ layout }: { layout: FlowLayout }) {
  return (
    <ViewportPortal>
      <svg className="pointer-events-none absolute left-0 top-0 overflow-visible" width={1} height={1} aria-hidden="true">
        <defs>
          <marker id="flow-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0 1 L9 5 L0 9 Z" className="fill-edge" />
          </marker>
        </defs>
        {layout.edges.map((edge) => (
          <path
            key={edge.id}
            className="flow-edge-path fill-none stroke-edge"
            d={pointsToPath(edge.points)}
            strokeWidth={1.5}
            strokeLinejoin="round"
            markerEnd={edge.arrow ? "url(#flow-arrow)" : undefined}
          />
        ))}
      </svg>

      <div className="pointer-events-none absolute left-0 top-0" aria-hidden="true">
        {layout.joins.map((join) => (
          <span
            key={join.id}
            className="flow-overlay-item absolute left-0 top-0 block size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-edge"
            style={{ transform: `translate(${join.x}px, ${join.y}px)` }}
          />
        ))}
        {layout.labels.map((label) => (
          <span
            key={label.id}
            className="flow-overlay-item absolute left-0 top-0 whitespace-nowrap text-xs font-medium leading-none text-muted-foreground"
            style={{
              transform: `translate(${label.x}px, ${label.y - 10}px) translateX(${label.anchor === "end" ? "-100%" : "0"})`,
            }}
          >
            {label.text}
          </span>
        ))}
      </div>

      <div className="pointer-events-none absolute left-0 top-0">
        {layout.inserts.map((point) => (
          <InsertButton key={point.id} location={point.location} x={point.x} y={point.y} />
        ))}
      </div>
    </ViewportPortal>
  )
}

export const EdgeLayer = memo(EdgeLayerComponent)
