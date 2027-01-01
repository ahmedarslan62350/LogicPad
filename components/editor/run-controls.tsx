"use client"

import { useEffect, useRef, useState } from "react"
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

function highlight(activeId: string | null) {
  useEditorStore.setState({ activeId })
}

export function RunControls() {
  const blocks = useEditorStore(s => s.program.blocks)
  const ready = useEditorStore(s => s.hydrated)
  const [mode, setMode] = useState<Mode>("Fast")
  const [session, setSession] = useState<Session | null>(null)
  const [status, setStatus] = useState("")
  const [lines, setLines] = useState<string[]>([])
  const output = useRef<HTMLPreElement>(null)

  function finish(message: string) {
    setSession(null)
    setStatus(message)
    highlight(null)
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
      finish(error instanceof Error ? error.message : "Execution failed.")
      highlight(current.next.id)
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
      setStatus(problem.message)
      highlight(id)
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

  return (
    <>
      <div className="run-tools flex shrink-0 items-center justify-center gap-2 border-b bg-background px-2 py-2">
        <Button size="sm" onClick={start} disabled={!ready || !!session}>
          <Play /> Run
        </Button>
        <select aria-label="Run mode" className="h-7 rounded-md border bg-background px-1 text-xs"
          value={mode} onChange={e => setMode(e.target.value as Mode)}>
          {Object.keys(delays).map(label => <option key={label}>{label}</option>)}
        </select>
        {session && mode === "Step by Step" && (
          <Button size="sm" variant="outline" onClick={() => advance(session)}><StepForward /> Next</Button>
        )}
        {session && <Button size="sm" variant="outline" aria-label="Stop" onClick={() => finish("Stopped")}><Square /></Button>}
      </div>
      {(status || session) && (
        <section aria-label="Run console" className="order-last shrink-0 border-t bg-muted/40 px-4 py-2">
          <div className="flex items-center gap-3 text-xs">
            <strong>Console</strong>
            <span role="status" className="max-h-14 overflow-auto break-words">{session ? "Next: " + summarize(session.next) : status}</span>
            <Button className="ml-auto" variant="ghost" size="sm" aria-label="Close console" onClick={() => finish("")}><X /></Button>
          </div>
          <pre ref={output} className="max-h-[20dvh] overflow-auto whitespace-pre-wrap break-all text-sm">{lines.join("\n")}</pre>
        </section>
      )}
    </>
  )
}
