"use client"

import { createContext, useContext, useEffect, useRef, useState, type RefObject } from "react"
import { Play, Square, StepForward, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useEditorStore } from "@/lib/store/editor-store"
import { summarize } from "@/lib/flow/blocks"
import { run } from "@/lib/flow/run"
import { validateProgram } from "@/lib/flow/validate"
import type { Block } from "@/lib/flow/types"

const delays = { "Step by Step": 0, Slow: 1000, Fast: 100 }
type Mode = keyof typeof delays
type Session = { iterator: ReturnType<typeof run>; next: Block; count: number }
type RunState = {
  ready: boolean
  mode: Mode
  setMode: (mode: Mode) => void
  session: Session | null
  status: string
  isError: boolean
  lines: string[]
  output: RefObject<HTMLPreElement | null>
  start: () => void
  advance: (current: Session) => void
  finish: (message: string, errorId?: string | null) => void
}

const RunContext = createContext<RunState | null>(null)

export function useRunState() {
  const state = useContext(RunContext)
  if (!state) throw new Error("Run controls must be inside RunProvider.")
  return state
}

function highlight(activeId: string | null) {
  useEditorStore.setState({ activeId })
}

export function RunProvider({ children }: { children: React.ReactNode }) {
  const blocks = useEditorStore(s => s.program.blocks)
  const ready = useEditorStore(s => s.hydrated)
  const [mode, setMode] = useState<Mode>("Fast")
  const [session, setSession] = useState<Session | null>(null)
  const [status, setStatus] = useState("")
  const [isError, setIsError] = useState(false)
  const [lines, setLines] = useState<string[]>([])
  const output = useRef<HTMLPreElement>(null)

  function finish(message: string, errorId: string | null = null) {
    setSession(null)
    setStatus(message)
    setIsError(errorId !== null)
    useEditorStore.setState({ activeId: errorId, runErrorId: errorId })
  }

  useEffect(() => {
    finish("")
    setLines([])
    return () => highlight(null)
  }, [blocks])

  useEffect(() => {
    if (output.current) output.current.scrollTop = output.current.scrollHeight
  }, [lines])

  function advance(current: Session) {
    if (useEditorStore.getState().program.blocks !== blocks) return
    try {
      if (current.count >= 10000) throw new Error("Stopped at 10,000 steps. Check your loops.")
      const result = current.iterator.next()
      if (result.done) {
        finish("Finished")
      } else {
        setSession({ iterator: current.iterator, next: result.value, count: current.count + 1 })
        highlight(result.value.id)
      }
    } catch (error) {
      finish(error instanceof Error ? error.message : "Execution failed.", current.next.id)
    }
  }

  useEffect(() => {
    if (!session || !delays[mode]) return
    const timer = window.setTimeout(() => advance(session), delays[mode])
    return () => window.clearTimeout(timer)
  }, [session, mode, blocks])

  function start() {
    setLines([])
    finish("")
    const issue = validateProgram(blocks).entries().next()
    if (!issue.done) {
      const [id, problem] = issue.value
      finish(problem.message, id)
      return
    }
    const iterator = run(blocks, line => setLines(old => [...old.slice(-199), line.slice(0, 4096)]))
    const first = iterator.next()
    if (first.done) return finish("No executable blocks")
    const current = { iterator, next: first.value, count: 0 }
    if (mode === "Step by Step") advance(current)
    else {
      highlight(first.value.id)
      setSession(current)
    }
  }

  return <RunContext.Provider value={{ ready, mode, setMode, session, status, isError, lines, output, start, advance, finish }}>{children}</RunContext.Provider>
}

export function RunToolbar() {
  const { ready, mode, setMode, session, start, advance, finish } = useRunState()
  return (
    <div className="run-tools flex items-center overflow-hidden rounded-md border bg-background" role="group" aria-label="Run controls">
      <Button className="rounded-none" variant="ghost" size="sm" onClick={start} disabled={!ready || !!session}>
        <Play /> Run
      </Button>
      <select aria-label="Run mode" className="h-8 max-w-32 border-l bg-background px-1.5 text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
        value={mode} onChange={e => setMode(e.target.value as Mode)}>
        {Object.keys(delays).map(label => <option key={label}>{label}</option>)}
      </select>
      {session && mode === "Step by Step" && (
        <Button className="rounded-none border-l" size="sm" variant="ghost" onClick={() => advance(session)}><StepForward /> Next</Button>
      )}
      {session && <Button className="rounded-none border-l" size="icon-sm" variant="ghost" aria-label="Stop" onClick={() => finish("Stopped")}><Square /></Button>}
    </div>
  )
}

export function RunConsole() {
  const { status, session, isError, lines, output, finish } = useRunState()
  if (!status && !session) return null
  return (
    <section aria-label="Run console" className={`order-last shrink-0 border-t px-4 py-2 ${isError ? "border-red-300 bg-red-50/80 dark:border-red-900 dark:bg-red-950/30" : "bg-muted/40"}`}>
      <div className="flex items-center gap-3 text-xs">
        <strong>Console</strong>
        <span role={isError ? "alert" : "status"} className={`max-h-14 overflow-auto break-words ${isError ? "font-medium text-red-700 dark:text-red-400" : ""}`}>
          {session ? "Next: " + summarize(session.next) : isError ? `Error: ${status}` : status}
        </span>
        <Button className="ml-auto" variant="ghost" size="sm" aria-label="Close console" onClick={() => finish("")}><X /></Button>
      </div>
      <pre ref={output} className="max-h-[20dvh] overflow-auto whitespace-pre-wrap break-all text-sm">{lines.join("\n")}</pre>
    </section>
  )
}
