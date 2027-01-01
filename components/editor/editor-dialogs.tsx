"use client"

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Kbd, KbdGroup } from "@/components/ui/kbd"
import { getDefinition } from "@/lib/flow/blocks"
import { countDescendants, findBlock } from "@/lib/flow/tree"
import { useEditorStore } from "@/lib/store/editor-store"

export function DeleteDialog() {
  const pendingId = useEditorStore((s) => s.pendingDeleteId)
  const blocks = useEditorStore((s) => s.program.blocks)
  const confirmDelete = useEditorStore((s) => s.confirmDelete)
  const cancelDelete = useEditorStore((s) => s.cancelDelete)
  const found = pendingId ? findBlock(blocks, pendingId) : null
  const count = found ? countDescendants(found.block) : 0
  const name = found ? getDefinition(found.block.kind).name : ""

  return (
    <AlertDialog open={Boolean(found)} onOpenChange={(open) => !open && cancelDelete()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete this {name} block?</AlertDialogTitle>
          <AlertDialogDescription>
            It contains {count} {count === 1 ? "block" : "blocks"}. You can keep them in its place, or delete everything. You can
            undo either choice.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <Button variant="outline" onClick={() => confirmDelete(true)}>
            Keep inner blocks
          </Button>
          <Button onClick={() => confirmDelete(false)}>Delete everything</Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

const SHORTCUTS: { keys: string[]; label: string }[] = [
  { keys: ["⌘", "Z"], label: "Undo" },
  { keys: ["⌘", "⇧", "Z"], label: "Redo" },
  { keys: ["⌘", "C"], label: "Copy selected block" },
  { keys: ["⌘", "V"], label: "Paste after selected block" },
  { keys: ["⌘", "D"], label: "Duplicate selected block" },
  { keys: ["Del"], label: "Delete selected block" },
  { keys: ["↑", "↓"], label: "Select previous / next block" },
  { keys: ["Enter"], label: "Edit selected block" },
  { keys: ["Esc"], label: "Deselect, or revert unsaved edits" },
  { keys: ["?"], label: "Show this list" },
]

export function ShortcutsDialog() {
  const open = useEditorStore((s) => s.shortcutsOpen)
  const setOpen = useEditorStore((s) => s.setShortcutsOpen)
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Keyboard shortcuts</DialogTitle>
          <DialogDescription>On Windows and Linux, use Ctrl instead of ⌘.</DialogDescription>
        </DialogHeader>
        <dl className="flex flex-col divide-y">
          {SHORTCUTS.map((s) => (
            <div key={s.label} className="flex items-center justify-between gap-4 py-2 text-sm">
              <dt>{s.label}</dt>
              <dd>
                <KbdGroup>
                  {s.keys.map((k) => (
                    <Kbd key={k}>{k}</Kbd>
                  ))}
                </KbdGroup>
              </dd>
            </div>
          ))}
        </dl>
      </DialogContent>
    </Dialog>
  )
}
