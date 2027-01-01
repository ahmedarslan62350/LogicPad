"use client"

import { useMemo } from "react"
import { Button } from "@/components/ui/button"
import { generatePseudocode } from "@/lib/flow/pseudocode"
import { useEditorStore } from "@/lib/store/editor-store"
import { useEditorSettings } from "./editor-settings"

export function ProgramPanels() {
  const showFunctions = useEditorSettings((s) => s.showFunctions)
  const showCode = useEditorSettings((s) => s.showCode)
  const blocks = useEditorStore((s) => s.program.blocks)
  const requestEdit = useEditorStore((s) => s.requestEdit)
  const code = useMemo(() => showCode ? generatePseudocode(blocks) : "", [blocks, showCode])
  if (!showFunctions && !showCode) return null

  const functions = showFunctions ? blocks.filter((block) => block.kind === "function") : []
  return (
    <div className="flex max-h-[28dvh] shrink-0 divide-x overflow-hidden border-t bg-background">
      {showFunctions && (
        <section aria-label="Functions" className="min-w-0 flex-1 overflow-auto p-3">
          <h2 className="mb-2 text-sm font-semibold">Functions</h2>
          {functions.length ? (
            <ul className="space-y-1">
              {functions.map((fn) => (
                <li key={fn.id}>
                  <Button variant="ghost" size="sm" className="max-w-full justify-start font-mono" onClick={() => requestEdit(fn.id)}>
                    <span className="truncate">{fn.name}({fn.params})</span>
                  </Button>
                </li>
              ))}
            </ul>
          ) : <p className="text-xs text-muted-foreground">Add a Create function block to list it here.</p>}
        </section>
      )}
      {showCode && (
        <section aria-label="Generated code" className="min-w-0 flex-1 overflow-auto p-3">
          <h2 className="mb-2 text-sm font-semibold">Generated pseudocode</h2>
          <pre className="text-xs leading-relaxed"><code>{code}</code></pre>
        </section>
      )}
    </div>
  )
}
