"use client"

import { Plus, Check, CircleAlert, Keyboard, Loader, Moon, PanelLeft, PanelRight, Redo2, Sun, Undo2, Workflow } from "lucide-react"
import { useTheme } from "next-themes"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { Kbd } from "@/components/ui/kbd"
import { useEditorStore } from "@/lib/store/editor-store"

function IconButton({
  label,
  shortcut,
  onClick,
  disabled,
  pressed,
  children,
}: {
  label: string
  shortcut?: string
  onClick: () => void
  disabled?: boolean
  pressed?: boolean
  children: React.ReactNode
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            aria-label={label}
            aria-pressed={pressed}
            onClick={onClick}
            disabled={disabled}
          />
        }
      >
        {children}
      </TooltipTrigger>
      <TooltipContent>
        {label}
        {shortcut && <Kbd className="ml-1">{shortcut}</Kbd>}
      </TooltipContent>
    </Tooltip>
  )
}

function SaveIndicator() {
  const status = useEditorStore((s) => s.saveStatus)
  const map = {
    saved: { icon: Check, text: "Saved" },
    saving: { icon: Loader, text: "Saving…" },
    error: { icon: CircleAlert, text: "Not saved" },
  }
  const { icon: Icon, text } = map[status]
  return (
    <span className="hidden items-center gap-1.5 text-xs text-muted-foreground sm:flex" role="status" aria-live="polite">
      <Icon className={status === "saving" ? "size-3.5 animate-spin" : "size-3.5"} aria-hidden="true" />
      {text}
    </span>
  )
}

export function TopBar() {
  const name = useEditorStore((s) => s.program.name)
  const rename = useEditorStore((s) => s.rename)
  const undo = useEditorStore((s) => s.undo)
  const redo = useEditorStore((s) => s.redo)
  const canUndo = useEditorStore((s) => s.past.length > 0)
  const canRedo = useEditorStore((s) => s.future.length > 0)
  const leftOpen = useEditorStore((s) => s.leftOpen)
  const rightOpen = useEditorStore((s) => s.rightOpen)
  const toggleLeft = useEditorStore((s) => s.toggleLeft)
  const toggleRight = useEditorStore((s) => s.toggleRight)
  const setShortcutsOpen = useEditorStore((s) => s.setShortcutsOpen)
  const { resolvedTheme, setTheme } = useTheme()
  const dark = resolvedTheme === "dark"

  return (
    <header className="editor-header flex h-14 shrink-0 items-center gap-2 border-b bg-background px-3">
      <Button className="lg:hidden" variant="outline" onClick={() => toggleLeft(true)}><Plus /> Blocks</Button>
      <div className="hidden lg:flex items-center gap-2 pr-1">
        <span className="flex size-8 items-center justify-center rounded-lg bg-foreground text-background">
          <Workflow className="size-4" aria-hidden="true" />
        </span>
        <span className="hidden text-sm font-semibold tracking-tight md:inline">LogicPad</span>
      </div>
      <Separator orientation="vertical" className="mx-1 h-6! self-center" />
      <span className="hidden lg:contents"><IconButton label={leftOpen ? "Hide blocks panel" : "Show blocks panel"} onClick={() => toggleLeft()} pressed={leftOpen}>
        <PanelLeft />
      </IconButton></span>
      <label htmlFor="project-name" className="sr-only">
        Project name
      </label>
      <input
        id="project-name"
        value={name}
        onChange={(e) => rename(e.target.value)}
        onBlur={(e) => !e.target.value.trim() && rename("Untitled flowchart")}
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        className="h-8 min-w-0 max-w-64 flex-1 truncate rounded-md border border-transparent bg-transparent px-2 text-sm font-medium outline-none hover:border-border focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
      />
      <SaveIndicator />

      <div className="ml-auto flex items-center gap-0.5">
        <IconButton label="Undo" shortcut="⌘Z" onClick={undo} disabled={!canUndo}>
          <Undo2 />
        </IconButton>
        <IconButton label="Redo" shortcut="⌘⇧Z" onClick={redo} disabled={!canRedo}>
          <Redo2 />
        </IconButton>
        <Separator orientation="vertical" className="mx-1 h-6! self-center" />
        <span className="hidden lg:contents"><IconButton label="Keyboard shortcuts" shortcut="?" onClick={() => setShortcutsOpen(true)}>
          <Keyboard />
        </IconButton></span>
        <IconButton label={dark ? "Switch to light theme" : "Switch to dark theme"} onClick={() => setTheme(dark ? "light" : "dark")}>
          {dark ? <Sun /> : <Moon />}
        </IconButton>
        <span className="hidden lg:contents"><IconButton
          label={rightOpen ? "Hide properties panel" : "Show properties panel"}
          onClick={() => toggleRight()}
          pressed={rightOpen}
        >
          <PanelRight />
        </IconButton></span>
      </div>
    </header>
  )
}
