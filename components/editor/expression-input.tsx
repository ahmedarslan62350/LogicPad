"use client"

import { forwardRef, useId, useState } from "react"
import { Input } from "@/components/ui/input"
import { BUILTIN_FUNCTIONS } from "@/lib/flow/expression"
import { cn } from "@/lib/utils"

interface ExpressionInputProps {
  id: string
  value: string
  onChange: (value: string) => void
  variables: string[]
  invalid?: boolean
  describedBy?: string
  placeholder?: string
  includeFunctions?: boolean
}

/** Text input with a variable/function autocomplete list for the word under the caret. */
export const ExpressionInput = forwardRef<HTMLInputElement, ExpressionInputProps>(function ExpressionInput(
  { id, value, onChange, variables, invalid, describedBy, placeholder, includeFunctions = true },
  ref,
) {
  const listId = useId()
  const [caret, setCaret] = useState(value.length)
  const [active, setActive] = useState(0)
  const [dismissed, setDismissed] = useState(true)

  const before = value.slice(0, caret)
  const match = before.match(/[A-Za-z_][A-Za-z0-9_]*$/)
  const word = match?.[0] ?? ""
  const insideString = (before.match(/"/g)?.length ?? 0) % 2 === 1
  const candidates = [
    ...variables.map((name) => ({ name, hint: "variable" })),
    ...(includeFunctions ? BUILTIN_FUNCTIONS.map((name) => ({ name: `${name}(`, hint: "function" })) : []),
  ]
  const suggestions =
    word && !insideString
      ? candidates.filter((c) => c.name.toLowerCase().startsWith(word.toLowerCase()) && c.name !== word).slice(0, 6)
      : []
  const open = !dismissed && suggestions.length > 0
  const activeIndex = Math.min(active, suggestions.length - 1)

  function accept(name: string) {
    const start = caret - word.length
    const next = value.slice(0, start) + name + value.slice(caret)
    onChange(next)
    const nextCaret = start + name.length
    setCaret(nextCaret)
    setDismissed(true)
    requestAnimationFrame(() => {
      const el = document.getElementById(id) as HTMLInputElement | null
      el?.setSelectionRange(nextCaret, nextCaret)
    })
  }

  return (
    <div className="relative">
      <Input
        ref={ref}
        id={id}
        value={value}
        placeholder={placeholder}
        autoComplete="off"
        spellCheck={false}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open ? `${listId}-${activeIndex}` : undefined}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        className="font-mono text-[13px]"
        onChange={(e) => {
          onChange(e.target.value)
          setCaret(e.target.selectionStart ?? e.target.value.length)
          setDismissed(false)
          setActive(0)
        }}
        onSelect={(e) => setCaret(e.currentTarget.selectionStart ?? 0)}
        onBlur={() => setDismissed(true)}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing || e.keyCode === 229) return
          if (!open) return
          if (e.key === "ArrowDown") {
            e.preventDefault()
            setActive((activeIndex + 1) % suggestions.length)
          } else if (e.key === "ArrowUp") {
            e.preventDefault()
            setActive((activeIndex - 1 + suggestions.length) % suggestions.length)
          } else if (e.key === "Enter" || e.key === "Tab") {
            e.preventDefault()
            e.stopPropagation()
            accept(suggestions[activeIndex].name)
          } else if (e.key === "Escape") {
            e.preventDefault()
            e.stopPropagation()
            setDismissed(true)
          }
        }}
      />
      {open && (
        <ul
          id={listId}
          role="listbox"
          aria-label="Suggestions"
          className="absolute inset-x-0 top-full z-50 mt-1 overflow-hidden rounded-lg border bg-popover p-1 shadow-md"
        >
          {suggestions.map((s, i) => (
            <li
              key={s.name}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === activeIndex}
              onMouseDown={(e) => {
                e.preventDefault()
                accept(s.name)
              }}
              onMouseEnter={() => setActive(i)}
              className={cn(
                "flex cursor-pointer items-center justify-between rounded-md px-2 py-1.5 font-mono text-[13px]",
                i === activeIndex && "bg-accent",
              )}
            >
              {s.name}
              <span className="font-sans text-xs text-muted-foreground">{s.hint}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
})
