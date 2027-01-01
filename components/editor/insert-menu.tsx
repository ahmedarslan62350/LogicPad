"use client"

import { useState } from "react"
import { Plus } from "lucide-react"
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { BLOCK_DEFINITIONS } from "@/lib/flow/blocks"
import type { BlockKind, Location } from "@/lib/flow/types"
import { useEditorStore } from "@/lib/store/editor-store"
import { cn } from "@/lib/utils"
import { BlockIcon } from "./block-icon"

const DRAG_TYPE = "application/x-logicpad-block"

export function InsertButton({ location, x, y }: { location: Location; x: number; y: number }) {
  const [open, setOpen] = useState(false)
  const [dragOver, setDragOver] = useState(false)
  const insert = useEditorStore((s) => s.insert)
  const dragging = useEditorStore((s) => s.draggingKind !== null)
  const setDragging = useEditorStore((s) => s.setDragging)

  function choose(kind: BlockKind) {
    insert(location, kind)
    setOpen(false)
  }

  return (
    <div
      className="flow-overlay-item pointer-events-auto absolute left-0 top-0"
      style={{ transform: `translate(${x}px, ${y}px)` }}
    >
      <Popover open={open} onOpenChange={(next) => {
        if (next && window.matchMedia("(width < 64rem)").matches) {
          useEditorStore.getState().openBlocks(location)
        } else {
          setOpen(next)
        }
      }}>
        <PopoverTrigger
          aria-label="Insert a block here"
          onDragOver={(event) => {
            if (!event.dataTransfer.types.includes(DRAG_TYPE)) return
            event.preventDefault()
            event.dataTransfer.dropEffect = "copy"
            setDragOver(true)
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(event) => {
            const kind = event.dataTransfer.getData(DRAG_TYPE) as BlockKind
            setDragOver(false)
            setDragging(null)
            if (kind) {
              event.preventDefault()
              insert(location, kind)
            }
          }}
          className={cn(
            "nodrag nopan group absolute flex size-8 -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full outline-none",
            "focus-visible:ring-2 focus-visible:ring-ring",
          )}
        >
          <span
            className={cn(
              "flex items-center justify-center rounded-full border border-foreground/30 bg-background text-muted-foreground transition-all",
              "group-hover:size-6 group-hover:border-foreground group-hover:text-foreground",
              open && "size-6 border-foreground bg-foreground text-background",
              dragging ? "size-6 border-dashed border-foreground text-foreground" : "size-5",
              dragOver && "size-8 border-solid bg-foreground text-background",
            )}
          >
            <Plus className="size-3" aria-hidden="true" />
          </span>
        </PopoverTrigger>
        <PopoverContent className="w-72 p-0" side="right" align="start" initialFocus={false} sideOffset={8}>
          <Command>
            <CommandInput placeholder="Search blocks…" aria-label="Search blocks" />
            <CommandList className="max-h-[min(20rem,calc(var(--available-height)-4rem))]">
              <CommandEmpty>No block matches that name.</CommandEmpty>
              <CommandGroup heading="Insert block">
                {BLOCK_DEFINITIONS.map((def) => (
                  <CommandItem
                    key={def.kind}
                    value={`${def.name} ${def.keywords.join(" ")}`}
                    onSelect={() => choose(def.kind)}
                    className="gap-3 py-2"
                  >
                    <BlockIcon kind={def.kind} className="size-4" />
                    <span className="flex flex-col">
                      <span className="text-sm font-medium">{def.name}</span>
                      <span className="text-xs text-muted-foreground">{def.description}</span>
                    </span>
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
    </div>
  )
}

export { DRAG_TYPE }
