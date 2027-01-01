import type { Block, BranchKey, Location } from "./types"

export function newId() {
  return Math.random().toString(36).slice(2, 10)
}

export function childBranches(block: Block): { key: BranchKey; list: Block[] }[] {
  switch (block.kind) {
    case "if":
      return [
        { key: "then", list: block.then },
        { key: "else", list: block.else },
      ]
    case "while":
    case "doWhile":
    case "function":
    case "for":
      return [{ key: "body", list: block.body }]
    default:
      return []
  }
}

export function hasChildren(block: Block) {
  return childBranches(block).some((branch) => branch.list.length > 0)
}

export function countDescendants(block: Block): number {
  return childBranches(block).reduce(
    (sum, branch) => sum + branch.list.reduce((s, child) => s + 1 + countDescendants(child), 0),
    0,
  )
}

export interface FoundBlock {
  block: Block
  location: Location
}

export function findBlock(blocks: Block[], id: string, parentId: string | null = null, branch: BranchKey = "blocks"): FoundBlock | null {
  for (let index = 0; index < blocks.length; index++) {
    const block = blocks[index]
    if (block.id === id) return { block, location: { parentId, branch, index } }
    for (const child of childBranches(block)) {
      const found = findBlock(child.list, id, block.id, child.key)
      if (found) return found
    }
  }
  return null
}

/** Flatten blocks in visual (top to bottom, then-before-else) order. */
export function flattenBlocks(blocks: Block[], out: Block[] = []): Block[] {
  for (const block of blocks) {
    out.push(block)
    for (const child of childBranches(block)) flattenBlocks(child.list, out)
  }
  return out
}

function withBranch(block: Block, key: BranchKey, list: Block[]): Block {
  return { ...block, [key]: list } as Block
}

/** Apply fn to the list identified by (parentId, branch), returning a new tree. */
function editList(blocks: Block[], parentId: string | null, branch: BranchKey, fn: (list: Block[]) => Block[]): Block[] {
  if (parentId === null) return fn(blocks)
  let changed = false
  const next = blocks.map((block) => {
    if (changed) return block
    if (block.id === parentId) {
      changed = true
      const current = childBranches(block).find((b) => b.key === branch)
      return withBranch(block, branch, fn(current ? current.list : []))
    }
    const branches = childBranches(block)
    if (branches.length === 0) return block
    let updated = block
    for (const child of branches) {
      const list = editList(child.list, parentId, branch, fn)
      if (list !== child.list) {
        updated = withBranch(updated, child.key, list)
        changed = true
      }
    }
    return updated
  })
  return changed ? next : blocks
}

export function insertBlocks(blocks: Block[], location: Location, inserted: Block[]): Block[] {
  return editList(blocks, location.parentId, location.branch, (list) => {
    const index = Math.max(0, Math.min(location.index, list.length))
    return [...list.slice(0, index), ...inserted, ...list.slice(index)]
  })
}

export function removeBlock(blocks: Block[], id: string, keepChildren: boolean): Block[] {
  const found = findBlock(blocks, id)
  if (!found) return blocks
  const { parentId, branch, index } = found.location
  const replacement = keepChildren ? childBranches(found.block).flatMap((b) => b.list) : []
  return editList(blocks, parentId, branch, (list) => [...list.slice(0, index), ...replacement, ...list.slice(index + 1)])
}

export function updateBlock(blocks: Block[], id: string, patch: Partial<Block>): Block[] {
  const found = findBlock(blocks, id)
  if (!found) return blocks
  const { parentId, branch, index } = found.location
  return editList(blocks, parentId, branch, (list) =>
    list.map((block, i) => (i === index ? ({ ...block, ...patch, id: block.id, kind: block.kind } as Block) : block)),
  )
}

export function cloneWithNewIds(block: Block): Block {
  const copy = { ...block, id: newId() } as Block
  for (const child of childBranches(block)) {
    ;(copy as unknown as Record<BranchKey, Block[]>)[child.key] = child.list.map(cloneWithNewIds)
  }
  return copy
}

/** The location directly after a block, in the same list. */
export function locationAfter(blocks: Block[], id: string): Location | null {
  const found = findBlock(blocks, id)
  if (!found) return null
  return { ...found.location, index: found.location.index + 1 }
}
