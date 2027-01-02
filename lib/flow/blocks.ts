import { VAR_TYPE_LABELS, type Block, type BlockKind, type NodeKind } from "./types"
import { newId } from "./tree"

export interface BlockDefinition {
  kind: BlockKind
  name: string
  tag: string
  description: string
  keywords: string[]
  create: () => Block
}

export const BLOCK_DEFINITIONS: BlockDefinition[] = [
  {
    kind: "declare",
    name: "Declare variable",
    tag: "DECLARE",
    description: "Create a named box that stores a value.",
    keywords: ["variable", "let", "var", "new", "array", "list"],
    create: () => ({ id: newId(), kind: "declare", name: "count", varType: "integer", isArray: false, size: "5", initial: "0" }),
  },
  {
    kind: "assign",
    name: "Assign",
    tag: "ASSIGN",
    description: "Put a new value into a variable.",
    keywords: ["set", "update", "change", "=", "calculate"],
    create: () => ({ id: newId(), kind: "assign", target: "count", expr: "count + 1" }),
  },
  {
    kind: "input",
    name: "Input",
    tag: "INPUT",
    description: "Ask the user to type a value.",
    keywords: ["read", "ask", "prompt", "keyboard"],
    create: () => ({ id: newId(), kind: "input", target: "name", prompt: "What is your name?" }),
  },
  {
    kind: "output",
    name: "Output",
    tag: "OUTPUT",
    description: "Show a value in the console.",
    keywords: ["print", "show", "display", "write", "log"],
    create: () => ({ id: newId(), kind: "output", expr: '"Hello, world!"' }),
  },
  {
    kind: "if",
    name: "If / Else",
    tag: "IF",
    description: "Choose between two paths.",
    keywords: ["condition", "branch", "decision", "else", "choose"],
    create: () => ({ id: newId(), kind: "if", cond: "count > 0", then: [], else: [] }),
  },
  {
    kind: "while",
    name: "While loop",
    tag: "WHILE",
    description: "Repeat while a condition is true.",
    keywords: ["loop", "repeat", "until"],
    create: () => ({ id: newId(), kind: "while", cond: "count < 10", body: [] }),
  },
  {
    kind: "doWhile",
    name: "Do / While loop",
    tag: "DO WHILE",
    description: "Run the steps once, then repeat while the condition is true.",
    keywords: ["loop", "repeat", "condition", "do while"],
    create: () => ({ id: newId(), kind: "doWhile", cond: "false", body: [] }),
  },
  {
    kind: "for",
    name: "For loop",
    tag: "FOR",
    description: "Count from one number to another.",
    keywords: ["loop", "repeat", "count", "range", "times"],
    create: () => ({ id: newId(), kind: "for", variable: "i", from: "1", to: "10", step: "1", body: [] }),
  },
  {
    kind: "call",
    name: "Function call",
    tag: "CALL",
    description: "Run a function and optionally save its result.",
    keywords: ["function", "procedure", "invoke", "run"],
    create: () => ({ id: newId(), kind: "call", name: "greet", args: "", resultTarget: "" }),
  },
  {
    kind: "function",
    name: "Create function",
    tag: "FUNCTION",
    description: "Name reusable steps. They run only when a Call block uses the name.",
    keywords: ["function", "define", "create", "reusable"],
    create: () => ({ id: newId(), kind: "function", name: "greet", params: "", body: [{ id: newId(), kind: "output", expr: '"Hello!"' }] }),
  },
  {
    kind: "return",
    name: "Return",
    tag: "RETURN",
    description: "Finish a function and send a value back to its Call block.",
    keywords: ["exit", "stop", "result", "end"],
    create: () => ({ id: newId(), kind: "return", expr: "" }),
  },
  {
    kind: "comment",
    name: "Comment",
    tag: "NOTE",
    description: "A note for humans. Never runs.",
    keywords: ["note", "remark", "explain", "text"],
    create: () => ({ id: newId(), kind: "comment", text: "Explain what happens next" }),
  },
]

export function getDefinition(kind: BlockKind) {
  return BLOCK_DEFINITIONS.find((d) => d.kind === kind)!
}

export const NODE_TAGS: Record<NodeKind, string> = {
  start: "START",
  end: "END",
  ...(Object.fromEntries(BLOCK_DEFINITIONS.map((d) => [d.kind, d.tag])) as Record<BlockKind, string>),
}

/** One-line, code-like description of a block, shown inside its node. */
export function summarize(block: Block): string {
  switch (block.kind) {
    case "declare": {
      const label = VAR_TYPE_LABELS[block.varType]
      const type = block.isArray ? `${label}[${block.size || "?"}]` : label
      return block.initial.trim() ? `${type} ${block.name} = ${block.initial}` : `${type} ${block.name}`
    }
    case "assign":
      return `${block.target} ← ${block.expr}`
    case "input":
      return `input ${block.target}`
    case "output":
      return `print ${block.expr}`
    case "if":
      return `${block.cond} ?`
    case "while":
      return `while ${block.cond}`
    case "doWhile":
      return `do … while ${block.cond}`
    case "for": {
      const step = block.step.trim() && block.step.trim() !== "1" ? ` step ${block.step}` : ""
      return `${block.variable} = ${block.from} to ${block.to}${step}`
    }
    case "call":
      return `${block.resultTarget?.trim() ? block.resultTarget + " ← " : ""}${block.name}(${block.args})`
    case "function":
      return `function ${block.name}(${block.params})`
    case "return":
      return block.expr.trim() ? `return ${block.expr}` : "return"
    case "comment":
      return block.text
  }
}
