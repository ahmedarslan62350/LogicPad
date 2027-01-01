"use client"

import { useMemo, useState } from "react"
import { Code, SquareFunction } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import { generatePseudocode } from "@/lib/flow/pseudocode"
import { useEditorStore } from "@/lib/store/editor-store"
import { useEditorSettings } from "./editor-settings"

export function ProgramPanels({ compact }: { compact: boolean }) {
  const showFunctions = useEditorSettings((s) => s.showFunctions)
  const showCode = useEditorSettings((s) => s.showCode)
  const blocks = useEditorStore((s) => s.program.blocks)
  const requestEdit = useEditorStore((s) => s.requestEdit)
  const [panel, setPanel] = useState<"functions" | "code" | null>(null)
  const code = useMemo(() => showCode ? generatePseudocode(blocks) : "", [blocks, showCode])
  if (!showFunctions && !showCode) return null

  const functions = showFunctions ? blocks.filter((block) => block.kind === "function") : []
  const functionList = functions.length ? (
    <ul className="space-y-1">
      {functions.map((fn) => (
        <li key={fn.id}>
          <Button
            variant="ghost"
            size="sm"
            className="max-w-full justify-start font-mono"
            onClick={() => {
              setPanel(null)
              requestEdit(fn.id)
            }}
          >
            <span className="truncate">{fn.name}({fn.params})</span>
          </Button>
        </li>
      ))}
    </ul>
  ) : <p className="text-xs text-muted-foreground">Add a Create function block to list it here.</p>
  const codePreview = <pre className="text-xs leading-relaxed"><code>{code}</code></pre>
  const visiblePanel = panel === "functions" && showFunctions ? panel : panel === "code" && showCode ? panel : null

  if (compact) {
    return (
      <>
        <div className="flex shrink-0 gap-1 border-t bg-background px-2" aria-label="Program views">
          {showFunctions && <Button variant="ghost" className="h-11" onClick={() => setPanel("functions")}><SquareFunction /> Functions</Button>}
          {showCode && <Button variant="ghost" className="h-11" onClick={() => setPanel("code")}><Code /> Code</Button>}
        </div>
        <Dialog open={visiblePanel !== null} onOpenChange={(open) => { if (!open) setPanel(null) }}>
          <DialogContent className="phone-sheet">
            <DialogTitle className="border-b px-4 py-4 pr-16">{visiblePanel === "functions" ? "Functions" : "Generated pseudocode"}</DialogTitle>
            <div className="min-h-0 overflow-auto overscroll-contain p-4">
              {visiblePanel === "functions" ? functionList : codePreview}
            </div>
          </DialogContent>
        </Dialog>
      </>
    )
  }

  return (
    <div className="flex max-h-[28dvh] shrink-0 divide-x overflow-hidden border-t bg-background">
      {showFunctions && (
        <section aria-label="Functions" className="min-w-0 flex-1 overflow-auto p-3">
          <h2 className="mb-2 text-sm font-semibold">Functions</h2>
          {functionList}
        </section>
      )}
      {showCode && (
        <section aria-label="Generated code" className="min-w-0 flex-1 overflow-auto p-3">
          <h2 className="mb-2 text-sm font-semibold">Generated pseudocode</h2>
          {codePreview}
        </section>
      )}
    </div>
  )
}
