import { parseExpression, type Expr } from "./expression"
import type { Block, VarType } from "./types"

type Scalar = number | boolean | string
type Value = Scalar | Scalar[]
type Scope = Map<string, { type: VarType; value: Value }>
type FunctionBlock = Extract<Block, { kind: "function" }>

function fail(message: string): never {
  throw new Error(message)
}
function num(v: Value): number {
  return typeof v === "number" && Number.isFinite(v) ? v : fail("Expected a finite number.")
}
function scalar(v: Value): Scalar {
  return Array.isArray(v) ? fail("Expected a single value.") : v
}
function checked(type: VarType, v: Value): Scalar {
  if (type === "integer" && Number.isInteger(v)) return v as number
  if (type === "real") return num(v)
  if (type === "string" && typeof v === "string") return v
  if (type === "boolean" && typeof v === "boolean") return v
  return fail("Expected a value of type " + type + ".")
}
function index(v: Value, i: Value) {
  const n = num(i)
  if (!(Array.isArray(v) || typeof v === "string") || !Number.isInteger(n) || n < 0 || n >= v.length)
    fail("Invalid index " + n + ".")
  return n
}
function show(v: Value): string {
  return Array.isArray(v) ? "[" + v.join(", ") + "]" : String(v)
}
function builtin(name: string, args: Value[]): Value {
  const [x] = args
  if (name === "random" && !args.length) return Math.random()
  if (name === "min" || name === "max") {
    const items = Array.isArray(x) && args.length === 1 ? x : args
    return num(Math[name](...items.map(num)))
  }
  if (args.length !== 1) fail("Check the arguments for " + name + ".")
  switch (name) {
    case "len": return typeof x === "string" || Array.isArray(x) ? x.length : fail("Expected text or an array.")
    case "str": return show(x)
    case "int": return Math.trunc(num(Number(scalar(x))))
    case "abs": case "sqrt": case "round": case "ceil": case "floor": return num(Math[name](num(x)))
    default: return fail("Unknown function: " + name)
  }
}

function evaluate(e: Expr, scope: Scope): Value {
  const read = (node: Expr): Value => evaluate(node, scope)
  switch (e.type) {
    case "number": return num(e.value)
    case "string": case "boolean": return e.value
    case "ident": return scope.get(e.name)?.value ?? fail("Unknown variable: " + e.name)
    case "array": return e.items.map(item => scalar(read(item)))
    case "call": return builtin(e.callee, e.args.map(read))
    case "index": {
      const v = read(e.target)
      const i = index(v, read(e.index))
      return (v as string | Scalar[])[i]
    }
    case "unary": return e.op === "-" ? -num(read(e.arg)) : !read(e.arg)
    case "binary": {
      const a = scalar(read(e.left))
      if (e.op === "and") return Boolean(a && read(e.right))
      if (e.op === "or") return Boolean(a || read(e.right))
      const b = scalar(read(e.right))
      switch (e.op) {
        case "==": return a === b
        case "!=": return a !== b
        case "<": return a < b
        case ">": return a > b
        case "<=": return a <= b
        case ">=": return a >= b
        case "+": {
          if (typeof a !== "string" && typeof b !== "string") return num(num(a) + num(b))
          const s = String(a) + String(b)
          return s.length <= 65536 ? s : fail("Text is too long.")
        }
        case "-": return num(num(a) - num(b))
        case "*": return num(num(a) * num(b))
        case "/": return num(num(a) / num(b))
        case "%": return num(num(a) % num(b))
      }
    }
  }
}

function input(type: VarType, prompt: string): Scalar {
  const raw = window.prompt(prompt)
  if (raw === null) fail("Input cancelled.")
  if (type === "string") return raw
  const s = raw.trim().toLowerCase()
  if (type === "boolean" && ["true", "false"].includes(s)) return s === "true"
  return checked(type, s ? Number(s) : NaN)
}

// Yield before each instruction so advancing executes exactly one block.
// Child scopes share existing cells but keep new declarations local.
export function* run(
  blocks: Block[],
  print: (line: string) => void,
  scope: Scope = new Map(),
  functions: Map<string, FunctionBlock> = new Map(blocks.filter((b): b is FunctionBlock => b.kind === "function").map(b => [b.name.trim(), b])),
  depth = 0,
): Generator<Block, boolean> {
  const read = (src: string) => evaluate(parseExpression(src), scope)
  for (const b of blocks) {
    if (b.kind === "comment" || b.kind === "function") continue
    if (b.kind === "doWhile") {
      do {
        if (yield* run(b.body, print, new Map(scope), functions, depth)) return true
        yield b
      } while (read(b.cond))
      continue
    }
    yield b
    switch (b.kind) {
      case "declare": {
        const type = b.varType
        const initial = b.initial.trim() ? read(b.initial) : type === "string" ? "" : type === "boolean" ? false : 0
        let value: Value
        if (b.isArray) {
          const size = num(read(b.size))
          if (!Number.isInteger(size) || size < 1 || size > 10000) fail("Array size must be 1–10000.")
          if (Array.isArray(initial) && initial.length !== size) fail("Array length must match its size.")
          value = Array.isArray(initial) ? initial.map(v => checked(type, v)) : Array(size).fill(checked(type, initial))
        } else value = checked(type, initial)
        scope.set(b.name.trim(), { type, value })
        break
      }
      case "input": case "assign": {
        const target = parseExpression(b.target)
        const base = target.type === "index" ? target.target : target
        if (base.type !== "ident") fail("Invalid assignment target.")
        const cell = scope.get(base.name) ?? fail("Undeclared variable.")
        const v = b.kind === "input" ? input(cell.type, b.prompt || b.target) : read(b.expr)
        if (Array.isArray(cell.value)) {
          if (target.type === "index") cell.value[index(cell.value, evaluate(target.index, scope))] = checked(cell.type, v)
          else if (Array.isArray(v) && v.length === cell.value.length) cell.value = v.map(item => checked(cell.type, item))
          else fail("Expected an array of the same size.")
        } else {
          if (target.type !== "ident") fail("Expected an array.")
          cell.value = checked(cell.type, v)
        }
        break
      }
      case "output": print(show(read(b.expr))); break
      case "call": {
        const definition = functions.get(b.name.trim())
        if (!definition) {
          read(b.name.trim() + "(" + b.args + ")")
          break
        }
        if (depth >= 50) fail("Function calls are nested too deeply. Check for a function calling itself forever.")
        const values = read(`[${b.args}]`) as Scalar[]
        const params = definition.params.trim() ? definition.params.split(",").map(p => p.trim()) : []
        if (values.length !== params.length) fail(`${definition.name} needs ${params.length} inputs.`)
        const local = new Map(scope)
        params.forEach((name, i) => {
          const value = values[i]
          const type: VarType = typeof value === "number" ? (Number.isInteger(value) ? "integer" : "real") : typeof value === "boolean" ? "boolean" : "string"
          local.set(name, { type, value })
        })
        yield* run(definition.body, print, local, functions, depth + 1)
        break
      }
      case "return":
        if (b.expr.trim()) print(show(read(b.expr)))
        return true
      case "if":
        if (yield* run(read(b.cond) ? b.then : b.else, print, new Map(scope), functions, depth)) return true
        break
      case "while":
        while (read(b.cond)) {
          if (yield* run(b.body, print, new Map(scope), functions, depth)) return true
          yield b
        }
        break
      case "for": {
        const start = num(read(b.from)), end = num(read(b.to)), step = num(read(b.step))
        if (!step) fail("For loop step cannot be zero.")
        for (let i = start; step > 0 ? i <= end : i >= end; i += step) {
          const local = new Map(scope)
          local.set(b.variable.trim(), { type: "real", value: i })
          if (yield* run(b.body, print, local, functions, depth)) return true
          yield b
        }
      }
    }
  }
  return false
}
