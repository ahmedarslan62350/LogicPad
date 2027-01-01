import { NODE_H, NODE_W } from "@/lib/flow/layout"
import type { NodeKind } from "@/lib/flow/types"

const W = NODE_W
const H = NODE_H
const I = 1

/** Classic flowchart silhouettes, drawn inside a 220×56 box. */
function shapePath(kind: NodeKind): string {
  switch (kind) {
    case "start":
    case "end":
      return roundedRect(H / 2)
    case "input":
    case "output":
      return poly([
        [I + 14, I],
        [W - I, I],
        [W - I - 14, H - I],
        [I, H - I],
      ])
    case "if":
      return poly([
        [I, H / 2],
        [I + 22, I],
        [W - I - 22, I],
        [W - I, H / 2],
        [W - I - 22, H - I],
        [I + 22, H - I],
      ])
    case "while":
    case "doWhile":
    case "for":
      return poly([
        [I + 10, I],
        [W - I - 10, I],
        [W - I, I + 10],
        [W - I, H - I - 10],
        [W - I - 10, H - I],
        [I + 10, H - I],
        [I, H - I - 10],
        [I, I + 10],
      ])
    case "comment":
      return poly([
        [I, I],
        [W - I - 14, I],
        [W - I, I + 14],
        [W - I, H - I],
        [I, H - I],
      ])
    default:
      return roundedRect(8)
  }
}

function poly(points: [number, number][]) {
  return `M${points.map(([x, y]) => `${x} ${y}`).join(" L")} Z`
}

function roundedRect(r: number) {
  const x0 = I
  const y0 = I
  const x1 = W - I
  const y1 = H - I
  return `M${x0 + r} ${y0} H${x1 - r} A${r} ${r} 0 0 1 ${x1} ${y0 + r} V${y1 - r} A${r} ${r} 0 0 1 ${x1 - r} ${y1} H${x0 + r} A${r} ${r} 0 0 1 ${x0} ${y1 - r} V${y0 + r} A${r} ${r} 0 0 1 ${x0 + r} ${y0} Z`
}

export type NodeVisualState = "idle" | "running" | "error"

export function NodeShape({ kind, state }: { kind: NodeKind; state: NodeVisualState }) {
  const running = state === "running"
  const error = state === "error"
  return (
    <svg
      className="pointer-events-none absolute inset-0 overflow-visible"
      width={W}
      height={H}
      viewBox={`0 0 ${W} ${H}`}
      aria-hidden="true"
    >
      <path
        d={shapePath(kind)}
        className={error ? "fill-red-50 stroke-red-600 dark:fill-red-950 dark:stroke-red-400" : running ? "fill-foreground stroke-foreground" : kind === "comment" ? "fill-muted stroke-foreground/40" : "fill-node stroke-foreground"}
        strokeWidth={error ? 2.5 : 1}
        strokeDasharray={error ? "7 4" : undefined}
        strokeLinejoin="round"
        style={{ filter: "drop-shadow(0 1px 1px oklch(0 0 0 / 0.06))" }}
      />
      {kind === "comment" && !running && (
        <path d={`M${W - I - 14} ${I} V${I + 14} H${W - I}`} className="fill-none stroke-foreground/40" strokeWidth={1} />
      )}
    </svg>
  )
}

/** Horizontal inner padding so text clears slanted or pointed edges. */
export function contentInset(kind: NodeKind) {
  if (kind === "if") return 28
  if (kind === "input" || kind === "output") return 22
  return 14
}
