"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { CircleAlert, MousePointerClick, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { getDefinition } from "@/lib/flow/blocks"
import { findBlock, updateBlock } from "@/lib/flow/tree"
import { VAR_TYPES, VAR_TYPE_LABELS, type Block, type VarType } from "@/lib/flow/types"
import { validateProgram, variablesInScope } from "@/lib/flow/validate"
import { useEditorStore } from "@/lib/store/editor-store"
import { BlockIcon } from "./block-icon"
import { ExpressionInput } from "./expression-input"

type Draft = Record<string, string | boolean>

const FIELD_LABELS: Record<string, string> = {
  name: "Name",
  varType: "Type",
  size: "Array size",
  initial: "Starting value",
  target: "Variable",
  expr: "Value",
  prompt: "Question shown to the user",
  cond: "Condition",
  variable: "Counter",
  from: "From",
  to: "To",
  step: "Step",
  args: "Arguments",
  resultTarget: "Save result in (optional)",
  params: "Inputs (optional)",
  text: "Note",
}

const FIELD_HINTS: Record<string, string> = {
  cond: "True or false, e.g. score >= 50 and score < 90",
  expr: 'A value or expression, e.g. total * 2 or "Hi " + name',
  initial: "Optional. Leave empty to start blank.",
  args: "Comma separated, e.g. name, 3",
  params: "Names separated by commas, for example score, limit. Call the function with values in the same order.",
  resultTarget: "Choose an existing variable, for example total. Leave empty when you don't need the result.",
}

function hasValueSeparator(value: string): boolean {
  let quote = ""
  let depth = 0
  for (const char of value) {
    if (quote) {
      if (char === quote) quote = ""
    } else if (char === '"' || char === "'") {
      quote = char
    } else if (char === "[" || char === "(") {
      depth++
    } else if (char === "]" || char === ")") {
      depth--
    } else if (char === "," && depth === 0) {
      return true
    }
  }
  return false
}


function editableFields(block: Block): string[] {
  switch (block.kind) {
    case "declare":
      return ["name", "varType", "isArray", ...(block.isArray ? ["size"] : []), "initial"]
    case "assign":
      return ["target", "expr"]
    case "input":
      return ["target", "prompt"]
    case "output":
      return ["expr"]
    case "if":
    case "while":
    case "doWhile":
      return ["cond"]
    case "for":
      return ["variable", "from", "to", "step"]
    case "call":
      return ["name", "args", "resultTarget"]
    case "function":
      return ["name", "params"]
    case "return":
      return ["expr"]
    case "comment":
      return ["text"]
  }
}

const EXPRESSION_FIELDS = new Set(["size", "initial", "target", "resultTarget", "expr", "cond", "from", "to", "step", "args"])

function BlockForm({ block, blocks }: { block: Block; blocks: Block[] }) {
  const update = useEditorStore((s) => s.update)
  const requestDelete = useEditorStore((s) => s.requestDelete)
  const focusRequest = useEditorStore((s) => s.focusRequest)
  const [draft, setDraft] = useState<Draft>(() => ({ ...(block as unknown as Draft) }))
  const firstFieldRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null)
  const definition = getDefinition(block.kind)
  const fields = editableFields({ ...block, ...draft } as Block)

  const dirty = fields.some((f) => draft[f] !== (block as unknown as Draft)[f])
  const draftRef = useRef({ draft, dirty })
  draftRef.current = { draft, dirty }

  // Reset the draft when the block changes externally (undo, redo).
  const [source, setSource] = useState(block)
  if (source !== block) {
    setSource(block)
    setDraft({ ...(block as unknown as Draft) })
  }

  useEffect(() => {
    if (focusRequest > 0 && !window.matchMedia("(width < 64rem)").matches) firstFieldRef.current?.focus()
  }, [focusRequest])

  // Keep unsaved edits when the user selects another block.
  useEffect(() => {
    return () => {
      const { draft, dirty } = draftRef.current
      if (dirty) useEditorStore.getState().update(block.id, draft as Partial<Block>)
    }
  }, [block.id])

  const preview = useMemo(() => updateBlock(blocks, block.id, draft as Partial<Block>), [blocks, block.id, draft])
  const issue = useMemo(() => validateProgram(preview).get(block.id), [preview, block.id])
  const variables = useMemo(() => {
    const scope = variablesInScope(blocks, block.id)
    if (block.kind === "for" && typeof draft.variable === "string") scope.push(draft.variable)
    return scope
  }, [blocks, block.id, block.kind, draft.variable])

  function set(field: string, value: string | boolean) {
    setDraft((d) => ({ ...d, [field]: value }))
  }


  function save() {
    if (dirty) update(block.id, draft as Partial<Block>)
    if (window.matchMedia("(width < 64rem)").matches) useEditorStore.setState({ leftOpen: false, rightOpen: false })
  }

  function revert() {
    setDraft({ ...(block as unknown as Draft) })
  }

  return (
    <form
      className="block-form flex flex-col"
      data-unsaved-block={dirty}
      onSubmit={(e) => {
        e.preventDefault()
        save()
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape" && dirty) {
          e.preventDefault()
          e.stopPropagation()
          revert()
        }
      }}
    >
      <div className="block-form-heading flex items-center gap-3 border-b p-4">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border">
          <BlockIcon kind={block.kind} className="size-4" />
        </span>
        <div className="flex min-w-0 flex-col">
          <h2 className="text-sm font-semibold">{definition.name}</h2>
          <p className="text-xs leading-relaxed text-muted-foreground">{definition.description}</p>
        </div>
      </div>

      <div className="block-form-fields flex flex-col gap-5 p-4">
        {block.kind === "function" && (
          <p className="text-xs leading-relaxed text-muted-foreground">
            Add steps inside this function with the + on the chart. These steps run when a Call block uses this name.
          </p>
        )}
        {block.kind === "call" && (
          <p className="text-xs leading-relaxed text-muted-foreground">
            Add a Create function block on the main chart, then type its name here. Enter inputs in order. To save a returned value, declare its variable before this Call block.
          </p>
        )}
        {block.kind === "doWhile" && (
          <p className="text-xs leading-relaxed text-muted-foreground">
            Add steps above the condition on the chart. They run once before the condition is checked.
          </p>
        )}
        {fields.map((field, index) => {
          const id = `field-${block.id}-${field}`
          const hasError = issue?.field === field
          const errorId = `${id}-error`
          const hintId = `${id}-hint`
          const describedBy = hasError ? errorId : FIELD_HINTS[field] ? hintId : undefined
          const refProp = index === 0 ? { ref: firstFieldRef as React.Ref<HTMLInputElement> } : {}

          if (field === "isArray") {
            return (
              <label key={field} className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm lg:min-h-0">
                <input
                  type="checkbox"
                  checked={Boolean(draft.isArray)}
                  onChange={(e) => set("isArray", e.target.checked)}
                  className="size-4 accent-foreground"
                />
                Store a list of values (array)
              </label>
            )
          }

          return (
            <div key={field} className="flex flex-col gap-2">
              <Label htmlFor={id}>{field === "initial" && draft.isArray ? "Array values" : FIELD_LABELS[field]}</Label>
              {field === "varType" ? (
                <Select items={VAR_TYPE_LABELS} value={draft.varType as VarType} onValueChange={(value) => { if (value) set("varType", value) }}>
                  <SelectTrigger id={id} className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {VAR_TYPES.map((t) => (
                      <SelectItem key={t} value={t}>
                        {VAR_TYPE_LABELS[t]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : field === "text" ? (
                <Textarea
                  id={id}
                  ref={firstFieldRef as React.Ref<HTMLTextAreaElement>}
                  value={String(draft.text)}
                  onChange={(e) => set("text", e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && e.keyCode !== 229) {
                      e.preventDefault()
                      save()
                    }
                  }}
                  rows={3}
                />
              ) : field === "initial" && draft.isArray ? (
                <Input
                  {...refProp}
                  id={id}
                  value={String(draft.initial ?? "").replace(/^\[([\s\S]*)\]$/, "$1")}
                  onChange={(event) => {
                    const value = event.target.value
                    set(field, hasValueSeparator(value) ? `[${value}]` : value)
                  }}
                  placeholder={draft.varType === "string" ? '"apple", "banana"' : "10, 20, 30"}
                  aria-invalid={hasError || undefined}
                  aria-describedby={describedBy}
                  autoComplete="off"
                  className="font-mono text-[13px]"
                />
              ) : EXPRESSION_FIELDS.has(field) ? (
                <ExpressionInput
                  {...refProp}
                  id={id}
                  value={String(draft[field] ?? "")}
                  onChange={(v) => set(field, v)}
                  variables={variables}
                  invalid={hasError}
                  describedBy={describedBy}
                  includeFunctions={field !== "target" && field !== "resultTarget"}
                />
              ) : (
                <Input
                  {...refProp}
                  id={id}
                  value={String(draft[field] ?? "")}
                  onChange={(e) => set(field, e.target.value)}
                  aria-invalid={hasError || undefined}
                  aria-describedby={describedBy}
                  autoComplete="off"
                  spellCheck={field === "prompt"}
                  className={field === "prompt" ? undefined : "font-mono text-[13px]"}
                />
              )}
              {hasError ? (
                <p id={errorId} className="flex gap-1.5 text-xs leading-relaxed font-medium text-red-600 dark:text-red-400" role="alert">
                  <CircleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                  {issue!.message}
                </p>
              ) : (
                (FIELD_HINTS[field] || (field === "initial" && draft.isArray)) && (
                  <p id={hintId} className="text-xs leading-relaxed text-muted-foreground">
                    {field === "initial" && draft.isArray
                      ? 'Enter comma-separated values, for example 10, 20, 30. For text, use quotes: "apple", "banana". Enter the same number of values as the array size; one value fills every item.'
                      : field === "cond" && block.kind === "doWhile"
                        ? "After each run, repeat while this condition is true."
                      : FIELD_HINTS[field]}
                  </p>
                )
              )}
            </div>
          )
        })}

        {issue && !fields.includes(issue.field) && (
          <p className="flex gap-1.5 text-xs leading-relaxed font-medium text-red-600 dark:text-red-400" role="alert">
            <CircleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
            {issue.message}
          </p>
        )}
      </div>

      <div className="form-actions flex items-center gap-2 border-t p-4">
        <Button type="submit" size="sm" disabled={!dirty}>
          Save
        </Button>
        <Button type="button" size="sm" variant="ghost" disabled={!dirty} onClick={revert}>
          Revert
        </Button>
        <Button
          type="button"
          size="icon-sm"
          variant="ghost"
          className="ml-auto"
          aria-label={`Delete ${definition.name} block`}
          onClick={() => requestDelete(block.id)}
        >
          <Trash2 />
        </Button>
      </div>
      <p className="hidden lg:block px-4 pb-4 text-xs text-muted-foreground">
        {dirty ? "Unsaved changes. Press Enter to save, Esc to revert." : "Press Enter to save, Esc to revert."}
      </p>
    </form>
  )
}

export function PropertiesPanel() {
  const selectedId = useEditorStore((s) => s.selectedId)
  const blocks = useEditorStore((s) => s.program.blocks)
  const found = selectedId ? findBlock(blocks, selectedId) : null

  if (!found) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 p-8 text-center">
        <span className="flex size-10 items-center justify-center rounded-full border">
          <MousePointerClick className="size-4" aria-hidden="true" />
        </span>
        <div className="flex flex-col gap-1">
          <h2 className="text-sm font-semibold">Nothing selected</h2>
          <p className="text-pretty text-sm leading-relaxed text-muted-foreground">
            Click a block in the chart to edit it, or press a <span className="font-medium text-foreground">+</span> to add one.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="h-full overflow-y-auto">
      <BlockForm key={found.block.id} block={found.block} blocks={blocks} />
    </div>
  )
}
