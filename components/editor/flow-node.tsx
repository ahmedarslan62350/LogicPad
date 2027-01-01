"use client"

import { memo } from "react"
import type { Node, NodeProps } from "@xyflow/react"
import { TriangleAlert } from "lucide-react"
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuShortcut,
  ContextMenuTrigger,
} from "@/components/ui/context-menu"
import { NODE_TAGS, summarize } from "@/lib/flow/blocks"
import { NODE_H, NODE_W } from "@/lib/flow/layout"
import type { Block, NodeKind } from "@/lib/flow/types"
import { useEditorStore } from "@/lib/store/editor-store"
import { cn } from "@/lib/utils"
import { BlockIcon } from "./block-icon"
import { NodeShape, contentInset } from "./node-shape"

export type FlowNodeData = {
  kind: NodeKind
  block?: Block
  error?: string
}

export type FlowNodeType = Node<FlowNodeData, "flow">

function FlowNodeComponent({ id, data }: NodeProps<FlowNodeType>) {
  const { kind, block, error } = data
  const selected = useEditorStore((s) => s.selectedId === id)
  const active = useEditorStore((s) => s.activeId === id)
  const runError = useEditorStore((s) => s.runErrorId === id)
  const select = useEditorStore((s) => s.select)
  const requestEdit = useEditorStore((s) => s.requestEdit)
  const requestDelete = useEditorStore((s) => s.requestDelete)
  const duplicate = useEditorStore((s) => s.duplicate)
  const copy = useEditorStore((s) => s.copy)

  const isTerminal = kind === "start" || kind === "end"
  const label = isTerminal ? (kind === "start" ? "Start" : "End") : summarize(block!)
  const inset = contentInset(kind)
  const state = error || runError ? "error" : "idle"

  const body = (
    <div
      role={isTerminal ? "img" : "button"}
      tabIndex={isTerminal ? -1 : 0}
      aria-label={
        isTerminal
          ? `${label} of program`
          : `${NODE_TAGS[kind]} block: ${label}${error ? `. Problem: ${error}` : ""}`
      }
      aria-pressed={isTerminal ? undefined : selected}
      title={error}
      onClick={(event) => {
        if (isTerminal) return
        event.stopPropagation()
        select(id)
        if (window.matchMedia("(max-width: 1023px)").matches) useEditorStore.getState().toggleRight(true)
      }}
      onDoubleClick={() => !isTerminal && requestEdit(id)}
      onKeyDown={(event) => {
        if (isTerminal) return
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault()
          requestEdit(id)
        }
      }}
      onFocus={() => !isTerminal && select(id)}
      className={cn(
        "nodrag nopan relative flex cursor-pointer items-center gap-3 rounded-lg text-foreground outline-none",
        "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring",
        selected && "outline-2 outline-offset-4 outline-foreground",
        active && !runError && "ring-4 ring-emerald-500 ring-offset-2 ring-offset-background",
        runError && "ring-4 ring-red-500 ring-offset-2 ring-offset-background",
        isTerminal && "cursor-default justify-center",
      )}
      style={{ width: NODE_W, height: NODE_H, paddingLeft: inset, paddingRight: inset }}
    >
      <NodeShape kind={kind} state={state} />
      {isTerminal ? (
        <span className="relative flex items-center gap-2 text-sm font-medium">
          <BlockIcon kind={kind} className="size-3.5" />
          {label}
        </span>
      ) : (
        <>
          <span className="relative flex size-4 shrink-0 items-center justify-center">
            {error || runError ? (
              <TriangleAlert className="size-4 text-red-600 dark:text-red-400" aria-hidden="true" />
            ) : (
              <BlockIcon kind={kind} className={cn("size-4", kind === "comment" && "text-muted-foreground")} />
            )}
          </span>
          <span className="relative flex min-w-0 flex-col">
            <span
              className={cn(
                "text-[11px] font-semibold uppercase leading-4 tracking-wider",
                error || runError ? "text-red-600 dark:text-red-400" : "text-muted-foreground",
              )}
            >
              {error || runError ? "Needs a fix" : NODE_TAGS[kind]}
            </span>
            <span
              className={cn(
                "truncate text-[13px] leading-5",
                kind === "comment" ? "font-sans italic text-muted-foreground" : "font-mono",
              )}
            >
              {label}
            </span>
          </span>
        </>
      )}
    </div>
  )

  if (isTerminal) return body

  return (
    <ContextMenu>
      <ContextMenuTrigger render={<div />} onContextMenu={() => select(id)}>
        {body}
      </ContextMenuTrigger>
      <ContextMenuContent className="w-52">
        <ContextMenuItem onClick={() => requestEdit(id)}>
          Edit
          <ContextMenuShortcut>Enter</ContextMenuShortcut>
        </ContextMenuItem>
        <ContextMenuItem
          onClick={() => {
            select(id)
        if (window.matchMedia("(max-width: 1023px)").matches) useEditorStore.getState().toggleRight(true)
            copy()
          }}
        >
          Copy
          <ContextMenuShortcut>⌘C</ContextMenuShortcut>
        </ContextMenuItem>
        <ContextMenuItem onClick={() => duplicate(id)}>
          Duplicate
        </ContextMenuItem>
        <ContextMenuSeparator />
        <ContextMenuItem onClick={() => requestDelete(id)}>
          Delete
          <ContextMenuShortcut>Del</ContextMenuShortcut>
        </ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  )
}

export const FlowNode = memo(FlowNodeComponent)
