/**
 * Structured auto-layout for flowcharts.
 *
 * Programs are trees (sequences, branches, loops), so instead of a generic
 * graph layout we compute positions recursively. This guarantees:
 * - every sequence sits on one vertical axis,
 * - if/else branches sit at ±d from the parent axis (perfect symmetry)
 *   and merge back on that axis at a join point,
 * - loop returns run on the left, loop exits on the right, outside the body,
 * - edges are orthogonal and never cross nodes or each other.
 */
import type { Block, BranchKey, Location, NodeKind } from "./types"

export const NODE_W = 220
export const NODE_H = 56
export const GAP_Y = 48
export const GAP_X = 48
export const JOIN_DROP = 24
export const LOOP_PAD = 32
const INSERT_RADIUS = 14

export type Point = [number, number]

export interface LayoutNode {
  id: string
  kind: NodeKind
  x: number
  y: number
  block?: Block
}

export interface LayoutEdge {
  id: string
  points: Point[]
  arrow: boolean
  variant?: "loop"
}

export interface LayoutLabel {
  id: string
  text: string
  x: number
  y: number
  anchor: "start" | "end"
}

export interface InsertPoint {
  id: string
  x: number
  y: number
  location: Location
}

export interface JoinPoint {
  id: string
  x: number
  y: number
}

export interface FlowLayout {
  nodes: LayoutNode[]
  edges: LayoutEdge[]
  labels: LayoutLabel[]
  inserts: InsertPoint[]
  joins: JoinPoint[]
  bounds: { minX: number; minY: number; maxX: number; maxY: number }
}

interface Extent {
  height: number
  left: number
  right: number
}

export const START_ID = "__start"
export const END_ID = "__end"

export function layoutProgram(blocks: Block[]): FlowLayout {
  const cache = new Map<string, Extent>()
  const out: FlowLayout = {
    nodes: [],
    edges: [],
    labels: [],
    inserts: [],
    joins: [],
    bounds: { minX: 0, minY: 0, maxX: 0, maxY: 0 },
  }

  function measureSeq(list: Block[]): Extent {
    let height = GAP_Y * (list.length + 1)
    let left = -INSERT_RADIUS
    let right = INSERT_RADIUS
    for (const block of list) {
      const m = measureBlock(block)
      height += m.height
      left = Math.min(left, m.left)
      right = Math.max(right, m.right)
    }
    return { height, left, right }
  }

  function branchOffset(block: Block & { kind: "if" }) {
    const t = measureSeq(block.then)
    const e = measureSeq(block.else)
    const d = Math.max(NODE_W / 2 + GAP_X / 2, t.right + GAP_X / 2, -e.left + GAP_X / 2)
    return { t, e, d }
  }

  function measureBlock(block: Block): Extent {
    const cached = cache.get(block.id)
    if (cached) return cached
    let result: Extent
    if (block.kind === "if") {
      const { t, e, d } = branchOffset(block)
      result = {
        height: NODE_H + Math.max(t.height, e.height) + JOIN_DROP,
        left: Math.min(-NODE_W / 2, -d + t.left),
        right: Math.max(NODE_W / 2, d + e.right),
      }
    } else if (block.kind === "while" || block.kind === "for" || block.kind === "doWhile") {
      const b = measureSeq(block.body)
      result = {
        height: NODE_H + b.height + JOIN_DROP * 2,
        left: Math.min(b.left, -NODE_W / 2) - LOOP_PAD,
        right: Math.max(b.right, NODE_W / 2) + LOOP_PAD,
      }
    } else if (block.kind === "function") {
      const b = measureSeq(block.body)
      const side = NODE_W + GAP_X
      result = {
        height: NODE_H + b.height + JOIN_DROP,
        left: -NODE_W / 2,
        right: Math.max(NODE_W / 2, side + b.right),
      }
    } else {
      result = { height: NODE_H, left: -NODE_W / 2, right: NODE_W / 2 }
    }
    cache.set(block.id, result)
    return result
  }

  function placeSeq(list: Block[], parentId: string | null, branch: BranchKey, cx: number, top: number, endArrow: boolean) {
    const key = `${parentId ?? "root"}:${branch}`
    let y = top
    for (let i = 0; i <= list.length; i++) {
      const leadsToBlock = i < list.length
      out.edges.push({
        id: `seg:${key}:${i}`,
        points: [
          [cx, y],
          [cx, y + GAP_Y],
        ],
        arrow: leadsToBlock || endArrow,
      })
      out.inserts.push({
        id: `ins:${key}:${i}`,
        x: cx,
        y: y + GAP_Y / 2,
        location: { parentId, branch, index: i },
      })
      y += GAP_Y
      if (leadsToBlock) {
        placeBlock(list[i], cx, y)
        y += measureBlock(list[i]).height
      }
    }
    return y
  }

  function placeBlock(block: Block, cx: number, top: number) {
    if (block.kind === "doWhile") {
      const m = measureBlock(block)
      const bodyEnd = placeSeq(block.body, block.id, "body", cx, top, false)
      const cy = bodyEnd + NODE_H / 2
      const bottom = top + m.height
      out.nodes.push({ id: block.id, kind: block.kind, x: cx - NODE_W / 2, y: bodyEnd, block })
      out.edges.push({
        id: `return:${block.id}`,
        points: [[cx - NODE_W / 2, cy], [cx + m.left, cy], [cx + m.left, top], [cx, top]],
        arrow: true,
        variant: "loop",
      })
      out.edges.push({ id: `exit:${block.id}`, points: [[cx, bodyEnd + NODE_H], [cx, bottom]], arrow: false })
      out.labels.push({ id: `again:${block.id}`, text: "Again", x: cx - NODE_W / 2 - 8, y: cy - 8, anchor: "end" })
      out.labels.push({ id: `done:${block.id}`, text: "Done", x: cx + 10, y: bodyEnd + NODE_H + 13, anchor: "start" })
      return
    }
    out.nodes.push({ id: block.id, kind: block.kind, x: cx - NODE_W / 2, y: top, block })
    const cy = top + NODE_H / 2
    const bottom = top + measureBlock(block).height

    if (block.kind === "if") {
      const { t, e, d } = branchOffset(block)
      const lx = cx - d
      const rx = cx + d
      const branchTop = top + NODE_H
      const joinY = branchTop + Math.max(t.height, e.height)

      out.edges.push({
        id: `if-l:${block.id}`,
        points: [
          [cx - NODE_W / 2, cy],
          [lx, cy],
          [lx, branchTop],
        ],
        arrow: false,
      })
      out.edges.push({
        id: `if-r:${block.id}`,
        points: [
          [cx + NODE_W / 2, cy],
          [rx, cy],
          [rx, branchTop],
        ],
        arrow: false,
      })
      out.labels.push({ id: `yes:${block.id}`, text: "Yes", x: cx - NODE_W / 2 - 8, y: cy - 8, anchor: "end" })
      out.labels.push({ id: `no:${block.id}`, text: "No", x: cx + NODE_W / 2 + 8, y: cy - 8, anchor: "start" })

      const thenEnd = placeSeq(block.then, block.id, "then", lx, branchTop, false)
      const elseEnd = placeSeq(block.else, block.id, "else", rx, branchTop, false)

      out.edges.push({
        id: `merge-l:${block.id}`,
        points: [
          [lx, thenEnd],
          [lx, bottom],
          [cx, bottom],
        ],
        arrow: false,
      })
      out.edges.push({
        id: `merge-r:${block.id}`,
        points: [
          [rx, elseEnd],
          [rx, bottom],
          [cx, bottom],
        ],
        arrow: false,
      })
      out.joins.push({ id: `join:${block.id}`, x: cx, y: bottom })
      return
    }

    if (block.kind === "function") {
      const sideX = cx + NODE_W + GAP_X
      const branchTop = top + NODE_H
      out.edges.push({
        id: `function-body:${block.id}`,
        points: [[cx + NODE_W / 2, cy], [sideX, cy], [sideX, branchTop]],
        arrow: false,
      })
      out.labels.push({ id: `function-call:${block.id}`, text: "On call", x: cx + NODE_W / 2 + 8, y: cy - 8, anchor: "start" })
      const bodyEnd = placeSeq(block.body, block.id, "body", sideX, branchTop, false)
      out.joins.push({ id: `function-end:${block.id}`, x: sideX, y: bodyEnd })
      out.edges.push({ id: `function-next:${block.id}`, points: [[cx, top + NODE_H], [cx, bottom]], arrow: false })
      return
    }

    if (block.kind === "while" || block.kind === "for") {
      const m = measureBlock(block)
      const loopX = cx + m.left
      const exitX = cx + m.right
      const bodyEnd = placeSeq(block.body, block.id, "body", cx, top + NODE_H, false)
      const returnY = bodyEnd + JOIN_DROP

      out.edges.push({
        id: `return:${block.id}`,
        points: [
          [cx, bodyEnd],
          [cx, returnY],
          [loopX, returnY],
          [loopX, cy],
          [cx - NODE_W / 2, cy],
        ],
        arrow: true,
        variant: "loop",
      })
      out.edges.push({
        id: `exit:${block.id}`,
        points: [
          [cx + NODE_W / 2, cy],
          [exitX, cy],
          [exitX, bottom],
          [cx, bottom],
        ],
        arrow: false,
      })
      out.labels.push({
        id: `yes:${block.id}`,
        text: block.kind === "for" ? "Next" : "Yes",
        x: cx + 10,
        y: top + NODE_H + 13,
        anchor: "start",
      })
      out.labels.push({
        id: `no:${block.id}`,
        text: block.kind === "for" ? "Done" : "No",
        x: cx + NODE_W / 2 + 8,
        y: cy - 8,
        anchor: "start",
      })
      out.joins.push({ id: `join:${block.id}`, x: cx, y: bottom })
    }
  }

  out.nodes.push({ id: START_ID, kind: "start", x: -NODE_W / 2, y: 0 })
  const end = placeSeq(blocks, null, "blocks", 0, NODE_H, true)
  out.nodes.push({ id: END_ID, kind: "end", x: -NODE_W / 2, y: end })

  const rootExtent = measureSeq(blocks)
  out.bounds = {
    minX: Math.min(-NODE_W / 2, rootExtent.left),
    maxX: Math.max(NODE_W / 2, rootExtent.right),
    minY: 0,
    maxY: end + NODE_H,
  }
  return out
}

export function pointsToPath(points: Point[]) {
  return points.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x} ${y}`).join(" ")
}
