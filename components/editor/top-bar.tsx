"use client"

import { useEffect, useState } from "react"
import { Plus, Keyboard, Moon, PanelLeft, PanelRight, Redo2, Sun, Undo2, Workflow } from "lucide-react"
import { useTheme } from "next-themes"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { Kbd } from "@/components/ui/kbd"
import { useEditorStore } from "@/lib/store/editor-store"
import { EditorSettings, useEditorSettings } from "./editor-settings"
import { ProjectFiles } from "./project-files"
import { RunToolbar, useRunState } from "./run-controls"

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
  const ready = useEditorStore((s) => s.hydrated)
  const showProjectFiles = useEditorSettings((s) => s.showProjectFiles)
  const { session } = useRunState()
  const { resolvedTheme, setTheme } = useTheme()
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  const dark = mounted && resolvedTheme === "dark"

  return (
    <header className="editor-header relative flex min-h-14 shrink-0 flex-wrap items-center gap-2 border-b bg-background px-3 py-1.5 lg:h-14 lg:flex-nowrap lg:py-0">
      <div className="flex min-w-32 flex-1 items-center gap-2">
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
      </div>

      <div className="order-3 flex w-full justify-center lg:absolute lg:left-1/2 lg:order-none lg:w-auto lg:-translate-x-1/2">
        <RunToolbar />
      </div>

      <div className="order-2 ml-auto flex shrink-0 items-center gap-0.5 lg:order-none">
        <IconButton label="Undo" shortcut="⌘Z" onClick={undo} disabled={!canUndo}>
          <Undo2 />
        </IconButton>
        <IconButton label="Redo" shortcut="⌘⇧Z" onClick={redo} disabled={!canRedo}>
          <Redo2 />
        </IconButton>
        {showProjectFiles && <ProjectFiles ready={ready} running={!!session} />}
        <Separator orientation="vertical" className="mx-1 h-6! self-center" />
        <EditorSettings />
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
