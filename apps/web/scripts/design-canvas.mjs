// 화면 캔버스에 올릴 웹 파일(웹 화면 묶음 · CSS · 웹 캔버스 화면 · 게임 그림)을 만들고, 캔버스 색인에 웹 페이지를 합치고, 올린 뒤 지금 소스의
// 해시를 웹 기록(`scripts/design-record.json` 의 `screens`)에 적는다. 정책 테스트(`scripts/__tests__/design-canvas.test.mjs`)가 같은 함수로
// 묶음과 캔버스 화면을 본다.
//
// 쓰는 법은 `docs/foundation/design-system/artifacts.md` 의 `웹 화면 캔버스 다시 올리기` 에 있다.
//   node apps/web/scripts/design-canvas.mjs build <폴더>   <폴더>/project/ 에 캔버스에 올릴 웹 파일을 쓴다
//   node apps/web/scripts/design-canvas.mjs merge <지금 canvas.json> <canvas-index.json> <쓸 파일> <list_files 결과>
//                                                    웹 페이지만 바꾼 색인을 쓴다. 올린 뒤의 캔버스 파일이 한도를 넘으면 멈춘다
//   node apps/web/scripts/design-canvas.mjs record         올린 뒤 Canvas 와 정의가 있는 페이지 항목에 지금 소스의 해시를 적는다
//   node apps/web/scripts/design-canvas.mjs status         그 항목 가운데 기록과 다른 것을 보인다
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { basename, dirname, join, relative } from 'node:path'

import { build } from 'esbuild'

import { codeTokens, cssTokens, digest } from '../../../scripts/design-hash.mjs'
import { inlineImageFiles, inlineImagesPlugin, readInlineImages } from '../../../scripts/design-inline-images.mjs'
import {
  GAME_IMAGE,
  LIMITS,
  NODE_ENV,
  baseOptions,
  buildStyles,
  checkInlineSafe,
  downloadGameImages,
  gameDataFixturePlugin,
  isSource,
  nextLinkPlugin,
  publicImagePlugin,
  reactGlobals,
  walk,
} from './design-system.mjs'
import { buildWebTokens } from './design-tokens.mjs'

/** 웹 화면 묶음이 `window` 에 두는 이름. 웹 캔버스 화면이 `MapleWebScreens.CanvasBoard` 로 끼운다 */
export const SCREENS_NAMESPACE = 'MapleWebScreens'

/** 웹 캔버스를 만드는 방법 항목의 이름 */
export const CANVAS = 'Canvas'

/** 페이지 표 · 페이지 정의 · 캔버스 화면의 배치가 있는 폴더(웹 폴더 기준) */
export const CANVAS_DIR = 'design-system/canvas'

/** 웹 페이지 id 와 웹 캔버스 화면 파일의 앞글자. 앱과 한 색인을 쓰므로 이것으로 웹 것을 가른다 */
export const WEB_PREFIX = 'web-'

/** 캔버스가 받는 한도. 파일 수 · 캔버스 화면의 가로 세로(px) · 화면 묶음의 크기(바이트) */
export const CANVAS_LIMITS = { files: 512, board: 8000, bundle: LIMITS.bundle }

/** 캔버스에서 웹 화면 묶음 · CSS 의 자리. 묶음의 한 단계 위(`web/`)에 데모 캐릭터 그림을 둔다(`design-system/demo.ts`) */
const SCREENS_JS = 'web/js/screens.js'
const SCREENS_CSS = 'web/js/screens.css'

/** 앱과 함께 쓰는 게임 그림 폴더. 같은 그림은 파일 이름(sha256)이 같고, 따로 두면 캔버스의 파일 한도를 넘는다 */
const GAME_IMAGES_DIR = 'app/game-images'

/** 캔버스에 설치한 웹 디자인 시스템. 웹 화면 CSS(`web/js/`)에서 두 단계 위가 `project/` 다 */
const DESIGN_SYSTEM_BASE = '../../ds/mapleweb/'

/** 창 · 팝오버 장면을 자르는 화면 한 장의 높이. 캔버스 페이지 정의의 `VIEWPORT_HEIGHT`(`canvas/layout.ts`)와 같다 */
const VIEWPORT_HEIGHT = 1006
/** 좁음 · 중간 폭 장면을 자르는 화면 한 장의 높이. 캔버스 페이지 정의의 `FRAME_SCREENS`(`canvas/layout.ts`)와 같다 */
const FRAME_HEIGHTS = { phone: 844, mid: 1180 }

/** 캔버스 화면이 놓이는 줄 사이와 같은 줄의 캔버스 화면 사이(px) */
const BOARD_SPACING = 200

const ARTIFACT_SLUG = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

const toPosix = (path) => path.split('\\').join('/')

/**
 * 웹 페이지 표. 페이지마다 정의 파일 이름(`file`)과 맡는 `src/app/` 의 파일 · 폴더(`owns`)가 있고, 모든 페이지를 감싸는 배선(`frame`)이 있다
 * @param webRoot 웹 폴더(`apps/web`)
 */
export function readPages(webRoot) {
  return JSON.parse(readFileSync(join(webRoot, CANVAS_DIR, 'pages.json'), 'utf8'))
}

/** `src/app/` 의 소스 파일. `src/app/` 기준 경로이고 테스트는 뺀다 */
export function appFiles(webRoot) {
  const dir = join(webRoot, 'src', 'app')
  return walk(dir, isSource).map((path) => toPosix(relative(dir, path)))
}

function ownedBy(paths, files) {
  return files.filter((file) => paths.some((path) => (path.endsWith('/') ? file.startsWith(path) : file === path)))
}

function resolveSource(from, spec) {
  const base = join(dirname(from), spec)
  return [base, `${base}.tsx`, `${base}.ts`, join(base, 'index.ts'), join(base, 'index.tsx')].find((path) => existsSync(path) && statSync(path).isFile())
}

/**
 * 시작 파일에서 상대 경로 가져오기로 닿는 파일(웹 폴더 기준). 다른 페이지의 배선(`src/app/`)과 다른 페이지 정의로는 들어가지 않는다.
 * 들어가면 모든 창을 띄우는 셸(`web-shell.tsx`)을 거쳐 거의 모든 부품이 닿는다
 */
function reachable(webRoot, starts) {
  const definitions = new Set(Object.values(readPages(webRoot).pages).map((page) => `${CANVAS_DIR}/${page.file}.tsx`))
  const blocked = (rel) => !starts.includes(rel) && (rel.startsWith('src/app/') || definitions.has(rel))
  const seen = new Set()
  const stack = [...starts]
  while (stack.length > 0) {
    const rel = stack.pop()
    if (seen.has(rel) || blocked(rel)) continue
    seen.add(rel)
    const path = join(webRoot, rel)
    if (!/\.tsx?$/.test(path)) continue
    for (const match of readFileSync(path, 'utf8').matchAll(/(?:from|import) '(\.[^']+)'/g)) {
      const target = resolveSource(path, match[1])
      if (target !== undefined) stack.push(toPosix(relative(webRoot, target)))
    }
  }
  return [...seen]
}

const definitionOf = (page) => `${CANVAS_DIR}/${page.file}.tsx`

/**
 * 웹 페이지 항목의 해시가 보는 파일(웹 폴더 기준). 페이지 정의와 맡은 `src/app/` 파일, 그 둘에서 닿는 웹 부품이다
 * @param key 페이지 이름(`Web/today`)
 */
export function pageSources(webRoot, key) {
  const page = readPages(webRoot).pages[key]
  const starts = [
    ...ownedBy(page.owns, appFiles(webRoot)).map((file) => `src/app/${file}`),
    ...(existsSync(join(webRoot, definitionOf(page))) ? [definitionOf(page)] : []),
  ]
  const components = reachable(webRoot, starts).filter((rel) => rel.startsWith('src/components/'))
  return [...new Set([...starts, ...components])].sort()
}

/** `Canvas` 항목의 해시가 보는 파일. 스크립트 · 페이지 정의 밖의 캔버스 파일 · 데모 값과 준비 · 웹 토큰과, 모든 페이지를 감싸는 배선과 거기서 닿는 부품 */
export function canvasSources(webRoot) {
  const pages = readPages(webRoot)
  const definitions = new Set(Object.values(pages.pages).map(definitionOf))
  const support = readdirSync(join(webRoot, CANVAS_DIR))
    .filter((name) => isSource(name) || name === 'pages.json')
    .map((name) => `${CANVAS_DIR}/${name}`)
    .filter((rel) => !definitions.has(rel))
  const design = readdirSync(join(webRoot, 'design-system'))
    .filter(isSource)
    .map((name) => `design-system/${name}`)
  const frame = pages.frame.map((file) => `src/app/${file}`)
  const components = reachable(webRoot, [...support.filter((rel) => rel.endsWith('.tsx') || rel.endsWith('.ts')), ...frame]).filter((rel) =>
    rel.startsWith('src/components/'),
  )
  const scripts = ['scripts/design-canvas.mjs', 'scripts/design-system.mjs', 'scripts/design-tokens.mjs', 'src/app/globals.css', 'tailwind.config.cjs']
  return [...new Set([...scripts, ...support, ...design, ...frame, ...components])].sort()
}

function readTokens(webRoot, files) {
  return files.map((file) => {
    const text = readFileSync(join(webRoot, file), 'utf8')
    if (file.endsWith('.json')) return [file, JSON.stringify(JSON.parse(text))]
    return [file, file.endsWith('.css') ? cssTokens(text) : codeTokens(text, file)]
  })
}

/**
 * 항목의 지금 소스 해시. 다른 페이지가 내보낸 칸을 놓거나 다른 페이지의 `src/app/` 부품으로 그리는 페이지는 그 페이지(`draws`)의 해시도 본다
 */
export function hashScreens(webRoot, key) {
  if (key === CANVAS) return digest(readTokens(webRoot, canvasSources(webRoot)))
  const draws = readPages(webRoot).pages[key].draws ?? []
  return digest([...readTokens(webRoot, pageSources(webRoot, key)), ...draws.map((other) => [`page:${other}`, hashScreens(webRoot, other)])])
}

/**
 * 웹 기록의 `screens` 와 지금 소스의 차이
 * @returns `missing` 기록에 없는 항목 · `extra` 페이지 표에 없는 항목 · `pending` 아직 안 옮긴 항목 · `stale` 올린 뒤 소스가 바뀐 항목 ·
 *   `invalid` 해시 밖의 값이 있거나 캔버스 slug 가 없는 항목
 */
export function checkScreens(webRoot, record) {
  const expected = [CANVAS, ...Object.keys(readPages(webRoot).pages)]
  const entries = record.screens ?? {}
  const recorded = Object.keys(entries)
  const result = { missing: [], extra: [], pending: [], stale: [], invalid: [] }
  result.missing = expected.filter((key) => !recorded.includes(key))
  result.extra = recorded.filter((key) => !expected.includes(key))
  for (const key of recorded.filter((name) => expected.includes(name))) {
    const entry = entries[key]
    if (entry === 'pending') {
      result.pending.push(key)
      continue
    }
    if (entry.hash !== hashScreens(webRoot, key)) result.stale.push(key)
    if (Object.keys(entry).join() !== 'hash' || !ARTIFACT_SLUG.test(record.canvas ?? '')) result.invalid.push(key)
  }
  return result
}

/**
 * 웹 부품의 `useNowMs`(`src/lib/use-now.ts`)를 장면의 시각(`canvas/clock.ts`)으로 돌리는 플러그인. 캔버스 화면은 한 장면이라 남은 시간이
 * 실제 시계를 따라 바뀌면 안 된다
 */
function sceneClockPlugin(webRoot) {
  const target = join(webRoot, 'src', 'lib', 'use-now')
  const clock = join(webRoot, CANVAS_DIR, 'clock.ts')
  return {
    name: 'scene-clock',
    setup(builder) {
      builder.onResolve({ filter: /\/lib\/use-now$/ }, (args) => (join(args.resolveDir, args.path) === target ? { path: clock } : undefined))
    },
  }
}

const canvasEntry = (webRoot) => join(webRoot, CANVAS_DIR, 'index.ts')
const canvasSetup = (webRoot) => join(webRoot, CANVAS_DIR, 'setup.ts')

/**
 * 웹 캔버스 화면 정의를 node 에서 읽을 수 있게 묶어 가져온 것
 * @returns `pages` 웹 캔버스 페이지 · `layout` 캔버스 화면의 크기와 칸 · `renderCell` 칸 하나를 그 테마로 그린 HTML
 */
export async function loadCanvas(webRoot) {
  const cache = join(webRoot, 'node_modules', '.cache', 'design-canvas')
  mkdirSync(cache, { recursive: true })
  const entry = join(cache, 'canvas-entry.tsx')
  writeFileSync(
    entry,
    [
      `import ${JSON.stringify(canvasSetup(webRoot))}`,
      "import { createElement } from 'react'",
      "import { renderToStaticMarkup } from 'react-dom/server'",
      `import { PAGES } from ${JSON.stringify(canvasEntry(webRoot))}`,
      `import { boardLayout } from ${JSON.stringify(join(webRoot, CANVAS_DIR, 'layout.ts'))}`,
      `import { ThemeScope } from ${JSON.stringify(join(webRoot, CANVAS_DIR, 'ThemeScope.tsx'))}`,
      'export const pages = PAGES',
      'export const layout = boardLayout',
      'export function renderCell(cell) { return renderToStaticMarkup(createElement(ThemeScope, { theme: cell.theme }, cell.render())) }',
      '',
    ].join('\n'),
  )
  const outfile = join(cache, `canvas-${process.pid}-${Date.now()}.cjs`)
  await build({
    entryPoints: [entry],
    bundle: true,
    format: 'cjs',
    platform: 'node',
    target: 'node22',
    jsx: 'automatic',
    absWorkingDir: webRoot,
    define: NODE_ENV,
    logLevel: 'error',
    outfile,
    // node 에서는 패키지의 CJS 판을 먼저 골라, CJS 판이 밖에 둔 react 를 require 하다 멈춘다(lucide-react)
    mainFields: ['module', 'main'],
    // React 는 하나만 있어야 훅이 돈다. 웹의 node_modules 에서 찾게 밖에 둔다
    external: ['react', 'react/*', 'react-dom', 'react-dom/*'],
    plugins: [sceneClockPlugin(webRoot), gameDataFixturePlugin(webRoot), publicImagePlugin(webRoot), nextLinkPlugin(webRoot)],
  })
  try {
    // jest 는 `file://` 동적 가져오기를 따라가지 못해서 node 의 require 로 읽는다
    return createRequire(outfile)(outfile)
  } finally {
    rmSync(outfile, { force: true })
  }
}

/**
 * 웹 캔버스 화면 부품을 묶은 `web/js/screens.js`. 웹 부품을 함께 묶어 웹 디자인 시스템 묶음 없이 혼자 돈다. React 는 캔버스가 실은 것을 쓴다
 * @param inlineImages 묶음에 넣을 그림(파일 이름 → data URI)
 * @returns `text` 묶음의 글 · `inputs` 묶음에 든 파일(웹 폴더 기준)
 */
export async function buildScreensBundle(webRoot, inlineImages = {}) {
  const entry = [`import ${JSON.stringify(canvasSetup(webRoot))}`, `export { CanvasBoard } from ${JSON.stringify(canvasEntry(webRoot))}`].join('\n')
  const result = await build({
    ...baseOptions(webRoot),
    stdin: { contents: entry, resolveDir: webRoot, sourcefile: 'canvas-entry.ts', loader: 'ts' },
    globalName: SCREENS_NAMESPACE,
    minify: true,
    metafile: true,
    plugins: [reactGlobals, sceneClockPlugin(webRoot), nextLinkPlugin(webRoot), gameDataFixturePlugin(webRoot), publicImagePlugin(webRoot), inlineImagesPlugin(inlineImages)],
  })
  const text = result.outputFiles[0].text
  checkInlineSafe(text, 'screens.js')
  return { text, inputs: Object.keys(result.metafile.inputs) }
}

/**
 * 웹 화면 CSS(`web/js/screens.css`). 웹 빌드와 같은 CSS 에서 `:root` 블록과 다크 블록을 칸 상자(`.canvas-theme`)에도 걸고, 웹 글꼴
 * (Pretendard 가변 · Kalam)과 캔버스 화면의 바탕 · 이름 줄을 더한다. 캔버스는 `:root` 의 `data-theme` 을 읽지 않고 설치한 디자인 시스템의 글꼴을 화면에 싣지 않는다
 */
export async function buildScreensStyles(webRoot) {
  const css = (await buildStyles(webRoot))
    .replaceAll(':root,:host{', ':root,:host,.canvas-theme{')
    .replaceAll(':root{', ':root,.canvas-theme{')
    .replaceAll(':root[data-theme=dark]{', ':root[data-theme=dark],.canvas-theme[data-theme=dark]{')
    // 칸 문서는 캔버스 화면만큼 높다. 창 높이로 세는 값은 칸 상자가 다는 화면 한 장의 높이로 센다. 선언 블록 안만 바꾼다. 선택자의
    // 클래스 이름(`.h-\[82dvh\]`)까지 바꾸면 규칙이 부품에 걸리지 않는다
    .replace(/\{[^{}]*\}/g, (block) => block.replace(/(\d+(?:\.\d+)?)dvh/g, 'calc(var(--canvas-vh)*$1)'))
  const faces = buildWebTokens({ webRoot, synced: '' }).type.fonts.map(
    (font) =>
      `@font-face{font-family:"${font.family}";font-style:${font.style};font-weight:${font.weight};font-display:block;src:url("${DESIGN_SYSTEM_BASE}${font.file}")}`,
  )
  const board = [
    '.canvas-board{font-family:"Pretendard Variable",sans-serif;background:#f4f4f5}',
    '.canvas-label{margin:0;font-size:13px;line-height:20px;color:#52525b;white-space:nowrap}',
    // 캔버스에는 창이 없다. 창 높이에서 센 본문 최소 높이를 걷고 Figma 의 페이지 프레임처럼 내용 높이로 그린다
    '.canvas-page [data-frame-column]{min-height:0}',
    // 떠 있는 단추가 있으면 웹은 문서 끝에 여백을 둔다. 캔버스에서는 칸 하나가 문서라 페이지 상자가 그 여백을 든다. 튜토리얼 데모는 데모 페이지가 든다
    'body{padding-bottom:0!important}',
    '.canvas-page:has([data-fab]:not([data-tutorial-demo] *)){padding-bottom:92px}',
    '.canvas-page:has([data-fab=upper]:not([data-tutorial-demo] *)){padding-bottom:160px}',
    // 화면 한 장(1440×1006. 좁음 390×844 · 중간 820×1180)의 1%. 창 · 팝오버 장면을 자르는 높이다
    `.canvas-theme{--canvas-vh:${VIEWPORT_HEIGHT / 100}px}`,
    ...Object.entries(FRAME_HEIGHTS).map(([frame, height]) => `.canvas-theme[data-frame=${frame}]{--canvas-vh:${height / 100}px}`),
  ]
  return [...faces, ...board, css].join('\n')
}

/** 웹 캔버스 화면 하나의 `.dc.html`. 웹 화면 CSS · 묶음을 싣고 캔버스 화면 부품 하나를 끼운다 */
function artboardHtml(board, size) {
  return [
    '<!doctype html>',
    '<html lang="ko">',
    '<head>',
    '<meta charset="utf-8">',
    `<title>${board.title}</title>`,
    '<script src="./support.js"></script>',
    `<link rel="stylesheet" href="${SCREENS_CSS}">`,
    `<script src="${SCREENS_JS}"></script>`,
    '</head>',
    '<body>',
    '<x-dc>',
    '<helmet>',
    '<style>',
    'body{margin:0}',
    '</style>',
    '</helmet>',
    `<x-import component-from-global-scope="${SCREENS_NAMESPACE}.CanvasBoard" board="${board.id}" style="width: ${size.width}px; height: ${size.height}px"></x-import>`,
    '</x-dc>',
    `<script type="text/x-dc" data-dc-script data-props='${JSON.stringify({ $preview: { width: size.width, height: size.height } })}'>`,
    'class Component extends DCLogic {}',
    '</script>',
    '</body>',
    '</html>',
    '',
  ].join('\n')
}

/**
 * 캔버스 색인(`canvas.json`)에 넣을 웹 페이지 · 캔버스 화면과, 캔버스 화면마다의 `.dc.html`. 페이지 안에서 줄마다 왼쪽부터 놓고, 줄은 위 줄의
 * 가장 높은 캔버스 화면 아래에 놓는다
 * @returns `index` 색인의 `pages` · `boards` · `order` · `artboards` 파일 이름 → 글
 */
export function buildCanvasFiles(loaded) {
  const pages = loaded.pages.map((page, index) => ({ id: `${WEB_PREFIX}page-${index + 1}`, name: page.name }))
  const boards = {}
  const order = []
  const artboards = {}
  loaded.pages.forEach((page, index) => {
    let y = 0
    for (const row of page.rows) {
      let x = 0
      let height = 0
      for (const board of row) {
        const size = loaded.layout(board)
        const path = `${board.id}.dc.html`
        boards[path] = { x, y, w: size.width, h: size.height, title: board.title, page: pages[index].id }
        order.push(path)
        artboards[path] = artboardHtml(board, size)
        x += size.width + BOARD_SPACING
        height = Math.max(height, size.height)
      }
      y += height + BOARD_SPACING
    }
  })
  return { index: { pages, boards, order }, artboards }
}

/**
 * 지금 캔버스 색인에서 웹 페이지 · 캔버스 화면만 `build` 가 쓴 것으로 바꾼 색인. 앱 것과 나머지 키(제목 · 설치한 디자인 시스템)는 남기고 웹
 * 것을 뒤에 둔다. 통째로 바꾸면 앱 페이지가 캔버스에서 사라진다
 * @param current 지금 캔버스의 `canvas.json`
 * @param index `build` 가 쓴 `canvas-index.json`
 */
export function mergeIndex(current, index) {
  const isApp = (key) => !key.startsWith(WEB_PREFIX)
  return {
    ...current,
    pages: [...(current.pages ?? []).filter((page) => isApp(page.id)), ...index.pages],
    boards: { ...Object.fromEntries(Object.entries(current.boards ?? {}).filter(([path]) => isApp(path))), ...index.boards },
    order: [...(current.order ?? []).filter(isApp), ...index.order],
  }
}

/**
 * 웹 파일을 올린 뒤 캔버스가 가질 파일 수. 지금 파일에서 `build` 가 다시 쓰는 웹 파일(웹 캔버스 화면 · `web/js/`)을 걷고 이번에 쓴 파일을
 * 더한다. 게임 그림은 앱과 함께 쓰는 폴더라 같은 이름이면 하나로 센다
 * @param current 캔버스의 지금 파일(`project/` 아래 경로)
 * @param built `build` 가 `<폴더>/project/` 에 쓴 파일(같은 꼴의 경로)
 */
export function canvasFileCount(current, built) {
  const rebuilt = (path) => path.startsWith(WEB_PREFIX) || path.startsWith(`${dirname(SCREENS_JS)}/`)
  return new Set([...current.filter((path) => !rebuilt(path)), ...built]).size
}

/**
 * 아티팩트 MCP `list_files` 결과에서 캔버스의 파일(`project/` 아래 경로). 결과는 안내 줄 뒤에 JSON 한 줄이고, 캔버스 실행 파일(`of_type`)은
 * 캔버스의 파일이 아니라 뺀다
 */
function canvasFilesOf(text) {
  const line = text.split('\n').find((each) => each.startsWith('{'))
  if (line === undefined) throw new Error('list_files 결과에 파일 목록이 없다')
  return JSON.parse(line)
    .files.filter((file) => file.of_type !== true && file.path.startsWith('project/'))
    .map((file) => file.path.slice('project/'.length))
}

/**
 * 칸을 모두 HTML 로 그려 칸이 쓰는 서버 그림 파일을 모은다. 누르거나 초점을 준 뒤에야 서는 그림은 장면이 적은 주소(`images`)에서 모은다
 * @returns 그림 파일 이름(`<sha256>.webp`) 목록
 */
export function canvasGameImages(loaded) {
  const files = new Set()
  for (const board of loaded.pages.flatMap((page) => page.rows.flat())) {
    for (const cell of loaded.layout(board).cells) {
      for (const match of loaded.renderCell(cell).matchAll(GAME_IMAGE)) files.add(match[1])
    }
    for (const src of board.items.flatMap((item) => item.images ?? [])) {
      for (const match of src.matchAll(GAME_IMAGE)) files.add(match[1])
    }
  }
  return [...files].sort()
}

function write(path, text) {
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, text)
}

/**
 * `<out>/project/` 에 캔버스에 올릴 웹 파일을 쓰고, 색인에 넣을 웹 페이지 · 캔버스 화면을 `<out>/canvas-index.json` 에 쓴다. 게임 그림은
 * `<out>/game-images-cache/` 에 받아 두고 다시 받지 않는다. 타일 그림과 작은 그림은 파일로 쓰지 않고 묶음에 넣는다
 */
async function buildAll(webRoot, out) {
  const project = join(out, 'project')
  rmSync(join(project, 'web', 'js'), { recursive: true, force: true })
  rmSync(join(project, GAME_IMAGES_DIR), { recursive: true, force: true })
  const loaded = await loadCanvas(webRoot)
  const images = canvasGameImages(loaded)
  const cache = join(out, 'game-images-cache')
  await downloadGameImages(images, cache)
  const inline = inlineImageFiles(join(webRoot, '..', '..'))
  const bundle = await buildScreensBundle(webRoot, readInlineImages(images.filter((file) => inline.has(file)), cache))
  if (bundle.text.length > CANVAS_LIMITS.bundle) throw new Error(`screens.js 가 ${bundle.text.length} 바이트로 캔버스 한도를 넘는다`)
  write(join(project, SCREENS_JS), bundle.text)
  write(join(project, SCREENS_CSS), await buildScreensStyles(webRoot))
  const { index, artboards } = buildCanvasFiles(loaded)
  for (const [path, html] of Object.entries(artboards)) write(join(project, path), html)
  write(join(out, 'canvas-index.json'), `${JSON.stringify(index, null, 2)}\n`)
  const files = images.filter((file) => !inline.has(file))
  for (const file of files) {
    mkdirSync(join(project, GAME_IMAGES_DIR), { recursive: true })
    copyFileSync(join(cache, file), join(project, GAME_IMAGES_DIR, file))
  }
  return { boards: Object.keys(artboards).length, images: files.length, inline: images.length - files.length }
}

/** 이 스크립트가 적는 항목. Canvas 와 정의가 있는 페이지 */
function ownedKeys(webRoot) {
  const pages = readPages(webRoot).pages
  return [CANVAS, ...Object.keys(pages).filter((name) => existsSync(join(webRoot, definitionOf(pages[name]))))]
}

const RECORD_PATH = join('scripts', 'design-record.json')

const MERGE_USAGE = 'merge <지금 canvas.json> <canvas-index.json> <쓸 파일> <list_files 결과>'

async function main() {
  // `import.meta` 는 CLI 로 돌 때만 읽는다. jest 는 이 파일을 CJS 로 바꿔 가져와서 모듈 최상위에서는 못 쓴다.
  const webRoot = join(import.meta.dirname, '..')
  const recordPath = join(webRoot, RECORD_PATH)
  const [command, arg, ...rest] = process.argv.slice(2)
  if (command === 'build') {
    if (!arg) throw new Error('쓰는 법: node apps/web/scripts/design-canvas.mjs build <폴더>')
    const result = await buildAll(webRoot, arg)
    console.log(`웹 캔버스 화면 ${result.boards} · 게임 그림 ${result.images} · 묶음에 넣은 그림 ${result.inline} → ${join(arg, 'project')}`)
  } else if (command === 'merge') {
    const [indexPath, outPath, filesPath] = rest
    if (!arg || !indexPath || !outPath || !filesPath) throw new Error(`쓰는 법: node apps/web/scripts/design-canvas.mjs ${MERGE_USAGE}`)
    const project = join(dirname(indexPath), 'project')
    const files = canvasFileCount(
      canvasFilesOf(readFileSync(filesPath, 'utf8')),
      walk(project, () => true).map((path) => relative(project, path)),
    )
    if (files > CANVAS_LIMITS.files) throw new Error(`올리면 캔버스 파일이 ${files}개로 한도 ${CANVAS_LIMITS.files}개를 넘는다`)
    const merged = mergeIndex(JSON.parse(readFileSync(arg, 'utf8')), JSON.parse(readFileSync(indexPath, 'utf8')))
    write(outPath, `${JSON.stringify(merged, null, 2)}\n`)
    console.log(`페이지 ${merged.pages.length} · 캔버스 화면 ${merged.order.length} · 캔버스 파일 ${files}/${CANVAS_LIMITS.files} → ${outPath}`)
  } else if (command === 'record') {
    const record = JSON.parse(readFileSync(recordPath, 'utf8'))
    const keys = ownedKeys(webRoot)
    const screens = Object.fromEntries(
      [CANVAS, ...Object.keys(readPages(webRoot).pages)].map((key) => [key, keys.includes(key) ? { hash: hashScreens(webRoot, key) } : 'pending']),
    )
    writeFileSync(recordPath, `${JSON.stringify({ ...record, screens }, null, 2)}\n`)
    console.log(`항목 ${keys.length}개를 적었다: ${keys.join(', ')}`)
  } else if (command === 'status') {
    const changed = Object.entries(checkScreens(webRoot, JSON.parse(readFileSync(recordPath, 'utf8')))).filter(([, keys]) => keys.length > 0)
    for (const [kind, keys] of changed) console.log(`${kind}: ${keys.join(', ')}`)
    if (changed.length === 0) console.log('올린 뒤 바뀐 항목이 없다')
  } else {
    throw new Error(`쓰는 법: node apps/web/scripts/design-canvas.mjs build <폴더> | ${MERGE_USAGE} | record | status`)
  }
}

if (basename(process.argv[1] ?? '') === 'design-canvas.mjs') {
  main().catch((error) => {
    console.error(error.message)
    process.exit(1)
  })
}
