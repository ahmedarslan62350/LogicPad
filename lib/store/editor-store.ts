"use client"

import { create } from "zustand"
import { BLOCK_DEFINITIONS } from "@/lib/flow/blocks"
import {
  cloneWithNewIds,
  findBlock,
  flattenBlocks,
  hasChildren,
  insertBlocks,
  locationAfter,
  newId,
  removeBlock,
  updateBlock,
} from "@/lib/flow/tree"
import type { Block, BlockKind, Location, Program } from "@/lib/flow/types"

const HISTORY_LIMIT = 100
export const STORAGE_KEY = "logicpad:project:v1"
const LIBRARY_KEY = "logicpad:projects:v1"
export type ProjectSummary = Pick<Program, "id" | "name" | "updatedAt">
type Library = { activeId: string; projects: Program[] }

export type SaveStatus = "saved" | "saving" | "error"

function emptyProgram(): Program {
  return {
    id: newId(),
    name: "Untitled flowchart",
    updatedAt: Date.now(),
    blocks: [],
  }
}

interface EditorState {
  program: Program
  projects: ProjectSummary[]
  hydrated: boolean
  activeId: string | null
  runErrorId: string | null
  selectedId: string | null
  past: Block[][]
  future: Block[][]
  clipboard: Block | null
  saveStatus: SaveStatus
  pendingDeleteId: string | null
  draggingKind: BlockKind | null
  focusRequest: number
  leftOpen: boolean
  insertLocation: Location | null
  rightOpen: boolean
  rightWidth: number
  shortcutsOpen: boolean

  hydrate: (program: Program | null) => void
  createProject: () => void
  openProject: (id: string) => void
  deleteProject: (id: string) => void
  setSaveStatus: (status: SaveStatus) => void
  rename: (name: string) => void
  select: (id: string | null) => void
  selectRelative: (delta: 1 | -1) => void
  requestEdit: (id: string) => void
  insert: (location: Location, kind: BlockKind) => void
  insertAfterSelection: (kind: BlockKind) => void
  update: (id: string, patch: Partial<Block>) => void
  requestDelete: (id: string) => void
  confirmDelete: (keepChildren: boolean) => void
  cancelDelete: () => void
  undo: () => void
  redo: () => void
  copy: () => void
  paste: () => void
  duplicate: (id: string) => void
  setDragging: (kind: BlockKind | null) => void
  toggleLeft: (open?: boolean) => void
  openBlocks: (location?: Location) => void
  toggleRight: (open?: boolean) => void
  setRightWidth: (width: number) => void
  setShortcutsOpen: (open: boolean) => void
}

export const useEditorStore = create<EditorState>((set, get) => {
  function commit(blocks: Block[], extra: Partial<EditorState> = {}) {
    const { program, past } = get()
    if (blocks === program.blocks) {
      if (Object.keys(extra).length) set(extra)
      return
    }
    set({
      program: { ...program, blocks, updatedAt: Date.now() },
      past: [...past, program.blocks].slice(-HISTORY_LIMIT),
      future: [],
      ...extra,
    })
  }

  function createBlock(kind: BlockKind) {
    return BLOCK_DEFINITIONS.find((d) => d.kind === kind)!.create()
  }

  return {
    program: emptyProgram(),
    projects: [],
    hydrated: false,
    activeId: null,
    runErrorId: null,
    selectedId: null,
    past: [],
    future: [],
    clipboard: null,
    saveStatus: "saved",
    pendingDeleteId: null,
    draggingKind: null,
    focusRequest: 0,
    leftOpen: true,
    rightOpen: true,
    insertLocation: null,
    rightWidth: 320,
    shortcutsOpen: false,

    hydrate: (program) =>
      set((state) => ({
        program: program ?? state.program,
        projects: (readLibrary().projects.length ? readLibrary().projects : [program ?? state.program]).map(projectSummary),
        hydrated: true,
        past: [],
        future: [],
      })),

    createProject: () => {
      storeProgram(get().program)
      const project = emptyProgram()
      const library = readLibrary()
      library.projects.push(project)
      library.activeId = project.id
      writeLibrary(library)
      set({ program: project, projects: library.projects.map(projectSummary), selectedId: null, activeId: null, runErrorId: null, past: [], future: [], pendingDeleteId: null })
    },
    openProject: (id) => {
      if (id === get().program.id) return
      storeProgram(get().program)
      const library = readLibrary()
      const project = library.projects.find(p => p.id === id)
      if (!project) return
      library.activeId = id
      writeLibrary(library)
      set({ program: project, projects: library.projects.map(projectSummary), selectedId: null, activeId: null, runErrorId: null, past: [], future: [], pendingDeleteId: null })
    },
    deleteProject: (id) => {
      storeProgram(get().program)
      const library = readLibrary()
      if (!library.projects.some(p => p.id === id)) return
      library.projects = library.projects.filter(p => p.id !== id)
      if (!library.projects.length) library.projects.push(emptyProgram())
      if (library.activeId === id) library.activeId = library.projects[0].id
      writeLibrary(library)
      if (get().program.id !== id) {
        set({ projects: library.projects.map(projectSummary) })
        return
      }
      const program = library.projects.find(p => p.id === library.activeId)!
      set({ program, projects: library.projects.map(projectSummary), selectedId: null, activeId: null, runErrorId: null, past: [], future: [], pendingDeleteId: null })
    },

    setSaveStatus: (saveStatus) => set({ saveStatus }),

    rename: (name) => {
      const { program } = get()
      set({ program: { ...program, name, updatedAt: Date.now() } })
    },

    select: (selectedId) => set({ selectedId }),

    selectRelative: (delta) => {
      const flat = flattenBlocks(get().program.blocks)
      if (flat.length === 0) return
      const index = flat.findIndex((b) => b.id === get().selectedId)
      const nextIndex = index === -1 ? (delta === 1 ? 0 : flat.length - 1) : Math.max(0, Math.min(flat.length - 1, index + delta))
      set({ selectedId: flat[nextIndex].id })
    },

    requestEdit: (id) => set((state) => ({ selectedId: id, rightOpen: true, focusRequest: state.focusRequest + 1 })),

    insert: (location, kind) => {
      const block = createBlock(kind)
      const blocks = get().program.blocks
      const target = kind === "function" && location.parentId !== null
        ? { parentId: null, branch: "blocks" as const, index: blocks.length }
        : location
      commit(insertBlocks(blocks, target, [block]), { selectedId: block.id, rightOpen: true })
    },

    insertAfterSelection: (kind) => {
      const { program, selectedId } = get()
      const location = (selectedId && locationAfter(program.blocks, selectedId)) || {
        parentId: null,
        branch: "blocks" as const,
        index: program.blocks.length,
      }
      get().insert(location, kind)
    },

    update: (id, patch) => commit(updateBlock(get().program.blocks, id, patch)),

    requestDelete: (id) => {
      const found = findBlock(get().program.blocks, id)
      if (!found) return
      if (hasChildren(found.block)) {
        set({ pendingDeleteId: id })
        return
      }
      get().select(id)
      set({ pendingDeleteId: id })
      get().confirmDelete(false)
    },

    confirmDelete: (keepChildren) => {
      const { pendingDeleteId, program } = get()
      if (!pendingDeleteId) return
      const flat = flattenBlocks(program.blocks)
      const index = flat.findIndex((b) => b.id === pendingDeleteId)
      const blocks = removeBlock(program.blocks, pendingDeleteId, keepChildren)
      const remaining = flattenBlocks(blocks)
      const neighbour = remaining[Math.min(Math.max(index - 1, 0), remaining.length - 1)]
      commit(blocks, { pendingDeleteId: null, selectedId: neighbour?.id ?? null })
    },

    cancelDelete: () => set({ pendingDeleteId: null }),

    undo: () => {
      const { past, future, program } = get()
      const previous = past[past.length - 1]
      if (!previous) return
      set({
        program: { ...program, blocks: previous, updatedAt: Date.now() },
        past: past.slice(0, -1),
        future: [program.blocks, ...future],
        selectedId: findBlock(previous, get().selectedId ?? "") ? get().selectedId : null,
      })
    },

    redo: () => {
      const { past, future, program } = get()
      const next = future[0]
      if (!next) return
      set({
        program: { ...program, blocks: next, updatedAt: Date.now() },
        past: [...past, program.blocks],
        future: future.slice(1),
        selectedId: findBlock(next, get().selectedId ?? "") ? get().selectedId : null,
      })
    },

    copy: () => {
      const { selectedId, program } = get()
      const found = selectedId ? findBlock(program.blocks, selectedId) : null
      if (found) set({ clipboard: found.block })
    },

    paste: () => {
      const { clipboard, program, selectedId } = get()
      if (!clipboard) return
      const location = (selectedId && locationAfter(program.blocks, selectedId)) || {
        parentId: null,
        branch: "blocks" as const,
        index: program.blocks.length,
      }
      const copy = cloneWithNewIds(clipboard)
      const target = copy.kind === "function" && location.parentId !== null
        ? { parentId: null, branch: "blocks" as const, index: program.blocks.length }
        : location
      commit(insertBlocks(program.blocks, target, [copy]), { selectedId: copy.id })
    },

    duplicate: (id) => {
      const { program } = get()
      const found = findBlock(program.blocks, id)
      if (!found) return
      const copy = cloneWithNewIds(found.block)
      const location = copy.kind === "function" && found.location.parentId !== null
        ? { parentId: null, branch: "blocks" as const, index: program.blocks.length }
        : { ...found.location, index: found.location.index + 1 }
      commit(insertBlocks(program.blocks, location, [copy]), {
        selectedId: copy.id,
      })
    },

    setDragging: (draggingKind) => set({ draggingKind }),
    toggleLeft: (open) => set((s) => ({ leftOpen: open ?? !s.leftOpen })),
    openBlocks: (location) => set({ leftOpen: true, rightOpen: false, insertLocation: location ?? null }),
    toggleRight: (open) => set((s) => ({ rightOpen: open ?? !s.rightOpen })),
    setRightWidth: (width) => set({ rightWidth: Math.round(Math.max(280, Math.min(520, width))) }),
    setShortcutsOpen: (shortcutsOpen) => set({ shortcutsOpen }),
  }
})

function projectSummary({ id, name, updatedAt }: Program): ProjectSummary { return { id, name, updatedAt } }

function readLibrary(): Library {
  try {
    const raw = window.localStorage.getItem(LIBRARY_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Library
      if (Array.isArray(parsed?.projects)) {
        const projects = parsed.projects.filter(p => p && typeof p.id === "string" && typeof p.name === "string" && Array.isArray(p.blocks))
        if (projects.length) return { activeId: projects.some(p => p.id === parsed.activeId) ? parsed.activeId : projects[0].id, projects }
      }
    }
  } catch {
    // Try the previous single-project format below.
  }
  try {
    const legacy = window.localStorage.getItem(STORAGE_KEY)
    if (legacy) {
      const parsed = JSON.parse(legacy) as Program
      if (parsed && typeof parsed.id === "string" && typeof parsed.name === "string" && Array.isArray(parsed.blocks)) return { activeId: parsed.id, projects: [parsed] }
    }
  } catch {
    // Unavailable or malformed browser storage starts an empty library.
  }
  return { activeId: "", projects: [] }
}

function writeLibrary(library: Library) {
  window.localStorage.setItem(LIBRARY_KEY, JSON.stringify(library))
}

export function loadStoredProgram(): Program | null {
  const library = readLibrary()
  return library.projects.find(p => p.id === library.activeId) ?? null
}

export function storeProgram(program: Program) {
  const library = readLibrary()
  const index = library.projects.findIndex(p => p.id === program.id)
  if (index < 0) library.projects.push(program)
  else library.projects[index] = program
  library.activeId = program.id
  writeLibrary(library)
  useEditorStore.setState({ projects: library.projects.map(projectSummary) })
}
