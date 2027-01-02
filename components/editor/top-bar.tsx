"use client"

import { useEffect, useState } from "react"
import { Ellipsis, FolderOpen, Plus, Keyboard, Moon, PanelLeft, PanelRight, Redo2, Sun, Undo2, Workflow } from "lucide-react"
import { useTheme } from "next-themes"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { Kbd } from "@/components/ui/kbd"
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/components/ui/popover"
import { useEditorStore } from "@/lib/store/editor-store"
import { EditorSettings, useEditorSettings } from "./editor-settings"
import { ProjectFiles } from "./project-files"
import { MyProjects } from "./my-projects"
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

export function TopBar({ compact }: { compact: boolean }) {
  const name = useEditorStore((s) => s.program.name)
  const rename = useEditorStore((s) => s.rename)
  const undo = useEditorStore((s) => s.undo)
  const redo = useEditorStore((s) => s.redo)
  const canUndo = useEditorStore((s) => s.past.length > 0)
  const canRedo = useEditorStore((s) => s.future.length > 0)
  const leftOpen = useEditorStore((s) => s.leftOpen)
  const rightOpen = useEditorStore((s) => s.rightOpen)
  const toggleLeft = useEditorStore((s) => s.toggleLeft)
  const openBlocks = useEditorStore((s) => s.openBlocks)
  const toggleRight = useEditorStore((s) => s.toggleRight)
  const setShortcutsOpen = useEditorStore((s) => s.setShortcutsOpen)
  const ready = useEditorStore((s) => s.hydrated)
  const showProjectFiles = useEditorSettings((s) => s.showProjectFiles)
  const { session } = useRunState()
  const { resolvedTheme, setTheme } = useTheme()
  const [mounted, setMounted] = useState(false)
  const [projectsOpen, setProjectsOpen] = useState(false)
  useEffect(() => setMounted(true), [])
  const dark = mounted && resolvedTheme === "dark"

  return (
    <header className="editor-header relative grid shrink-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-1 gap-y-1.5 border-b bg-background px-2 py-1.5 lg:flex lg:h-14 lg:gap-2 lg:px-3 lg:py-0">
      <div className="flex min-w-0 flex-1 items-center gap-2">
      <div className="hidden shrink-0 items-center gap-2 min-[380px]:flex lg:pr-1">
        <span className="flex size-8 items-center justify-center rounded-lg bg-foreground text-background">
          <Workflow className="size-4" aria-hidden="true" />
        </span>
        <span className="hidden text-sm font-semibold tracking-tight lg:inline">LogicPad</span>
      </div>
      <Separator orientation="vertical" className="mx-1 hidden h-6! self-center lg:block" />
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
        className="h-11 min-w-0 max-w-64 flex-1 truncate rounded-md border border-transparent bg-transparent px-1 text-base font-medium outline-none hover:border-border focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30 lg:h-8 lg:max-w-44 lg:px-2 lg:text-sm xl:max-w-64"
      />
      </div>

      <div className="col-span-2 row-start-2 flex min-w-0 items-center justify-between gap-1.5 lg:absolute lg:left-1/2 lg:-translate-x-1/2">
        <Button className="h-11 shrink-0 px-2.5 lg:hidden" variant="outline" onClick={() => openBlocks()}><Plus /> Blocks</Button>
        <RunToolbar compact={compact} />
      </div>

      <div className="col-start-2 row-start-1 ml-auto flex shrink-0 items-center lg:gap-0.5">
        <IconButton label="Undo" shortcut="⌘Z" onClick={undo} disabled={!canUndo}>
          <Undo2 />
        </IconButton>
        <IconButton label="Redo" shortcut="⌘⇧Z" onClick={redo} disabled={!canRedo}>
          <Redo2 />
        </IconButton>
        <span className="hidden lg:contents"><MyProjects /></span>
        {showProjectFiles && <div className="hidden lg:flex"><ProjectFiles ready={ready} running={!!session} /></div>}
        <Separator orientation="vertical" className="mx-1 hidden h-6! self-center lg:block" />
        <EditorSettings />
        <Popover>
          <PopoverTrigger render={<Button className="lg:hidden" variant="ghost" size="icon" aria-label="More editor actions" />}>
            <Ellipsis />
          </PopoverTrigger>
          <PopoverContent align="end" className="w-56 gap-1">
            <PopoverTitle className="px-2 py-1.5">Project actions</PopoverTitle>
            <Button className="h-11 justify-start" variant="ghost" disabled={!!session} onClick={() => setProjectsOpen(true)}><FolderOpen /> My Projects</Button>
            {showProjectFiles && <ProjectFiles ready={ready} running={!!session} labeled />}
            <Button className="h-11 justify-start" variant="ghost" onClick={() => setTheme(dark ? "light" : "dark")}>
              {dark ? <Sun /> : <Moon />} {dark ? "Light theme" : "Dark theme"}
            </Button>
          </PopoverContent>
        </Popover>
        <MyProjects open={projectsOpen} onOpenChange={setProjectsOpen} hideTrigger />
        <span className="hidden lg:contents"><IconButton label="Keyboard shortcuts" shortcut="?" onClick={() => setShortcutsOpen(true)}>
          <Keyboard />
        </IconButton></span>
        <span className="hidden lg:contents"><IconButton label={dark ? "Switch to light theme" : "Switch to dark theme"} onClick={() => setTheme(dark ? "light" : "dark")}>
          {dark ? <Sun /> : <Moon />}
        </IconButton></span>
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
