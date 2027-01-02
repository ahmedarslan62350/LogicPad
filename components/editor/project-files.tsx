"use client"

import { useRef } from "react"
import { Upload, Download } from "lucide-react"
import { Button } from "@/components/ui/button"
import { BLOCK_DEFINITIONS } from "@/lib/flow/blocks"
import { VAR_TYPES, type Block, type Program } from "@/lib/flow/types"
import { newId } from "@/lib/flow/tree"
import { storeProgram, useEditorStore } from "@/lib/store/editor-store"

function parseProject(text: string): Program {
  const data = JSON.parse(text.replace(/^\uFEFF/, ""))
  const ids = new Set(["__start", "__end"])

  function readList(list: unknown, depth: number): Block[] {
    if (!Array.isArray(list) || depth > 50) throw Error()
    return list.map(item => {
      const template = BLOCK_DEFINITIONS.find(d => d.kind === item?.kind)?.create()
      if (!template || typeof item.id !== "string" || !/^[\w-]+$/.test(item.id) || ids.has(item.id)) throw Error()
      ids.add(item.id)
      // Only keep fields the editor knows how to render.
      const fields = Object.entries(template).map(([key, example]) => {
        const value = item[key]
        if (Array.isArray(example)) return [key, readList(value, depth + 1)]
        if (key === "resultTarget" && value === undefined) return [key, ""]
        if (typeof value !== typeof example) throw Error()
        return [key, value]
      })
      if (item.kind === "declare" && !VAR_TYPES.includes(item.varType)) throw Error()
      return Object.fromEntries(fields) as Block
    })
  }

  if (typeof data?.name !== "string") throw Error()
  return {
    id: typeof data.id === "string" ? data.id : newId(),
    name: data.name.trim() || "Untitled flowchart",
    updatedAt: Date.now(),
    blocks: readList(data.blocks, 0),
  }
}

function hasDraft() {
  if (!document.querySelector('[data-unsaved-block="true"]')) return false
  window.alert("Save or revert your block edits first.")
  return true
}

export function ProjectFiles({ ready, running, labeled = false }: { ready: boolean; running: boolean; labeled?: boolean }) {
  const picker = useRef<HTMLInputElement>(null)

  async function upload(file: File) {
    if (file.size > 5 * 1024 * 1024) return window.alert("Choose a project under 5 MB.")
    let project: Program
    try {
      project = parseProject(await file.text())
    } catch {
      return window.alert("Couldn't open this file. Choose a LogicPad project JSON file.")
    }
    if (!window.confirm('Open "' + project.name + '" as a new project? Your current project will stay in My Projects.')) return
    try { useEditorStore.getState().createProject() } catch { return window.alert("Browser storage is full or unavailable. Download your current project first.") }
    project.id = useEditorStore.getState().program.id
    useEditorStore.setState({
      program: project, selectedId: null, activeId: null, runErrorId: null, pendingDeleteId: null,
      past: [], future: [], saveStatus: "saving",
    })
    try { storeProgram(project); useEditorStore.getState().setSaveStatus("saved") }
    catch { useEditorStore.getState().setSaveStatus("error") }
  }

  function download() {
    if (hasDraft()) return
    const { program } = useEditorStore.getState()
    const blob = new Blob([JSON.stringify(program, null, 2)], { type: "application/json" })
    const link = document.createElement("a")
    link.href = URL.createObjectURL(blob)
    link.download = (program.name.trim().replace(/[\\/:*?"<>|]/g, "-").slice(0, 100) || "LogicPad") + ".json"
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(link.href), 60000)
  }

  return (
    <>
      <input hidden ref={picker} type="file" accept=".json,application/json" onChange={event => {
        const file = event.target.files?.[0]
        event.target.value = ""
        if (file) void upload(file)
      }} />
      <Button className={labeled ? "h-11 justify-start" : undefined} variant="ghost" size={labeled ? "default" : "icon"} aria-label="Upload" title="Open a project" disabled={!ready || running}
        onClick={() => { if (!hasDraft()) picker.current?.click() }}>
        <Upload /> {labeled && "Upload project"}
      </Button>
      <Button className={labeled ? "h-11 justify-start" : undefined} variant="ghost" size={labeled ? "default" : "icon"} aria-label="Download" title="Download project" disabled={!ready} onClick={download}>
        <Download /> {labeled && "Download project"}
      </Button>
    </>
  )
}
