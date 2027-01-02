"use client"

import { useEffect, useRef, useState } from "react"
import { loadStoredProgram, storeProgram, useEditorStore } from "@/lib/store/editor-store"
import { cn } from "@/lib/utils"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import { BlockPalette } from "./block-palette"
import { DeleteDialog, ShortcutsDialog } from "./editor-dialogs"
import { loadEditorSettings } from "./editor-settings"
import { FlowCanvas } from "./flow-canvas"
import { ProgramPanels } from "./program-panels"
import { PropertiesPanel } from "./properties-panel"
import { RunConsole, RunProvider } from "./run-controls"
import { TopBar } from "./top-bar"

function isTyping(target: EventTarget | null) {
  const el = target as HTMLElement | null
  return Boolean(el && (el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName)))
}

function useKeyboardShortcuts() {
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const s = useEditorStore.getState()
      if (s.pendingDeleteId || s.shortcutsOpen) return
      const mod = event.metaKey || event.ctrlKey
      const key = event.key.toLowerCase()

      if (mod && key === "z" && !isTyping(event.target)) {
        event.preventDefault()
        if (event.shiftKey) s.redo()
        else s.undo()
        return
      }
      if (mod && key === "y" && !isTyping(event.target)) {
        event.preventDefault()
        s.redo()
        return
      }
      if (isTyping(event.target)) return
      if (document.querySelector("[role=dialog], [role=menu], [role=listbox]")) return

      if (mod && key === "c" && s.selectedId && !window.getSelection()?.toString()) {
        s.copy()
      } else if (mod && key === "v" && s.clipboard) {
        event.preventDefault()
        s.paste()
      } else if (mod && key === "d" && s.selectedId) {
        event.preventDefault()
        s.duplicate(s.selectedId)
      } else if ((key === "delete" || key === "backspace") && s.selectedId) {
        event.preventDefault()
        s.requestDelete(s.selectedId)
      } else if (key === "arrowdown" || key === "arrowup") {
        if ((event.target as HTMLElement).closest?.(".react-flow") || event.target === document.body) {
          event.preventDefault()
          s.selectRelative(key === "arrowdown" ? 1 : -1)
          requestAnimationFrame(() => {
            const id = useEditorStore.getState().selectedId
            if (!id) return
            document
              .querySelector<HTMLElement>(`.react-flow__node[data-id="${id}"] [role=button]`)
              ?.focus({ preventScroll: true })
          })
        }
      } else if (key === "escape") {
        s.select(null)
      } else if (event.key === "?") {
        s.setShortcutsOpen(true)
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [])
}

function useLocalPersistence() {
  const hydrated = useEditorStore((s) => s.hydrated)
  const program = useEditorStore((s) => s.program)
  const setSaveStatus = useEditorStore((s) => s.setSaveStatus)
  const first = useRef(true)

  useEffect(() => {
    loadEditorSettings()
    const s = useEditorStore.getState()
    s.hydrate(loadStoredProgram())

  }, [])

  useEffect(() => {
    if (!hydrated) return
    if (first.current) {
      first.current = false
      return
    }
    setSaveStatus("saving")
    const timer = window.setTimeout(() => {
      if (useEditorStore.getState().program.id !== program.id) return
      try {
        storeProgram(program)
        setSaveStatus("saved")
      } catch {
        setSaveStatus("error")
      }
    }, 500)
    return () => window.clearTimeout(timer)
  }, [program, hydrated, setSaveStatus])

  return hydrated
}

function ResizeHandle() {
  const width = useEditorStore((s) => s.rightWidth)
  const setWidth = useEditorStore((s) => s.setRightWidth)
  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label="Resize properties panel"
      aria-valuenow={width}
      aria-valuemin={280}
      aria-valuemax={520}
      tabIndex={0}
      className="absolute inset-y-0 -left-1 z-10 w-2 cursor-col-resize outline-none after:absolute after:inset-y-0 after:left-1 after:w-px hover:after:bg-foreground focus-visible:after:bg-foreground"
      onPointerDown={(event) => {
        event.preventDefault()
        const startX = event.clientX
        const startWidth = width
        const move = (e: PointerEvent) => setWidth(startWidth + startX - e.clientX)
        const up = () => {
          window.removeEventListener("pointermove", move)
          window.removeEventListener("pointerup", up)
        }
        window.addEventListener("pointermove", move)
        window.addEventListener("pointerup", up)
      }}
      onKeyDown={(event) => {
        if (event.key === "ArrowLeft") setWidth(width + 16)
        if (event.key === "ArrowRight") setWidth(width - 16)
      }}
    />
  )
}

export function Editor() {
  const [compact, setCompact] = useState(false)
  useEffect(() => {
    const media = window.matchMedia("(width < 64rem)")
    const sync = () => {
      setCompact(media.matches)
      useEditorStore.setState({ leftOpen: !media.matches, rightOpen: !media.matches, insertLocation: null })
    }
    sync()
    media.addEventListener("change", sync)
    return () => media.removeEventListener("change", sync)
  }, [])
  useKeyboardShortcuts()
  const hydrated = useLocalPersistence()
  const leftOpen = useEditorStore((s) => s.leftOpen)
  const rightOpen = useEditorStore((s) => s.rightOpen)
  const rightWidth = useEditorStore((s) => s.rightWidth)

  return (
    <RunProvider>
    <div className="editor-shell flex h-dvh flex-col overflow-hidden bg-background">
      <TopBar compact={compact} />
      <div className="flex min-h-0 flex-1">
        {!compact && <aside
          aria-label="Blocks"
          className={cn("w-60 shrink-0 border-r bg-background", !leftOpen && "hidden")}
        >
          <BlockPalette />
        </aside>}
        <main className="flex min-w-0 flex-1 flex-col" aria-label="Flowchart editor">
          <div className="relative min-h-0 flex-1">
            {hydrated ? (
              <FlowCanvas compact={compact} />
            ) : (
              <div className="flex h-full items-center justify-center bg-canvas text-sm text-muted-foreground">Loading your flowchart…</div>
            )}
          </div>
          <ProgramPanels compact={compact} />
        </main>
        {!compact && <aside
          aria-label="Properties"
          className={cn("relative shrink-0 border-l bg-background", !rightOpen && "hidden")}
          style={{ width: rightWidth }}
        >
          <ResizeHandle />
          <PropertiesPanel />
        </aside>}
      </div>
      {compact && (
        <Dialog open={leftOpen || rightOpen} onOpenChange={open => {
          if (!open) useEditorStore.setState({ leftOpen: false, rightOpen: false, insertLocation: null })
        }}>
          <DialogContent initialFocus={false} className="phone-sheet" data-view={rightOpen ? "properties" : "blocks"}>
            <DialogTitle className="border-b px-4 py-4 pr-16">{rightOpen ? "Edit block" : "Add a block"}</DialogTitle>
            <div className="min-h-0">
              {rightOpen ? <PropertiesPanel /> : <BlockPalette compact />}
            </div>
          </DialogContent>
        </Dialog>
      )}
      <DeleteDialog />
      <ShortcutsDialog />
      <RunConsole />
    </div>
    </RunProvider>
  )
}
