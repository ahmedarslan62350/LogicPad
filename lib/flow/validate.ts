import {
  BUILTIN_FUNCTIONS,
  ExpressionError,
  IDENTIFIER_RE,
  RESERVED_WORDS,
  collectCalls,
  collectIdentifiers,
  parseExpression,
  type Expr,
} from "./expression"
import type { Block } from "./types"

export interface FieldIssue {
  field: string
  message: string
}

export type ValidationMap = Map<string, FieldIssue>

const BUILTINS = new Set<string>(BUILTIN_FUNCTIONS)

export function checkName(name: string, what = "A variable name"): string | null {
  const trimmed = name.trim()
  if (!trimmed) return `${what} is required. Use letters, for example total.`
  if (/^[0-9]/.test(trimmed)) return `${what} can't start with a digit. Try ${trimmed.replace(/^[0-9]+/, "") || "value"}${trimmed.match(/^[0-9]+/)?.[0]}.`
  if (/\s/.test(trimmed)) return `${what} can't contain spaces. Try ${trimmed.replace(/\s+(\w)/g, (_, c: string) => c.toUpperCase())}.`
  if (!IDENTIFIER_RE.test(trimmed)) return `${what} can only use letters, digits and _. Remove the other characters.`
  if (RESERVED_WORDS.has(trimmed)) return `"${trimmed}" is a reserved word. Pick another name, like my${trimmed[0].toUpperCase()}${trimmed.slice(1)}.`
  return null
}

function checkExpression(src: string, scope: Set<string>, { optional = false } = {}): string | null {
  if (!src.trim()) return optional ? null : "This field is empty. Type a value or an expression."
  let expr: Expr
  try {
    expr = parseExpression(src)
  } catch (error) {
    if (error instanceof ExpressionError) return error.message
    return "This expression can't be read. Check it for typos."
  }
  for (const name of collectIdentifiers(expr)) {
    if (!scope.has(name)) {
      return `"${name}" doesn't exist yet. Add a Declare block for ${name} above this one, or check the spelling.`
    }
  }
  for (const callee of collectCalls(expr)) {
    if (!BUILTINS.has(callee)) {
      return `There is no function called ${callee}. Available: ${BUILTIN_FUNCTIONS.join(", ")}.`
    }
  }
  return null
}

function checkTarget(src: string, scope: Set<string>): string | null {
  const trimmed = src.trim()
  if (!trimmed) return "Choose which variable receives the value."
  let expr: Expr
  try {
    expr = parseExpression(trimmed)
  } catch (error) {
    return error instanceof ExpressionError ? error.message : "This target can't be read."
  }
  if (expr.type !== "ident" && expr.type !== "index") {
    return "You can only store a value in a variable, like total, or in an array item, like scores[0]."
  }
  return checkExpression(trimmed, scope)
}

type FunctionBlock = Extract<Block, { kind: "function" }>

function validateList(blocks: Block[], parentScope: Set<string>, issues: ValidationMap, functions: Map<string, FunctionBlock>, globals: Set<string>, topLevel = false) {
  const scope = new Set(parentScope)
  for (const block of blocks) {
    const issue = validateBlock(block, scope, issues, functions, globals, topLevel)
    if (issue) issues.set(block.id, issue)
  }
}

function validateBlock(block: Block, scope: Set<string>, issues: ValidationMap, functions: Map<string, FunctionBlock>, globals: Set<string>, topLevel: boolean): FieldIssue | null {
  switch (block.kind) {
    case "declare": {
      const nameError = checkName(block.name)
      if (nameError) return { field: "name", message: nameError }
      if (scope.has(block.name.trim())) {
        return { field: "name", message: `${block.name} is already declared above. Use an Assign block to change it, or pick a new name.` }
      }
      if (block.isArray) {
        const sizeError = checkExpression(block.size, scope)
        if (sizeError) return { field: "size", message: sizeError }
      }
      const initialError = checkExpression(block.initial, scope, { optional: true })
      if (initialError) return { field: "initial", message: initialError }
      if (block.isArray && block.initial.trim() && /^\d+$/.test(block.size.trim())) {
        const initial = parseExpression(block.initial)
        const size = Number(block.size.trim())
        if (initial.type === "array" && initial.items.length !== size) {
          return { field: "initial", message: `Enter ${size} comma-separated values to match the array size, or enter one value to fill every item.` }
        }
      }
      scope.add(block.name.trim())
      return null
    }
    case "assign": {
      const targetError = checkTarget(block.target, scope)
      if (targetError) return { field: "target", message: targetError }
      const exprError = checkExpression(block.expr, scope)
      return exprError ? { field: "expr", message: exprError } : null
    }
    case "input": {
      const targetError = checkTarget(block.target, scope)
      return targetError ? { field: "target", message: targetError } : null
    }
    case "output": {
      const exprError = checkExpression(block.expr, scope)
      return exprError ? { field: "expr", message: exprError } : null
    }
    case "if": {
      const condError = checkExpression(block.cond, scope)
      validateList(block.then, scope, issues, functions, globals)
      validateList(block.else, scope, issues, functions, globals)
      return condError ? { field: "cond", message: condError } : null
    }
    case "while": {
      const condError = checkExpression(block.cond, scope)
      validateList(block.body, scope, issues, functions, globals)
      return condError ? { field: "cond", message: condError } : null
    }
    case "doWhile": {
      const condError = checkExpression(block.cond, scope)
      validateList(block.body, scope, issues, functions, globals)
      return condError ? { field: "cond", message: condError } : null
    }
    case "for": {
      const nameError = checkName(block.variable, "The counter name")
      const bodyScope = new Set(scope)
      if (!nameError) bodyScope.add(block.variable.trim())
      validateList(block.body, bodyScope, issues, functions, globals)
      if (nameError) return { field: "variable", message: nameError }
      for (const field of ["from", "to", "step"] as const) {
        const error = checkExpression(block[field], scope)
        if (error) return { field, message: error }
      }
      return null
    }
    case "call": {
      const nameError = checkName(block.name, "The function name")
      if (nameError) return { field: "name", message: nameError }
      const name = block.name.trim()
      if (!BUILTINS.has(name) && !functions.has(name)) {
        return { field: "name", message: `Add a Create function block named ${name}, or choose a built-in function.` }
      }
      const error = checkExpression(`[${block.args}]`, scope)
      if (error) return { field: "args", message: error }
      const args = parseExpression(`[${block.args}]`)
      const expected = functions.get(name)?.params.split(",").map(p => p.trim()).filter(Boolean).length
      if (expected !== undefined && args.type === "array" && args.items.length !== expected) {
        return { field: "args", message: `${name} needs ${expected} ${expected === 1 ? "input" : "inputs"}; you entered ${args.items.length}.` }
      }
      if (block.resultTarget?.trim()) {
        const targetError = checkTarget(block.resultTarget, scope)
        if (targetError) return { field: "resultTarget", message: targetError }
      }
      return null
    }
    case "function": {
      if (!topLevel) return { field: "name", message: "Create functions on the main chart, outside loops and other blocks." }
      const nameError = checkName(block.name, "The function name")
      if (nameError) return { field: "name", message: nameError }
      const name = block.name.trim()
      if (BUILTINS.has(name)) return { field: "name", message: `${name} is already a built-in function. Pick another name.` }
      if (functions.get(name) !== block) return { field: "name", message: `A function named ${name} already exists. Pick another name.` }
      const params = block.params.trim() ? block.params.split(",").map(p => p.trim()) : []
      const seen = new Set<string>()
      for (const param of params) {
        const paramError = checkName(param, "An input name")
        if (paramError) return { field: "params", message: paramError }
        if (seen.has(param)) return { field: "params", message: `${param} is listed twice. Use each input name once.` }
        seen.add(param)
      }
      validateList(block.body, new Set([...globals, ...params]), issues, functions, globals)
      return null
    }
    case "return": {
      const error = checkExpression(block.expr, scope, { optional: true })
      return error ? { field: "expr", message: error } : null
    }
    case "comment":
      return null
  }
}

export function validateProgram(blocks: Block[]): ValidationMap {
  const issues: ValidationMap = new Map()
  const functions = new Map<string, FunctionBlock>()
  for (const block of blocks) if (block.kind === "function" && !functions.has(block.name.trim())) functions.set(block.name.trim(), block)
  const globals = new Set(blocks.filter((b): b is Extract<Block, { kind: "declare" }> => b.kind === "declare").map(b => b.name.trim()))
  validateList(blocks, new Set(), issues, functions, globals, true)
  return issues
}

/** Names visible just before a given block, used for autocomplete. */
export function variablesInScope(blocks: Block[], targetId: string | null): string[] {
  const result: string[] = []
  function walk(list: Block[], scope: string[]): boolean {
    const local = [...scope]
    for (const block of list) {
      if (block.id === targetId) {
        result.push(...local)
        return true
      }
      if (block.kind === "if") {
        if (walk(block.then, local) || walk(block.else, local)) return true
      } else if (block.kind === "while" || block.kind === "doWhile") {
        if (walk(block.body, local)) return true
      } else if (block.kind === "for") {
        if (walk(block.body, [...local, block.variable.trim()])) return true
      } else if (block.kind === "function") {
        const params = block.params.split(",").map(p => p.trim()).filter(Boolean)
        if (walk(block.body, [...local, ...params])) return true
      }
      if (block.kind === "declare" && block.name.trim()) local.push(block.name.trim())
    }
    if (targetId === null) result.push(...local)
    return false
  }
  walk(blocks, [])
  return Array.from(new Set(result.filter(Boolean)))
}
