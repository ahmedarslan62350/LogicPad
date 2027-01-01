import { summarize } from "./blocks"
import type { Block } from "./types"

export function generatePseudocode(blocks: Block[]): string {
  const lines: string[] = []

  function write(list: Block[], depth: number) {
    const indent = "  ".repeat(depth)
    if (!list.length) lines.push(indent + "pass")
    for (const block of list) {
      switch (block.kind) {
        case "function":
        case "for":
        case "while":
          lines.push(indent + (block.kind === "for" ? "for " : "") + summarize(block))
          write(block.body, depth + 1)
          lines.push(indent + "end " + block.kind)
          break
        case "doWhile":
          lines.push(indent + "do")
          write(block.body, depth + 1)
          lines.push(indent + "while " + block.cond)
          break
        case "if":
          lines.push(indent + "if " + block.cond)
          write(block.then, depth + 1)
          if (block.else.length) {
            lines.push(indent + "else")
            write(block.else, depth + 1)
          }
          lines.push(indent + "end if")
          break
        case "input":
          lines.push(indent + summarize(block) + (block.prompt ? " with prompt " + JSON.stringify(block.prompt) : ""))
          break
        case "comment":
          for (const line of block.text.split(/\r?\n/)) lines.push(indent + "# " + line)
          break
        default:
          lines.push(indent + summarize(block))
      }
    }
  }

  const functions = blocks.filter((block) => block.kind === "function")
  if (functions.length) {
    write(functions, 0)
    lines.push("")
  }
  lines.push("start")
  write(blocks.filter((block) => block.kind !== "function"), 1)
  lines.push("end")
  return lines.join("\n")
}
