"use client"

import { useState } from "react"
import { Search } from "lucide-react"
import { Input } from "@/components/ui/input"
import { BLOCK_DEFINITIONS } from "@/lib/flow/blocks"
import { useEditorStore } from "@/lib/store/editor-store"
import { BlockIcon } from "./block-icon"
import { DRAG_TYPE } from "./insert-menu"

export function BlockPalette() {
  const [query, setQuery] = useState("")
  const insertAfterSelection = useEditorStore((s) => s.insertAfterSelection)
  const setDragging = useEditorStore((s) => s.setDragging)

  const q = query.trim().toLowerCase()
  const visible = q
    ? BLOCK_DEFINITIONS.filter((d) => [d.name, d.description, ...d.keywords].some((t) => t.toLowerCase().includes(q)))
    : BLOCK_DEFINITIONS

  return (
    <div className="flex h-full flex-col">
      <div className="flex flex-col gap-3 border-b p-3">
        <h2 className="text-sm font-semibold">Blocks</h2>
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
      <ul className="flex flex-1 flex-col gap-1 overflow-y-auto p-2" aria-label="Available blocks">
        {visible.map((def) => (
          <li key={def.kind}>
            <button
              type="button"
              draggable
              onDragStart={(event) => {
                event.dataTransfer.setData(DRAG_TYPE, def.kind)
                event.dataTransfer.effectAllowed = "copy"
                setDragging(def.kind)
              }}
              onDragEnd={() => setDragging(null)}
              onClick={() => {
                insertAfterSelection(def.kind)
                if (window.matchMedia("(max-width: 1023px)").matches) useEditorStore.getState().toggleLeft(false)
              }}
              className="flex w-full cursor-grab items-start gap-3 rounded-lg border border-transparent px-2.5 py-2 text-left outline-none transition-colors hover:border-border hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring active:cursor-grabbing"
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
      <p className="border-t p-3 text-xs leading-relaxed text-muted-foreground">
        <span className="lg:hidden">Tap to add after the selected block. Tap + on the chart to choose a spot.</span>
        <span className="hidden lg:inline">Drag a block onto a <span className="font-medium text-foreground">+</span> in the chart, or click to add it after the
        selected block.</span>
      </p>
    </div>
  )
}
