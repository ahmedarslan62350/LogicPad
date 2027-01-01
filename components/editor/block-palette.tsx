"use client"

import { useState } from "react"
import { Search } from "lucide-react"
import { Input } from "@/components/ui/input"
import { BLOCK_DEFINITIONS } from "@/lib/flow/blocks"
import { useEditorStore } from "@/lib/store/editor-store"
import { BlockIcon } from "./block-icon"
import { DRAG_TYPE } from "./insert-menu"

export function BlockPalette({ compact = false }: { compact?: boolean }) {
  const [query, setQuery] = useState("")
  const insertAfterSelection = useEditorStore((s) => s.insertAfterSelection)
  const insert = useEditorStore((s) => s.insert)
  const location = useEditorStore((s) => s.insertLocation)
  const setDragging = useEditorStore((s) => s.setDragging)

  const q = query.trim().toLowerCase()
  const visible = q
    ? BLOCK_DEFINITIONS.filter((d) => [d.name, d.description, ...d.keywords].some((t) => t.toLowerCase().includes(q)))
    : BLOCK_DEFINITIONS

  return (
    <div className="flex h-full flex-col">
      <div className="flex flex-col gap-3 border-b p-3">
        {!compact && <h2 className="text-sm font-semibold">Blocks</h2>}
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search blocks"
            aria-label="Search blocks"
            className="pl-8"
          />
        </div>
      </div>
      <ul className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto overscroll-contain p-2" aria-label="Available blocks">
        {visible.map((def) => (
          <li key={def.kind}>
            <button
              type="button"
              draggable={!compact}
              onDragStart={(event) => {
                event.dataTransfer.setData(DRAG_TYPE, def.kind)
                event.dataTransfer.effectAllowed = "copy"
                setDragging(def.kind)
              }}
              onDragEnd={() => setDragging(null)}
              onClick={() => {
                if (compact && location) insert(location, def.kind)
                else insertAfterSelection(def.kind)
                if (compact) useEditorStore.setState({ leftOpen: false, insertLocation: null })
              }}
              className="flex min-h-12 w-full items-start gap-3 rounded-lg border border-transparent px-2.5 py-2 text-left outline-none transition-colors hover:border-border hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring lg:cursor-grab lg:active:cursor-grabbing"
            >
              <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-md border bg-background">
                <BlockIcon kind={def.kind} className="size-4" />
              </span>
              <span className="flex min-w-0 flex-col">
                <span className="text-sm font-medium">{def.name}</span>
                <span className="text-xs leading-relaxed text-muted-foreground">{def.description}</span>
              </span>
            </button>
          </li>
        ))}
        {visible.length === 0 && <li className="px-2 py-6 text-center text-sm text-muted-foreground">No blocks match “{query}”.</li>}
      </ul>
      {!compact && <p className="border-t p-3 text-xs leading-relaxed text-muted-foreground">
        Drag a block onto a <span className="font-medium text-foreground">+</span> in the chart, or click to add it after the selected block.
      </p>}
    </div>
  )
}
