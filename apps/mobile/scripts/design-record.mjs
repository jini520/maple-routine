// 부품과 토큰의 그림(앱 디자인 시스템 아티팩트의 부품)을 어느 소스에 맞췄는지 적는 기록(`scripts/design-record.json`)을 다룬다.
// 부품 폴더 · 토큰 파일 · 묶는 방법의 해시를 계산하고, 정책 테스트(`scripts/__tests__/design-record.test.mjs`)가 같은 함수로 지금 소스와 기록을 견준다.
//
// 어느 폴더에서 돌려도 이 파일 기준으로 앱 폴더를 잡는다. 쓰는 법은 `docs/foundation/design-system/artifacts.md` 의 `코드와 맞추기` 에 있다.
//   node scripts/design-record.mjs record atoms/Button Button     아티팩트의 부품에 맞췄다. Foundations 는 tokens, Bundle 은 bundle
//   node scripts/design-record.mjs remove molecules/OldPart
//   node scripts/design-record.mjs status
//
// 화면 캔버스의 항목(`screens`)은 `design-canvas.mjs record` 가 적는다. 페이지마다 그 페이지가 맡은 앱 화면 파일 · 화면 판 · 페이지 정의의
// 해시이고, `Canvas` 는 캔버스를 만드는 방법의 해시다.
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { basename, join, relative } from 'node:path'

import { codeTokens, cssTokens, digest } from '../../../scripts/design-hash.mjs'

/** 토큰 세 파일을 묶은 항목의 이름 */
export const FOUNDATIONS = 'Foundations'

/** 앱 디자인 시스템의 묶는 방법 항목의 이름. 묶음 · CSS · 카드 문서를 만드는 파일을 묶는다 */
export const BUNDLE = 'Bundle'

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
  'organisms/HologramSheen': ['../../packages/tokens/aurora.ts'],
  'organisms/ValuableDropMark': ['../../packages/tokens/aurora.ts'],
  'molecules/TimeWheel': ['../../packages/core/lib/time-wheel-values.ts'],
  'molecules/DonutRing': ['../../packages/core/lib/donut-paths.ts'],
}

/** 묶는 방법 항목이 보는 앱 폴더 기준 파일. `design-system/` 바로 아래 파일(카드 틀)과 `shims/` 는 따로 모은다 */
const BUNDLE_FILES = ['scripts/design-system.mjs', 'tailwind.config.js', 'global.css']

/** 앱 부품의 브라우저 판 · 카드 · RN 모듈의 DOM 대체 파일이 있는 폴더. 앱 폴더 기준 */
export const DESIGN_DIR = 'design-system'

const RECORD_PATH = join('scripts', 'design-record.json')

/** 화면 캔버스를 만드는 방법 항목의 이름. 스크립트 · 장면 틀 · 화면 묶음에 함께 드는 브라우저 판과 묶는 방법을 묶는다 */
export const CANVAS = 'Canvas'

/** 화면 판이 있는 폴더. 앱 폴더 기준이고, 그 아래 경로는 `src/app/` 의 경로와 같다 */
export const SCREENS_DIR = 'design-system/screens'

/** 캔버스 화면의 틀 · 페이지 정의 · 페이지 표가 있는 폴더. 앱 폴더 기준 */
export const CANVAS_DIR = 'design-system/canvas'

/** 디자인 시스템 아티팩트의 부품 이름. 아티팩트가 `components/<이름>` 폴더로 쓰는 JS 식별자다 */
const PART_NAME = /^[A-Z][A-Za-z0-9]*$/

/** Foundations 가 아티팩트에서 가리키는 것. 토큰은 부품이 아니라 아티팩트의 `tokens.json` 이다 */
const TOKENS_PART = 'tokens'

/** Bundle 이 아티팩트에서 가리키는 것. 아티팩트의 `components/bundle.js` 다 */
const BUNDLE_PART = 'bundle'

/** 부품이 아닌 항목이 아티팩트에서 가리키는 이름 */
const FIXED_PARTS = { [FOUNDATIONS]: TOKENS_PART, [BUNDLE]: BUNDLE_PART }

const ARTIFACT_SLUG = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

/** 항목이 가리키는 그림이 제 형식인지. 아티팩트 부품 이름과 해시만 갖고, 기록이 아티팩트를 가리킨다 */
function validTarget(record, key, entry) {
  if (Object.keys(entry).sort().join() !== 'hash,part') return false
  if (!ARTIFACT_SLUG.test(record.artifact ?? '')) return false
  return validPart(key, entry.part)
}

/** 항목이 아티팩트에서 가리킬 수 있는 이름인지. Foundations · Bundle 은 정해진 이름 하나다 */
function validPart(key, part) {
  return key in FIXED_PARTS ? part === FIXED_PARTS[key] : PART_NAME.test(part ?? '')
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

/** 앱 폴더 기준 경로들을 해시에 넣을 꼴로 읽는다. 주석과 공백을 걷고, json 은 값만 본다 */
function readTokens(root, files) {
  return files.map((file) => {
    const text = readFileSync(join(root, file), 'utf8')
    if (file.endsWith('.json')) return [file, JSON.stringify(JSON.parse(text))]
    return [file, file.endsWith('.css') ? cssTokens(text) : codeTokens(text, file)]
  })
}

/** 묶는 방법 항목의 파일. 스크립트 · Tailwind 설정 · 진입 CSS 와 `design-system/` 바로 아래 파일(DOM 상자의 CSS 포함) · `shims/` 의 파일 */
function bundleFiles(root) {
  const dir = join(root, DESIGN_DIR)
  if (!existsSync(dir)) return BUNDLE_FILES
  const top = readdirSync(dir)
    .filter((name) => /\.(tsx?|css)$/.test(name))
    .map((name) => `${DESIGN_DIR}/${name}`)
  const shims = existsSync(join(dir, 'shims')) ? sourceFiles(join(dir, 'shims')).map((path) => relative(root, path).split('\\').join('/')) : []
  return [...BUNDLE_FILES, ...[...top, ...shims].sort()]
}

/** 부품 폴더의 브라우저 판과 카드 가운데 있는 것. 앱 폴더 기준 경로 */
function designFiles(root, key) {
  return ['parts', 'previews'].map((kind) => `${DESIGN_DIR}/${kind}/${key}.tsx`).filter((file) => existsSync(join(root, file)))
}

/** 항목(부품 폴더 · Foundations · Bundle)의 지금 소스 해시. 부품 폴더는 앱 디자인 시스템의 브라우저 판과 카드도 센다 */
export function hashComponent(root, key) {
  if (key === FOUNDATIONS) return digest(readTokens(root, FOUNDATION_FILES))
  if (key === BUNDLE) return digest(readTokens(root, bundleFiles(root)))
  const dir = join(root, 'src', 'components', key)
  const files = sourceFiles(dir)
    .map((path) => relative(dir, path).split('\\').join('/'))
    .sort()
  const shared = SHARED_FILES[key] ?? []
  return digest([
    ...files.map((file) => [file, codeTokens(readFileSync(join(dir, file), 'utf8'), file)]),
    ...readTokens(root, [...shared, ...designFiles(root, key)]),
  ])
}

/**
 * 기록과 지금 소스의 차이
 * @returns `missing` 기록에 없는 항목 · `extra` 폴더가 없는 항목 · `pending` 그림에 아직 안 옮긴 항목 · `stale` 맞춘 뒤 소스가 바뀐 항목 ·
 *   `invalid` 가리키는 그림이 아티팩트 부품 이름 하나가 아니거나, 기록이 아티팩트를 가리키지 않는 항목
 */
export function checkRecord(root, record) {
  const expected = recordKeys(root)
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

/** 기록에 있어야 하는 항목. Foundations · Bundle 과 부품 폴더 */
export function recordKeys(root) {
  return [FOUNDATIONS, BUNDLE, ...listComponentKeys(root)]
}

/** 항목들을 적는 차례. Foundations · Bundle 다음에 부품 폴더 */
export function sortedEntries(entries) {
  const fixed = Object.keys(FIXED_PARTS)
  const rank = (key) => (fixed.includes(key) ? fixed.indexOf(key) : fixed.length)
  const keys = Object.keys(entries).sort((a, b) => rank(a) - rank(b) || a.localeCompare(b))
  return Object.fromEntries(keys.map((key) => [key, entries[key]]))
}

/**
 * 화면 캔버스의 페이지 표(`design-system/canvas/pages.json`). 페이지마다 페이지 정의 파일 이름(`file`), 맡은 앱 화면 경로(`owns`), 다른
 * 페이지가 맡았지만 이 페이지도 그리는 파일(`uses`), 그리는 값을 정하는 `src/app/` 밖 파일(`reads`, `src/` 기준 경로), 칸을 가져와 놓는
 * 다른 페이지(`draws`)가 있고, 그리지 않는 파일과 그 까닭(`unowned`)이 있다
 */
export function readPages(root) {
  return JSON.parse(readFileSync(join(root, CANVAS_DIR, 'pages.json'), 'utf8'))
}

/** `src/app/` 의 소스 파일. `src/app/` 기준 경로이고 테스트는 뺀다 */
export function appScreenFiles(root) {
  const dir = join(root, 'src', 'app')
  return sourceFiles(dir)
    .map((path) => relative(dir, path).split('\\').join('/'))
    .sort()
}

/** 맡은 경로(`today/` 는 폴더, 나머지는 파일)에 드는 파일 */
function ownedBy(owns, files) {
  return files.filter((file) => owns.some((own) => (own.endsWith('/') ? file.startsWith(own) : file === own)))
}

/** 화면 판 파일. `design-system/screens/` 기준 경로 */
export function screenFiles(root) {
  const dir = join(root, SCREENS_DIR)
  if (!existsSync(dir)) return []
  return sourceFiles(dir)
    .map((path) => relative(dir, path).split('\\').join('/'))
    .sort()
}

/** 페이지 정의 파일 이름(확장자 없이). 페이지 표의 `file` 이고, 정의가 있는 페이지만 캔버스에 그린다 */
function definitionNames(pages) {
  return Object.values(pages.pages).map((page) => page.file)
}

/** 캔버스를 만드는 방법 항목이 보는 파일. 앱 폴더 기준 */
function canvasFiles(root, pages) {
  const definitions = new Set(definitionNames(pages).map((name) => `${name}.tsx`))
  const frame = readdirSync(join(root, CANVAS_DIR))
    .filter((name) => /\.(tsx?|json)$/.test(name) && !definitions.has(name))
    .map((name) => `${CANVAS_DIR}/${name}`)
  const parts = sourceFiles(join(root, DESIGN_DIR, 'parts')).map((path) => relative(root, path).split('\\').join('/'))
  return ['scripts/design-canvas.mjs', ...frame.sort(), ...bundleFiles(root), ...parts.sort()]
}

/**
 * 화면 항목(`Canvas` · 페이지 이름)의 지금 소스 해시. 페이지는 맡거나 쓰는 앱 화면 파일과 같은 경로의 화면 판, 읽는 `src/app/` 밖 파일,
 * 페이지 정의와, 칸을 놓는 다른 페이지의 해시를 본다. `Canvas` 는 스크립트 · 장면 틀 · 페이지 표와, 화면 묶음이 함께 묶는 브라우저 판 · 묶는 방법을 본다
 */
export function hashScreens(root, key) {
  const pages = readPages(root)
  if (key === CANVAS) return digest(readTokens(root, canvasFiles(root, pages)))
  const page = pages.pages[key]
  const paths = [...page.owns, ...(page.uses ?? [])]
  const owned = ownedBy(paths, appScreenFiles(root))
  const screens = ownedBy(paths, screenFiles(root))
  const definition = `${CANVAS_DIR}/${page.file}.tsx`
  return digest([
    ...readTokens(root, [
      ...owned.map((file) => `src/app/${file}`),
      ...screens.map((file) => `${SCREENS_DIR}/${file}`),
      ...(page.reads ?? []).map((file) => `src/${file}`),
      ...(existsSync(join(root, definition)) ? [definition] : []),
    ]),
    ...(page.draws ?? []).map((other) => [`page:${other}`, hashScreens(root, other)]),
  ])
}

/** 화면 기록에 있어야 하는 항목. `Canvas` 와 페이지 표의 페이지 */
export function screenRecordKeys(root) {
  return [CANVAS, ...Object.keys(readPages(root).pages)]
}

/**
 * 화면 기록(`record.screens`)과 지금 소스의 차이. `checkRecord` 와 같은 꼴이고, `invalid` 는 해시 하나가 아닌 항목이나 기록이 캔버스를
 * 가리키지 않을 때의 항목이다
 */
export function checkScreens(root, record) {
  const expected = screenRecordKeys(root)
  const entries = record.screens ?? {}
  const recorded = Object.keys(entries)
  const result = { missing: [], extra: [], pending: [], stale: [], invalid: [] }
  result.missing = expected.filter((key) => !recorded.includes(key))
  result.extra = recorded.filter((key) => !expected.includes(key))
  for (const key of recorded) {
    const entry = entries[key]
    if (!expected.includes(key)) continue
    if (entry === 'pending') {
      result.pending.push(key)
      continue
    }
    if (entry.hash !== hashScreens(root, key)) result.stale.push(key)
    if (Object.keys(entry).join() !== 'hash' || !ARTIFACT_SLUG.test(record.canvas ?? '')) result.invalid.push(key)
  }
  return result
}

function main() {
  // `import.meta` 는 CLI 로 돌 때만 읽는다. jest 는 이 파일을 CJS 로 바꿔 가져와서 모듈 최상위에서는 못 쓴다.
  const root = join(import.meta.dirname, '..')
  const path = join(root, RECORD_PATH)
  const record = JSON.parse(readFileSync(path, 'utf8'))
  const [command, key, target] = process.argv.slice(2)
  const known = recordKeys(root)
  const save = () => writeFileSync(path, `${JSON.stringify({ ...record, entries: sortedEntries(record.entries) }, null, 2)}\n`)
  const fail = (message) => {
    console.error(message)
    process.exit(1)
  }

  if (command === 'record') {
    if (!known.includes(key)) fail(`부품 폴더나 ${FOUNDATIONS} · ${BUNDLE} 가 아니다: ${key}`)
    const hash = hashComponent(root, key)
    if (!validPart(key, target)) fail(`아티팩트 부품 이름(Button, ${FOUNDATIONS} 는 ${TOKENS_PART}, ${BUNDLE} 는 ${BUNDLE_PART})이 아니다: ${target}`)
    if (!ARTIFACT_SLUG.test(record.artifact ?? '')) fail('기록에 앱 디자인 시스템 아티팩트(artifact)가 없다')
    record.entries[key] = { part: target, hash }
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
    fail('쓰는 법: node scripts/design-record.mjs record <항목> <부품 이름> | remove <항목> | status')
  }
}

if (basename(process.argv[1] ?? '') === 'design-record.mjs') main()
