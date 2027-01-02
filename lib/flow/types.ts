export type VarType = "integer" | "real" | "boolean" | "string"

export const VAR_TYPES: VarType[] = ["integer", "real", "boolean", "string"]
export const VAR_TYPE_LABELS: Record<VarType, string> = {
  integer: "Integer",
  real: "Real/Float",
  boolean: "Boolean",
  string: "String",
}

interface BaseBlock {
  id: string
}

export interface DeclareBlock extends BaseBlock {
  kind: "declare"
  name: string
  varType: VarType
  isArray: boolean
  size: string
  initial: string
}

export interface AssignBlock extends BaseBlock {
  kind: "assign"
  target: string
  expr: string
}

export interface InputBlock extends BaseBlock {
  kind: "input"
  target: string
  prompt: string
}

export interface OutputBlock extends BaseBlock {
  kind: "output"
  expr: string
}

export interface IfBlock extends BaseBlock {
  kind: "if"
  cond: string
  then: Block[]
  else: Block[]
}

export interface WhileBlock extends BaseBlock {
  kind: "while"
  cond: string
  body: Block[]
}

export interface DoWhileBlock extends BaseBlock {
  kind: "doWhile"
  cond: string
  body: Block[]
}

export interface FunctionBlock extends BaseBlock {
  kind: "function"
  name: string
  params: string
  body: Block[]
}

export interface ForBlock extends BaseBlock {
  kind: "for"
  variable: string
  from: string
  to: string
  step: string
  body: Block[]
}

export interface CallBlock extends BaseBlock {
  kind: "call"
  name: string
  args: string
  resultTarget: string
}

export interface ReturnBlock extends BaseBlock {
  kind: "return"
  expr: string
}

export interface CommentBlock extends BaseBlock {
  kind: "comment"
  text: string
}

export type Block =
  | DeclareBlock
  | AssignBlock
  | InputBlock
  | OutputBlock
  | IfBlock
  | WhileBlock
  | DoWhileBlock
  | FunctionBlock
  | ForBlock
  | CallBlock
  | ReturnBlock
  | CommentBlock

export type BlockKind = Block["kind"]

export type NodeKind = BlockKind | "start" | "end"

export type BranchKey = "blocks" | "then" | "else" | "body"

/** Where a block lives: a list on a parent block (or the program root when parentId is null). */
export interface Location {
  parentId: string | null
  branch: BranchKey
  index: number
}

export interface Program {
  id: string
  name: string
  blocks: Block[]
  updatedAt: number
}
