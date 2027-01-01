"use client"

import { Settings } from "lucide-react"
import { create } from "zustand"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/components/ui/popover"

const storageKey = "logicpad:settings:v1"
const defaults = {
  showFunctions: false,
  showCode: false,
  showVariables: true,
  showProjectFiles: true,
  useInputPrompt: false,
  echoInput: false,
}

type SettingsValues = typeof defaults
const options: [keyof SettingsValues, string][] = [
  ["showFunctions", "Show functions"],
  ["showCode", "Show generated code"],
  ["showVariables", "Show debug variables"],
  ["showProjectFiles", "Show import/export buttons"],
  ["useInputPrompt", "Use input prompt"],
  ["echoInput", "Echo entered value"],
]

export const useEditorSettings = create<SettingsValues>(() => defaults)

export function loadEditorSettings() {
  try {
    const stored = JSON.parse(window.localStorage.getItem(storageKey) ?? "{}")
    const values = { ...defaults }
    for (const [key] of options) {
      if (typeof stored?.[key] === "boolean") values[key] = stored[key]
    }
    useEditorSettings.setState(values)
  } catch {
    // Keep defaults if browser storage is unavailable or invalid.
  }
}

function setSetting(key: keyof SettingsValues, value: boolean) {
  useEditorSettings.setState({ [key]: value })
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(useEditorSettings.getState()))
  } catch {
    // The change still applies to the current session.
  }
}

export function EditorSettings() {
  const settings = useEditorSettings()
  return (
    <Popover>
      <PopoverTrigger render={<Button variant="ghost" size="icon" aria-label="Editor settings" title="Editor settings" />}>
        <Settings />
      </PopoverTrigger>
      <PopoverContent align="end" sideOffset={8} className="max-h-(--available-height) w-64 gap-0 overflow-y-auto overscroll-contain">
        <PopoverTitle className="px-2 pt-1.5 pb-2 font-semibold">Editor settings</PopoverTitle>
        {options.map(([key, label]) => (
          <label key={key} className="flex min-h-11 shrink-0 cursor-pointer items-center gap-2.5 rounded-md px-2 py-1 hover:bg-muted lg:min-h-9">
            <input
              type="checkbox"
              className="size-4 shrink-0 accent-foreground"
              checked={settings[key]}
              onChange={(event) => setSetting(key, event.target.checked)}
            />
            {label}
          </label>
        ))}
      </PopoverContent>
    </Popover>
  )
}
