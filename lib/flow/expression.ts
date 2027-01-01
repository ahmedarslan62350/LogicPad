/**
 * A small, safe expression parser. It never evaluates code with eval() or
 * new Function(); it only builds an AST that the interpreter and code
 * generators can walk.
 */

export type Expr =
  | { type: "number"; value: number; raw: string }
  | { type: "string"; value: string }
  | { type: "boolean"; value: boolean }
  | { type: "ident"; name: string }
  | { type: "array"; items: Expr[] }
  | { type: "index"; target: Expr; index: Expr }
  | { type: "call"; callee: string; args: Expr[] }
  | { type: "unary"; op: "-" | "not"; arg: Expr }
  | { type: "binary"; op: BinaryOp; left: Expr; right: Expr }

export type BinaryOp =
  | "+"
  | "-"
  | "*"
  | "/"
  | "%"
  | "=="
  | "!="
  | "<"
  | "<="
  | ">"
  | ">="
  | "and"
  | "or"

type Token =
  | { kind: "num"; value: string; pos: number }
  | { kind: "str"; value: string; pos: number }
  | { kind: "ident"; value: string; pos: number }
  | { kind: "op"; value: string; pos: number }
  | { kind: "eof"; value: ""; pos: number }

export class ExpressionError extends Error {
  constructor(
    message: string,
    public pos: number,
  ) {
    super(message)
  }
}

export const BUILTIN_FUNCTIONS = [
  "abs",
  "sqrt",
  "round",
  "floor",
  "ceil",
  "min",
  "max",
  "len",
  "random",
  "str",
  "int",
] as const

const KEYWORDS = new Set(["true", "false", "and", "or", "not"])

const OPERATORS = ["<=", ">=", "==", "!=", "&&", "||", "+", "-", "*", "/", "%", "<", ">", "(", ")", "[", "]", ",", "!", "="]

function tokenize(src: string): Token[] {
  const tokens: Token[] = []
  let i = 0
  while (i < src.length) {
    const ch = src[i]
    if (/\s/.test(ch)) {
      i++
      continue
    }
    if (/[0-9]/.test(ch) || (ch === "." && /[0-9]/.test(src[i + 1] ?? ""))) {
      const start = i
      while (i < src.length && /[0-9]/.test(src[i])) i++
      if (src[i] === ".") {
        i++
        while (i < src.length && /[0-9]/.test(src[i])) i++
      }
      if (/[A-Za-z_]/.test(src[i] ?? "")) {
        throw new ExpressionError(
          `"${src.slice(start, i + 1)}…" mixes a number and letters. Names can't start with a digit.`,
          start,
        )
      }
      tokens.push({ kind: "num", value: src.slice(start, i), pos: start })
      continue
    }
    if (ch === '"' || ch === "'") {
      const start = i
      i++
      let value = ""
      while (i < src.length && src[i] !== ch) {
        value += src[i]
        i++
      }
      if (i >= src.length) {
        throw new ExpressionError(`This text is missing its closing ${ch} quote. Add ${ch} at the end of the text.`, start)
      }
      i++
      tokens.push({ kind: "str", value, pos: start })
      continue
    }
    if (/[A-Za-z_]/.test(ch)) {
      const start = i
      while (i < src.length && /[A-Za-z0-9_]/.test(src[i])) i++
      tokens.push({ kind: "ident", value: src.slice(start, i), pos: start })
      continue
    }
    const op = OPERATORS.find((o) => src.startsWith(o, i))
    if (op) {
      tokens.push({ kind: "op", value: op, pos: i })
      i += op.length
      continue
    }
    throw new ExpressionError(`The character "${ch}" isn't allowed here. Remove it or replace it with an operator like + - * /.`, i)
  }
  tokens.push({ kind: "eof", value: "", pos: src.length })
  return tokens
}

class Parser {
  private i = 0
  constructor(private tokens: Token[]) {}

  private peek() {
    return this.tokens[this.i]
  }
  private next() {
    return this.tokens[this.i++]
  }
  private isOp(...values: string[]) {
    const t = this.peek()
    return t.kind === "op" && values.includes(t.value)
  }
  private isWord(...values: string[]) {
    const t = this.peek()
    return t.kind === "ident" && values.includes(t.value)
  }
  private expectOp(value: string, hint: string) {
    if (!this.isOp(value)) throw new ExpressionError(hint, this.peek().pos)
    this.next()
  }

  parse(): Expr {
    if (this.peek().kind === "eof") throw new ExpressionError("This field is empty. Type a value or an expression.", 0)
    const expr = this.or()
    const t = this.peek()
    if (t.kind !== "eof") {
      if (t.kind === "op" && t.value === ")") {
        throw new ExpressionError("There is an extra closing parenthesis ). Remove it or add a matching (.", t.pos)
      }
      throw new ExpressionError(
        `Unexpected "${t.value}". Two values need an operator between them, for example a + b.`,
        t.pos,
      )
    }
    return expr
  }

  private or(): Expr {
    let left = this.and()
    while (this.isWord("or") || this.isOp("||")) {
      this.next()
      left = { type: "binary", op: "or", left, right: this.and() }
    }
    return left
  }

  private and(): Expr {
    let left = this.not()
    while (this.isWord("and") || this.isOp("&&")) {
      this.next()
      left = { type: "binary", op: "and", left, right: this.not() }
    }
    return left
  }

  private not(): Expr {
    if (this.isWord("not") || this.isOp("!")) {
      this.next()
      return { type: "unary", op: "not", arg: this.not() }
    }
    return this.comparison()
  }

  private comparison(): Expr {
    const left = this.additive()
    if (this.isOp("=")) {
      throw new ExpressionError("Use == to compare two values. A single = is only for assigning.", this.peek().pos)
    }
    if (this.isOp("==", "!=", "<", "<=", ">", ">=")) {
      const op = this.next().value as BinaryOp
      const right = this.additive()
      if (this.isOp("==", "!=", "<", "<=", ">", ">=")) {
        throw new ExpressionError(
          "Chained comparisons like 1 < x < 5 aren't supported. Write them as 1 < x and x < 5.",
          this.peek().pos,
        )
      }
      return { type: "binary", op, left, right }
    }
    return left
  }

  private additive(): Expr {
    let left = this.multiplicative()
    while (this.isOp("+", "-")) {
      const op = this.next().value as BinaryOp
      left = { type: "binary", op, left, right: this.multiplicative() }
    }
    return left
  }

  private multiplicative(): Expr {
    let left = this.unary()
    while (this.isOp("*", "/", "%")) {
      const op = this.next().value as BinaryOp
      left = { type: "binary", op, left, right: this.unary() }
    }
    return left
  }

  private unary(): Expr {
    if (this.isOp("-")) {
      this.next()
      return { type: "unary", op: "-", arg: this.unary() }
    }
    if (this.isOp("+")) {
      this.next()
      return this.unary()
    }
    return this.postfix()
  }

  private postfix(): Expr {
    let expr = this.primary()
    while (this.isOp("[")) {
      this.next()
      const index = this.or()
      this.expectOp("]", "An index is missing its closing ]. Add ] after the index.")
      expr = { type: "index", target: expr, index }
    }
    return expr
  }

  private primary(): Expr {
    const t = this.next()
    switch (t.kind) {
      case "num":
        return { type: "number", value: Number(t.value), raw: t.value }
      case "str":
        return { type: "string", value: t.value }
      case "ident": {
        if (t.value === "true" || t.value === "false") return { type: "boolean", value: t.value === "true" }
        if (KEYWORDS.has(t.value)) {
          throw new ExpressionError(`"${t.value}" needs a value on its left side.`, t.pos)
        }
        if (this.isOp("(")) {
          this.next()
          const args: Expr[] = []
          if (!this.isOp(")")) {
            args.push(this.or())
            while (this.isOp(",")) {
              this.next()
              args.push(this.or())
            }
          }
          this.expectOp(")", `The call to ${t.value} is missing its closing ). Add ) after the arguments.`)
          return { type: "call", callee: t.value, args }
        }
        return { type: "ident", name: t.value }
      }
      case "op": {
        if (t.value === "(") {
          const inner = this.or()
          this.expectOp(")", "A parenthesis is never closed. Add a ) to match the (.")
          return inner
        }
        if (t.value === "[") {
          const items: Expr[] = []
          if (!this.isOp("]")) {
            items.push(this.or())
            while (this.isOp(",")) {
              this.next()
              items.push(this.or())
            }
          }
          this.expectOp("]", "A list is missing its closing ]. Add ] after the last item.")
          return { type: "array", items }
        }
        throw new ExpressionError(`"${t.value}" is missing a value before it. Put a number or a name there.`, t.pos)
      }
      case "eof":
        throw new ExpressionError("The expression ends too early. Add a value after the last operator.", t.pos)
    }
  }
}

export function parseExpression(src: string): Expr {
  return new Parser(tokenize(src)).parse()
}

/** Collect variable names read by an expression (function names excluded). */
export function collectIdentifiers(expr: Expr, out: Set<string> = new Set()): Set<string> {
  switch (expr.type) {
    case "ident":
      out.add(expr.name)
      break
    case "array":
      expr.items.forEach((item) => collectIdentifiers(item, out))
      break
    case "index":
      collectIdentifiers(expr.target, out)
      collectIdentifiers(expr.index, out)
      break
    case "call":
      expr.args.forEach((arg) => collectIdentifiers(arg, out))
      break
    case "unary":
      collectIdentifiers(expr.arg, out)
      break
    case "binary":
      collectIdentifiers(expr.left, out)
      collectIdentifiers(expr.right, out)
      break
  }
  return out
}

export function collectCalls(expr: Expr, out: Set<string> = new Set()): Set<string> {
  switch (expr.type) {
    case "call":
      out.add(expr.callee)
      expr.args.forEach((arg) => collectCalls(arg, out))
      break
    case "array":
      expr.items.forEach((item) => collectCalls(item, out))
      break
    case "index":
      collectCalls(expr.target, out)
      collectCalls(expr.index, out)
      break
    case "unary":
      collectCalls(expr.arg, out)
      break
    case "binary":
      collectCalls(expr.left, out)
      collectCalls(expr.right, out)
      break
  }
  return out
}

export const RESERVED_WORDS = new Set([
  ...KEYWORDS,
  ...BUILTIN_FUNCTIONS,
  "if",
  "else",
  "while",
  "for",
  "return",
  "function",
  "var",
  "let",
  "const",
  "class",
  "new",
  "int",
  "double",
  "boolean",
  "string",
  "String",
  "print",
  "input",
  "null",
  "None",
  "True",
  "False",
  "def",
  "in",
  "is",
  "public",
  "static",
  "void",
])

export const IDENTIFIER_RE = /^[A-Za-z_][A-Za-z0-9_]*$/
