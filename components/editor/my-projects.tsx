"use client"

import { useState } from "react"
import { FolderOpen, Plus, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { useEditorStore } from "@/lib/store/editor-store"
import { useRunState } from "./run-controls"

export function MyProjects({ compact = false, open: controlledOpen, onOpenChange, hideTrigger = false }: { compact?: boolean; open?: boolean; onOpenChange?: (open: boolean) => void; hideTrigger?: boolean }) {
  const [internalOpen, setInternalOpen] = useState(false)
  const open = controlledOpen ?? internalOpen
  const setOpen = onOpenChange ?? setInternalOpen
  const projects = useEditorStore(s => s.projects)
  const currentId = useEditorStore(s => s.program.id)
  const createProject = useEditorStore(s => s.createProject)
  const openProject = useEditorStore(s => s.openProject)
  const deleteProject = useEditorStore(s => s.deleteProject)
  const { session } = useRunState()

  function withSavedEdits(action: () => void) {
    if (document.querySelector('[data-unsaved-block="true"]')) {
      window.alert("Save or revert your block edits first.")
      return
    }
    try {
      action()
      setOpen(false)
    } catch {
      window.alert("Browser storage is full or unavailable. Download your project before switching.")
    }
  }

  return <Dialog open={open} onOpenChange={setOpen}>
    {!hideTrigger && <DialogTrigger render={<Button variant="ghost" size={compact ? "default" : "icon"} className={compact ? "h-11 justify-start" : undefined} aria-label="My Projects" title="My Projects" disabled={!!session} />}>
      <FolderOpen /> {compact && "My Projects"}
    </DialogTrigger>}
    <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-lg">
      <DialogHeader>
        <DialogTitle>My Projects</DialogTitle>
        <DialogDescription>Your flowcharts are saved in this browser. Download a project to keep a backup or move it to another device.</DialogDescription>
      </DialogHeader>
      <Button onClick={() => withSavedEdits(createProject)}><Plus /> New flowchart</Button>
      <ul className="space-y-2">
        {projects.map(project => <li key={project.id} className="flex min-w-0 items-center gap-2 rounded-md border p-2">
          <Button variant={project.id === currentId ? "secondary" : "ghost"} className="min-w-0 flex-1 justify-start text-left" disabled={project.id === currentId}
            onClick={() => withSavedEdits(() => openProject(project.id))}>
            <span className="truncate">{project.name || "Untitled flowchart"}</span>
            {project.id === currentId && <span className="ml-auto shrink-0 text-xs">Current</span>}
          </Button>
          <Button variant="ghost" size="icon" aria-label={`Delete ${project.name || "Untitled flowchart"}`} onClick={() => {
            if (!window.confirm(`Delete "${project.name || "Untitled flowchart"}" from this browser? This cannot be undone.`)) return
            withSavedEdits(() => deleteProject(project.id))
          }}><Trash2 /></Button>
        </li>)}
      </ul>
    </DialogContent>
  </Dialog>
}
