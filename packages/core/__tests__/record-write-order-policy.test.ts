/// <reference types="node" />
/**
 * 기록 표에 쓰는 문장이 같은 연결의 트랜잭션 차례를 지키는지 보는 검사.
 *
 * 기기의 DB 연결은 하나다. 차례를 기다리지 않고 보낸 쓰기는 열려 있는 다른 트랜잭션 안에서 돈다. 받은 줄을 넣는 트랜잭션은 대기
 * 표에 넣기를 꺼 두어서, 그 안에 끼어든 저장은 서버에 올라가지 않고 그 트랜잭션이 되돌려지면 함께 사라진다. 저장 함수마다 지켜야
 * 하는 규칙이라, 새 저장 함수가 빠뜨리면 여기서 걸리게 한다.
 *
 * 보는 것은 둘이다. 대기 표의 트리거가 걸린 표에 쓰는 문장(`run` · `execute`)이 `inTransaction` · `withServerSyncPaused` ·
 * `inRecordTransaction` 의 일 안에 있는가. 그 밖에서 연 연결을, 받은 연결로 기록 표에 쓰는 함수에 넘기지 않는가.
 *
 * `storage/sqlite/` 는 보지 않는다. 연결을 열 때 도는 스키마 · 마이그레이션과 기기 변환이고, 그동안은 기록 저장소가 연결을 받지
 * 못한다(`storage/record-hold.ts`).
 */
import { readFileSync, readdirSync, statSync } from 'node:fs'
import path from 'node:path'

import ts from 'typescript'

import { __resetStoragePortsForTest, setSqlitePort } from '../storage/ports'
import { closeBossProfitDb, getBossProfitDb } from '../storage/sqlite/db'
import { createRealSqlite } from '../storage/sqlite/__tests__/node-sqlite-port'

const CORE = path.resolve(__dirname, '..')
const SKIPPED_DIRS = new Set(['__tests__', '__fixtures__', '__mocks__', 'node_modules'])
const SCHEMA_DIR = path.join(CORE, 'storage', 'sqlite')
/**
 * 이 함수에 넘긴 일은 같은 연결의 앞 트랜잭션이 끝난 뒤에 트랜잭션 하나로 돈다. `inRecordTransaction` 은 손으로 적는 저장이 연
 * 트랜잭션 안에서 돌거나 스스로 하나를 연다
 */
const ORDERED_CALLS = new Set(['inTransaction', 'withServerSyncPaused', 'inRecordTransaction'])
/** 연결을 여는 함수. 이 함수로 받은 연결은 차례를 세우지 않는다 */
const CONNECTION_OPENERS = new Set(['getBossProfitDb', 'getBossProfitDbUngated'])

function productSourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const full = path.join(dir, entry)
    if (statSync(full).isDirectory()) return SKIPPED_DIRS.has(entry) || full === SCHEMA_DIR ? [] : productSourceFiles(full)
    return /\.ts$/.test(entry) && !/\.(test|spec|d)\.ts$/.test(entry) ? [full] : []
  })
}

type FunctionNode = ts.FunctionDeclaration | ts.FunctionExpression | ts.ArrowFunction | ts.MethodDeclaration

function isFunctionNode(node: ts.Node): node is FunctionNode {
  return ts.isFunctionDeclaration(node) || ts.isFunctionExpression(node) || ts.isArrowFunction(node) || ts.isMethodDeclaration(node)
}

/** 함수의 이름. `const name = () => …` 은 변수 이름이다. 이름 없는 함수는 `null` */
function nameOf(fn: FunctionNode): string | null {
  if ((ts.isFunctionDeclaration(fn) || ts.isMethodDeclaration(fn)) && fn.name !== undefined && ts.isIdentifier(fn.name)) return fn.name.text
  const parent = fn.parent
  return ts.isVariableDeclaration(parent) && ts.isIdentifier(parent.name) ? parent.name.text : null
}

function paramIndex(fn: FunctionNode, name: string): number {
  return fn.parameters.findIndex((param) => ts.isIdentifier(param.name) && param.name.text === name)
}

/** 바깥으로 올라가며 만나는 함수. 안쪽이 먼저다 */
function enclosingFunctions(node: ts.Node): FunctionNode[] {
  const out: FunctionNode[] = []
  for (let at = node.parent; at !== undefined; at = at.parent) if (isFunctionNode(at)) out.push(at)
  return out
}

/** 차례를 세우는 함수에 넘긴 일 안에 있는가 */
function isOrdered(node: ts.Node): boolean {
  return enclosingFunctions(node).some((fn) => {
    const call = fn.parent
    return ts.isCallExpression(call) && ts.isIdentifier(call.expression) && ORDERED_CALLS.has(call.expression.text) && call.arguments.some((argument) => argument === fn)
  })
}

interface SourceInfo {
  file: string
  source: ts.SourceFile
  /** 이 파일의 `const 이름 = 문자열` */
  texts: Map<string, ts.Expression>
  /** 이 파일에 선언된 이름 있는 함수 */
  functions: Map<string, FunctionNode>
  exported: Set<string>
}

function infoOf(file: string): SourceInfo {
  const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true)
  const info: SourceInfo = { file, source, texts: new Map(), functions: new Map(), exported: new Set() }
  const visit = (node: ts.Node): void => {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer !== undefined && !isFunctionNode(node.initializer)) {
      info.texts.set(node.name.text, node.initializer)
    }
    if (isFunctionNode(node)) {
      const name = nameOf(node)
      if (name !== null) {
        info.functions.set(name, node)
        const statement = ts.isFunctionDeclaration(node) ? node : node.parent.parent.parent
        if (ts.canHaveModifiers(statement) && ts.getModifiers(statement)?.some((one) => one.kind === ts.SyntaxKind.ExportKeyword)) {
          info.exported.add(name)
        }
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(source)
  return info
}

/** 문장의 글자. 끼워 넣은 값은 같은 파일의 상수면 풀고 아니면 `${}` 로 둔다. 글자가 아니면 `null` */
function textOf(info: SourceInfo, node: ts.Expression, depth = 0): string | null {
  if (depth > 4) return '${}'
  if (ts.isStringLiteralLike(node)) return node.text
  if (ts.isTemplateExpression(node)) {
    return node.templateSpans.reduce((text, span) => `${text}${textOf(info, span.expression, depth + 1) ?? '${}'}${span.literal.text}`, node.head.text)
  }
  if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken) {
    return `${textOf(info, node.left, depth + 1) ?? '${}'}${textOf(info, node.right, depth + 1) ?? '${}'}`
  }
  if (ts.isIdentifier(node)) {
    const found = info.texts.get(node.text)
    return found === undefined ? null : textOf(info, found, depth + 1)
  }
  return null
}

const WRITE = /\b(?:INSERT(?:\s+OR\s+\w+)?\s+INTO|REPLACE\s+INTO|UPDATE(?:\s+OR\s+\w+)?|DELETE\s+FROM)\s+(\$\{\}|\w+)/gi

/** 그 문장이 쓰는 기록 표. 문장을 알 수 없거나 표 이름을 끼워 넣었으면 쓰는 것으로 본다 */
function recordTablesWritten(text: string | null, recordTables: ReadonlySet<string>): string[] {
  if (text === null) return ['모르는 문장']
  return [...text.matchAll(WRITE)].map((match) => match[1]!).flatMap((table) => (table === '${}' ? ['모르는 표'] : recordTables.has(table) ? [table] : []))
}

/** 그 이름이 연결인가. `opened` 는 여기서 연 연결, `given` 은 인자로 받은 연결 */
function connectionKind(node: ts.Identifier): { kind: 'opened' } | { kind: 'given'; fn: FunctionNode; index: number } | null {
  for (const fn of enclosingFunctions(node)) {
    const index = paramIndex(fn, node.text)
    if (index >= 0) return { kind: 'given', fn, index }
    let opened = false
    const visit = (at: ts.Node): void => {
      if (ts.isVariableDeclaration(at) && ts.isIdentifier(at.name) && at.name.text === node.text && at.initializer !== undefined) {
        const text = at.initializer.getText()
        if ([...CONNECTION_OPENERS].some((opener) => text.includes(`${opener}(`))) opened = true
      }
      ts.forEachChild(at, visit)
    }
    if (fn.body !== undefined) visit(fn.body)
    if (opened) return { kind: 'opened' }
  }
  return null
}

interface Finding {
  where: string
  what: string
}

function analyze(files: string[], recordTables: ReadonlySet<string>): { violations: Finding[]; writes: number } {
  const infos = files.map(infoOf)
  /** 인자로 받은 연결로 기록 표에 쓰는 함수와 그 인자의 자리 */
  const writers = new Map<FunctionNode, Set<number>>()
  const violations = new Map<string, Finding>()
  let writes = 0

  const resolve = (info: SourceInfo, name: string): FunctionNode | undefined =>
    info.functions.get(name) ?? infos.find((other) => other.exported.has(name))?.functions.get(name)
  const place = (info: SourceInfo, node: ts.Node): string => {
    const { line } = info.source.getLineAndCharacterOfPosition(node.getStart())
    return `${path.relative(CORE, info.file)}:${line + 1}`
  }
  /** 연결을 쓰는 자리 하나. 받은 연결이면 그 함수를 적고, 여기서 연 연결이면 위반이다 */
  const mark = (info: SourceInfo, node: ts.Node, connection: ts.Identifier, what: string): boolean => {
    if (isOrdered(node)) return false
    const kind = connectionKind(connection)
    if (kind === null) return false
    if (kind.kind === 'given') {
      const indexes = writers.get(kind.fn) ?? new Set<number>()
      if (indexes.has(kind.index)) return false
      writers.set(kind.fn, indexes.add(kind.index))
      return true
    }
    violations.set(place(info, node), { where: place(info, node), what })
    return false
  }

  // 받은 연결을 다른 쓰는 함수에 넘기는 함수도 쓰는 함수다. 더 늘지 않을 때까지 돈다.
  for (let changed = true, first = true; changed; first = false) {
    changed = false
    for (const info of infos) {
      const visit = (node: ts.Node): void => {
        if (ts.isCallExpression(node)) {
          const callee = node.expression
          if (ts.isPropertyAccessExpression(callee) && ts.isIdentifier(callee.expression) && ['run', 'execute'].includes(callee.name.text)) {
            const statement = node.arguments[0]
            const tables = statement === undefined ? [] : recordTablesWritten(textOf(info, statement), recordTables)
            if (tables.length > 0 && connectionKind(callee.expression) !== null) {
              if (first) writes += 1
              if (mark(info, node, callee.expression, `${tables.join(' · ')} 에 쓰는 문장`)) changed = true
            }
          } else if (ts.isIdentifier(callee)) {
            const target = resolve(info, callee.text)
            const indexes = target === undefined ? undefined : writers.get(target)
            for (const index of indexes ?? []) {
              const argument = node.arguments[index]
              if (argument !== undefined && ts.isIdentifier(argument) && mark(info, node, argument, `${callee.text} 에 연결을 넘김`)) changed = true
            }
          }
        }
        ts.forEachChild(node, visit)
      }
      visit(info.source)
    }
  }
  return { violations: [...violations.values()], writes }
}

describe('기록 표에 쓰는 문장의 차례', () => {
  let recordTables: Set<string>

  beforeAll(async () => {
    const real = createRealSqlite()
    setSqlitePort(real.port)
    await getBossProfitDb()
    recordTables = new Set(
      real.inspect((file) =>
        (
          file.prepare(`SELECT DISTINCT tbl_name FROM sqlite_master WHERE type = 'trigger' AND name LIKE 'server_sync_%'`).all() as {
            tbl_name: string
          }[]
        ).map((row) => row.tbl_name),
      ),
    )
    await closeBossProfitDb()
    __resetStoragePortsForTest()
    real.dispose()
  })

  it('검사할 표와 문장이 실제로 있다', () => {
    // 표 목록이 비거나 경로가 틀려 0개를 훑고도 통과하는 일을 막는다.
    expect(recordTables.size).toBeGreaterThanOrEqual(16)
    expect(analyze(productSourceFiles(CORE), recordTables).writes).toBeGreaterThan(80)
  })

  it('트랜잭션 차례를 세우는 일 안에서만 쓴다', () => {
    const { violations } = analyze(productSourceFiles(CORE), recordTables)

    expect(violations.map((one) => `${one.where} ${one.what}`)).toEqual([])
  })
})
