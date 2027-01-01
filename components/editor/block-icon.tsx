import {
  Box,
  CornerDownLeft,
  Equal,
  Keyboard,
  MessageSquare,
  Play,
  Repeat,
  Repeat1,
  Split,
  Square,
  SquareFunction,
  StickyNote,
  type LucideIcon,
} from "lucide-react"
import type { NodeKind } from "@/lib/flow/types"

export const BLOCK_ICONS: Record<NodeKind, LucideIcon> = {
  start: Play,
  end: Square,
  declare: Box,
  assign: Equal,
  input: Keyboard,
  output: MessageSquare,
  if: Split,
  while: Repeat,
  doWhile: Repeat,
  for: Repeat1,
  call: SquareFunction,
  function: SquareFunction,
  return: CornerDownLeft,
  comment: StickyNote,
}

export function BlockIcon({ kind, className }: { kind: NodeKind; className?: string }) {
  const Icon = BLOCK_ICONS[kind]
  return <Icon className={className} aria-hidden="true" />
}
