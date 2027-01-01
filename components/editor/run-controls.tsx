"use client"

import { createContext, useContext, useEffect, useRef, useState, type RefObject } from "react"
import { ChevronDown, ChevronUp, Play, Square, StepForward, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { useEditorStore } from "@/lib/store/editor-store"
import { summarize } from "@/lib/flow/blocks"
import { run, type DebugVariable, type InputRequest } from "@/lib/flow/run"
import { validateProgram } from "@/lib/flow/validate"
import type { Block } from "@/lib/flow/types"
import { useEditorSettings } from "./editor-settings"

const delays = { "Step by Step": 0, Slow: 1000, Fast: 100 }
type Mode = keyof typeof delays
type Session = {
  iterator: ReturnType<typeof run>
  next: Block
  count: number
  input?: InputRequest
  inputInDialog?: boolean
}
type RunState = {
  ready: boolean
  mode: Mode
  setMode: (mode: Mode) => void
  session: Session | null
  status: string
  isError: boolean
  lines: string[]
  variables: DebugVariable[]
  output: RefObject<HTMLPreElement | null>
  start: () => void
  advance: (current: Session, value?: string) => void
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
  const [variables, setVariables] = useState<DebugVariable[]>([])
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
    setVariables([])
    return () => highlight(null)
  }, [blocks])

  function advance(current: Session, value?: string) {
    if (useEditorStore.getState().program.blocks !== blocks) return
    try {
      if (current.count >= 10000) throw new Error("Stopped at 10,000 steps. Check your loops.")
      const result = current.iterator.next(value)
      if (result.done) {
        finish("Finished")
      } else if (result.value.kind === "inputRequest") {
        setSession({ ...current, input: result.value, inputInDialog: useEditorSettings.getState().useInputPrompt })
        highlight(current.next.id)
      } else {
        setSession({ iterator: current.iterator, next: result.value, count: current.count + 1 })
        highlight(result.value.id)
      }
    } catch (error) {
      finish(error instanceof Error ? error.message : "Execution failed.", current.next.id)
    }
  }

  useEffect(() => {
    if (!session || session.input || !delays[mode]) return
    const timer = window.setTimeout(() => advance(session), delays[mode])
    return () => window.clearTimeout(timer)
  }, [session, mode, blocks])

  function start() {
    setLines([])
    setVariables([])
    finish("")
    const issue = validateProgram(blocks).entries().next()
    if (!issue.done) {
      const [id, problem] = issue.value
      finish(problem.message, id)
      return
    }
    function print(line: string) {
      setLines(old => [...old.slice(-199), line.slice(0, 4096)])
    }
    const iterator = run(blocks, print, {
      inspect: setVariables,
      onInput: (value) => {
        if (useEditorSettings.getState().echoInput) print("> " + value)
      },
    })
    const first = iterator.next()
    if (first.done || first.value.kind === "inputRequest") return finish("No executable blocks")
    const current = { iterator, next: first.value, count: 0 }
    if (mode === "Step by Step") advance(current)
    else {
      highlight(first.value.id)
      setSession(current)
    }
  }

  return <RunContext.Provider value={{ ready, mode, setMode, session, status, isError, lines, variables, output, start, advance, finish }}>{children}</RunContext.Provider>
}

export function RunToolbar({ compact }: { compact: boolean }) {
  const { ready, mode, setMode, session, start, advance, finish } = useRunState()
  const stepping = !!session && mode === "Step by Step"
  return (
    <div className="run-tools flex min-w-0 items-center rounded-md border bg-background" role="group" aria-label="Run controls">
      <Button
        className={`h-8 rounded-l-[5px] rounded-r-none bg-black text-white hover:bg-black/85 dark:bg-white dark:text-black dark:hover:bg-white/85 ${stepping ? "hidden lg:inline-flex" : ""}`}
        size="sm"
        onClick={start}
        disabled={!ready || !!session}
      >
        <Play /> Run
      </Button>
      <select aria-label="Run mode" className="h-8 min-w-0 max-w-32 border-l bg-background px-1.5 text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
        value={mode} onChange={e => setMode(e.target.value as Mode)}>
        {Object.keys(delays).map(label => <option key={label} value={label}>{compact && label === "Step by Step" ? "Step" : label}</option>)}
      </select>
      {stepping && (
        <Button className="order-first rounded-none lg:order-none lg:border-l" size="sm" variant="ghost" disabled={!!session.input} onClick={() => advance(session)}><StepForward /> Next</Button>
      )}
      {session && <Button className="rounded-none border-l" size="icon-sm" variant="ghost" aria-label="Stop" onClick={() => finish("Stopped")}><Square /></Button>}
    </div>
  )
}

export function RunConsole() {
  const { status, session, isError, lines, variables, output, advance, finish } = useRunState()
  const showVariables = useEditorSettings((s) => s.showVariables)
  const [collapsed, setCollapsed] = useState(false)
  const [view, setView] = useState<"output" | "variables">("output")
  const viewingVariables = showVariables && view === "variables"
  const input = session?.input
  const form = session && input ? <RunInputForm request={input} submit={(value) => advance(session, value)} /> : null
  useEffect(() => {
    if (output.current) output.current.scrollTop = output.current.scrollHeight
  }, [lines, collapsed, viewingVariables, output])

  if (!status && !session) return null
  return (
    <section aria-label="Run console" className={`run-console order-last shrink-0 border-t px-3 py-1 lg:px-4 lg:py-2 ${isError ? "border-red-300 bg-red-50/80 dark:border-red-900 dark:bg-red-950/30" : "bg-muted/40"}`}>
      <div className="flex min-w-0 items-center gap-2 text-xs">
        <strong>Console</strong>
        <span role={isError ? "alert" : "status"} className={`max-h-14 min-w-0 flex-1 overflow-auto wrap-anywhere ${isError ? "font-medium text-red-700 dark:text-red-400" : ""}`}>
          {input ? "Waiting for input" : session ? "Next: " + summarize(session.next) : isError ? `Error: ${status}` : status}
        </span>
        <Button className="size-11 lg:hidden" variant="ghost" size="icon" aria-label={collapsed ? "Expand console" : "Collapse console"} aria-expanded={!collapsed} onClick={() => setCollapsed(!collapsed)}>
          {collapsed ? <ChevronUp /> : <ChevronDown />}
        </Button>
        <Button className="size-11 lg:size-8" variant="ghost" size="icon" aria-label="Close console" onClick={() => { setCollapsed(false); setView("output"); finish("") }}><X /></Button>
      </div>
      <div className={`console-details min-w-0 lg:flex lg:items-start lg:gap-3 ${collapsed ? "hidden" : "block"}`} data-waiting={!!input && !session?.inputInDialog}>
        {showVariables && (
          <div className="flex items-center gap-1 lg:hidden" role="group" aria-label="Console view">
            <Button className="h-11" variant={viewingVariables ? "ghost" : "secondary"} size="sm" aria-pressed={!viewingVariables} onClick={() => setView("output")}>Output</Button>
            <Button className="h-11" variant={viewingVariables ? "secondary" : "ghost"} size="sm" aria-pressed={viewingVariables} onClick={() => setView("variables")}>Variables</Button>
          </div>
        )}
        <pre ref={output} className={`max-h-[16dvh] min-w-0 flex-1 overflow-auto whitespace-pre-wrap wrap-anywhere text-sm lg:block ${viewingVariables ? "hidden" : "block"}`}>{lines.join("\n")}</pre>
        {showVariables && (
          <section aria-label="Debug variables" className={`max-h-[16dvh] min-w-0 overflow-auto lg:block lg:w-2/5 lg:max-w-80 lg:border-l lg:pl-3 ${viewingVariables ? "block" : "hidden"}`}>
            <h2 className="sr-only text-xs font-semibold lg:not-sr-only">Debug variables</h2>
            {variables.length ? (
              <dl className="mt-1 grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-x-2 gap-y-1 break-all font-mono text-xs">
                {variables.map(({ name, value }) => (
                  <div key={name} className="contents">
                    <dt>{name}</dt>
                    <dd className="text-muted-foreground">{value}</dd>
                  </div>
                ))}
              </dl>
            ) : <p className="mt-1 text-xs text-muted-foreground">No variables in scope.</p>}
          </section>
        )}
      </div>
      {form && (session?.inputInDialog ? (
        <Dialog open onOpenChange={(open) => { if (!open) finish("Stopped") }}>
          <DialogContent>
            <DialogTitle>Program input</DialogTitle>
            {form}
          </DialogContent>
        </Dialog>
      ) : form)}
    </section>
  )
}

function RunInputForm({ request, submit }: { request: InputRequest; submit: (value: string) => void }) {
  return (
    <form className="run-input-form mt-2 flex items-end gap-2" onSubmit={(event) => {
      event.preventDefault()
      const value = new FormData(event.currentTarget).get("value")
      if (typeof value === "string") submit(value)
    }}>
      <label className="flex min-w-0 flex-1 flex-col gap-1 wrap-anywhere text-xs font-medium">
        {request.prompt}
        <Input
          name="value"
          placeholder={request.type === "boolean" ? "true or false" : request.type + " value"}
          autoComplete="off"
          autoFocus
        />
      </label>
      <Button type="submit" size="sm">Submit</Button>
    </form>
  )
}
