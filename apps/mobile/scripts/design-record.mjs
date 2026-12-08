// 부품과 토큰의 그림(Figma 노드나 앱 디자인 시스템 아티팩트의 부품)을 어느 소스에 맞췄는지 적는 기록(`scripts/design-record.json`)을 다룬다.
// 부품 폴더와 토큰 파일의 해시를 계산하고, 정책 테스트(`scripts/__tests__/design-record.test.mjs`)가 같은 함수로 지금 소스와 기록을 견준다.
//
// 어느 폴더에서 돌려도 이 파일 기준으로 앱 폴더를 잡는다. 쓰는 법은 `docs/foundation/design-system/figma.md` 의 `코드와 맞추기` 에 있다.
//   node scripts/design-record.mjs record atoms/Button 123:45     Figma 노드에 맞췄다
//   node scripts/design-record.mjs record atoms/Button Button     아티팩트의 부품에 맞췄다. Foundations 는 tokens
//   node scripts/design-record.mjs remove molecules/OldPart
//   node scripts/design-record.mjs status
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { basename, join, relative } from 'node:path'

import ts from 'typescript'

/** 토큰 세 파일을 묶은 항목의 이름 */
export const FOUNDATIONS = 'Foundations'

/** 부품 계층. `components/` 바로 아래의 디렉터리 */
export const LAYERS = ['atoms', 'molecules', 'organisms', 'templates']

/** 토큰 파일의 앱 폴더 기준 경로. 글자 계단은 앱 밖(`packages/tokens`)의 파일 */
const FOUNDATION_FILES = ['src/data/job-themes.json', '../../packages/tokens/typography.cjs', 'tailwind-v4-axes.cjs']

/**
 * 부품 폴더 밖에 있지만 그 부품의 모양을 정하는 파일. 앱 폴더 기준 경로. 아이콘 좌표 · 난이도 배지 색 · 오로라 색은 `packages/tokens` 에, 시각
 * 휠의 시 · 분 값과 도넛 조각 경로는 `packages/core` 에 있다. 웹과 함께 쓰려고 옮긴 것이다
 */
const SHARED_FILES = {
  'atoms/Icon': ['../../packages/tokens/icon-paths.ts'],
  'atoms/Badge': ['../../packages/tokens/difficulty-badge.ts'],
  'molecules/AuroraText': ['../../packages/tokens/aurora.ts'],
  'molecules/ValuableDropMark': ['../../packages/tokens/aurora.ts'],
  'organisms/HologramSheen': ['../../packages/tokens/aurora.ts'],
  'molecules/TimeWheel': ['../../packages/core/lib/time-wheel-values.ts'],
  'molecules/DonutRing': ['../../packages/core/lib/donut-paths.ts'],
}

const RECORD_PATH = join('scripts', 'design-record.json')

const NODE_ID = /^\d+:\d+$/

/** 디자인 시스템 아티팩트의 부품 이름. 아티팩트가 `components/<이름>` 폴더로 쓰는 JS 식별자다 */
const PART_NAME = /^[A-Z][A-Za-z0-9]*$/

/** Foundations 가 아티팩트에서 가리키는 것. 토큰은 부품이 아니라 아티팩트의 `tokens.json` 이다 */
const TOKENS_PART = 'tokens'

const ARTIFACT_SLUG = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

/** 항목이 가리키는 그림이 제 형식인지. Figma 노드 id 와 아티팩트 부품 이름 가운데 하나만 갖는다 */
function validTarget(record, key, entry) {
  const hasNode = 'node' in entry
  const hasPart = 'part' in entry
  if (hasNode === hasPart) return false
  if (hasNode) return NODE_ID.test(entry.node)
  if (!ARTIFACT_SLUG.test(record.artifact ?? '')) return false
  return key === FOUNDATIONS ? entry.part === TOKENS_PART : PART_NAME.test(entry.part)
}

/** 계층/이름 꼴의 부품 폴더 목록 */
export function listComponentKeys(root) {
  const keys = []
  for (const layer of LAYERS) {
    const dir = join(root, 'src', 'components', layer)
    if (!existsSync(dir)) continue
    for (const name of readdirSync(dir).sort()) {
      if (name === '__tests__' || !statSync(join(dir, name)).isDirectory()) continue
      keys.push(`${layer}/${name}`)
    }
  }
  return keys
}

function sourceFiles(dir) {
  const out = []
  for (const name of readdirSync(dir)) {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) {
      if (name !== '__tests__') out.push(...sourceFiles(path))
    } else if (/\.tsx?$/.test(name) && !/\.(test|spec)\.tsx?$/.test(name)) {
      out.push(path)
    }
  }
  return out
}

/** JSX 글자가 화면에 그리는 값. React 처럼 줄바꿈이 낀 앞뒤 공백을 걷고 줄을 공백 하나로 잇는다 */
function jsxText(text) {
  const lines = text.split(/\r?\n/)
  return lines
    .map((line, i) => {
      let out = line
      if (i > 0) out = out.replace(/^\s+/, '')
      if (i < lines.length - 1) out = out.replace(/\s+$/, '')
      return out
    })
    .filter((line) => line.length > 0)
    .join(' ')
}

/** 주석과 공백을 걷은 토큰. 글자 안의 공백은 화면에 보이는 값이라 남긴다 */
function codeTokens(text, fileName) {
  const kind = fileName.endsWith('.tsx') ? ts.ScriptKind.TSX : fileName.endsWith('.ts') ? ts.ScriptKind.TS : ts.ScriptKind.JS
  const file = ts.createSourceFile(fileName, text, ts.ScriptTarget.Latest, false, kind)
  const out = []
  const visit = (node) => {
    // `getChildren` 은 JSDoc 주석도 자식으로 낸다
    if (node.kind >= ts.SyntaxKind.FirstJSDocNode && node.kind <= ts.SyntaxKind.LastJSDocNode) return
    // 비어 있는 `{/* … */}` 는 JSX 주석이다
    if (node.kind === ts.SyntaxKind.JsxExpression && !node.expression) return
    if (node.kind === ts.SyntaxKind.JsxText) {
      const value = jsxText(node.getText(file))
      if (value) out.push(value)
      return
    }
    const children = node.getChildren(file)
    if (children.length > 0) {
      children.forEach(visit)
    } else if (node.kind !== ts.SyntaxKind.EndOfFileToken) {
      out.push(node.getText(file))
    }
  }
  visit(file)
  return out.join('\u0001')
}

function digest(parts) {
  const hash = createHash('sha256')
  for (const [name, body] of parts) hash.update(`${name}\u0000${body}\u0000`)
  return hash.digest('hex').slice(0, 16)
}

/** 항목(부품 폴더나 Foundations)의 지금 소스 해시 */
export function hashComponent(root, key) {
  if (key === FOUNDATIONS) {
    return digest(
      FOUNDATION_FILES.map((file) => {
        const text = readFileSync(join(root, file), 'utf8')
        return [file, file.endsWith('.json') ? JSON.stringify(JSON.parse(text)) : codeTokens(text, file)]
      }),
    )
  }
  const dir = join(root, 'src', 'components', key)
  const files = sourceFiles(dir)
    .map((path) => relative(dir, path).split('\\').join('/'))
    .sort()
  const shared = SHARED_FILES[key] ?? []
  return digest([
    ...files.map((file) => [file, codeTokens(readFileSync(join(dir, file), 'utf8'), file)]),
    ...shared.map((file) => [file, codeTokens(readFileSync(join(root, file), 'utf8'), file)]),
  ])
}

/**
 * 기록과 지금 소스의 차이
 * @returns `missing` 기록에 없는 항목 · `extra` 폴더가 없는 항목 · `pending` 그림에 아직 안 옮긴 항목 · `stale` 맞춘 뒤 소스가 바뀐 항목 ·
 *   `invalid` 가리키는 그림이 Figma 노드 id 나 아티팩트 부품 이름 하나가 아니거나, 아티팩트 항목인데 기록이 아티팩트를 가리키지 않는 항목
 */
export function checkRecord(root, record) {
  const expected = [FOUNDATIONS, ...listComponentKeys(root)]
  const recorded = Object.keys(record.entries)
  const result = { missing: [], extra: [], pending: [], stale: [], invalid: [] }
  result.missing = expected.filter((key) => !recorded.includes(key))
  result.extra = recorded.filter((key) => !expected.includes(key))
  for (const key of recorded) {
    const entry = record.entries[key]
    if (!expected.includes(key)) continue
    if (entry === 'pending') {
      result.pending.push(key)
      continue
    }
    if (entry.hash !== hashComponent(root, key)) result.stale.push(key)
    if (!validTarget(record, key, entry)) result.invalid.push(key)
  }
  return result
}

function sortedEntries(entries) {
  const keys = Object.keys(entries).sort((a, b) => (a === FOUNDATIONS ? -1 : b === FOUNDATIONS ? 1 : a.localeCompare(b)))
  return Object.fromEntries(keys.map((key) => [key, entries[key]]))
}

function main() {
  // `import.meta` 는 CLI 로 돌 때만 읽는다. jest 는 이 파일을 CJS 로 바꿔 가져와서 모듈 최상위에서는 못 쓴다.
  const root = join(import.meta.dirname, '..')
  const path = join(root, RECORD_PATH)
  const record = JSON.parse(readFileSync(path, 'utf8'))
  const [command, key, target] = process.argv.slice(2)
  const known = [FOUNDATIONS, ...listComponentKeys(root)]
  const save = () => writeFileSync(path, `${JSON.stringify({ ...record, entries: sortedEntries(record.entries) }, null, 2)}\n`)
  const fail = (message) => {
    console.error(message)
    process.exit(1)
  }

  if (command === 'record') {
    if (!known.includes(key)) fail(`부품 폴더나 ${FOUNDATIONS} 가 아니다: ${key}`)
    const hash = hashComponent(root, key)
    if (NODE_ID.test(target ?? '')) {
      record.entries[key] = { node: target, hash }
    } else if (key === FOUNDATIONS ? target === TOKENS_PART : PART_NAME.test(target ?? '')) {
      if (!ARTIFACT_SLUG.test(record.artifact ?? '')) fail('기록에 앱 디자인 시스템 아티팩트(artifact)가 없다')
      record.entries[key] = { part: target, hash }
    } else {
      fail(`Figma 노드 id(123:45)나 아티팩트 부품 이름(Button, ${FOUNDATIONS} 는 ${TOKENS_PART})이 아니다: ${target}`)
    }
    save()
    console.log(`${key} → ${target} ${hash}`)
  } else if (command === 'remove') {
    if (!(key in record.entries)) fail(`기록에 없다: ${key}`)
    if (known.includes(key)) fail(`폴더가 아직 있다: ${key}`)
    delete record.entries[key]
    save()
    console.log(`${key} 를 뺐다`)
  } else if (command === 'status') {
    const result = checkRecord(root, record)
    console.log(`항목 ${Object.keys(record.entries).length}`)
    for (const [name, keys] of Object.entries(result)) if (keys.length > 0) console.log(`${name}: ${keys.join(', ')}`)
  } else {
    fail('쓰는 법: node scripts/design-record.mjs record <항목> <노드 id | 부품 이름> | remove <항목> | status')
  }
}

if (basename(process.argv[1] ?? '') === 'design-record.mjs') main()
