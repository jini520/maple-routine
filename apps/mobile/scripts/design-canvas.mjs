// 화면 캔버스에 올릴 파일(화면 묶음 · CSS · 캔버스 색인 · 캔버스 화면 · 게임 그림)을 만들고, 올린 뒤 지금 소스의 해시를 기록
// (`scripts/design-record.json` 의 `screens`)에 적는다. 정책 테스트(`scripts/__tests__/design-canvas.test.mjs`)가 같은 함수로 묶음과 캔버스 화면을 본다.
//
// 쓰는 법은 `docs/foundation/design-system/artifacts.md` 의 `화면 캔버스 다시 올리기` 에 있다.
//   node apps/mobile/scripts/design-canvas.mjs build <폴더>   <폴더>/project/ 에 캔버스에 올릴 파일을 쓴다
//   node apps/mobile/scripts/design-canvas.mjs merge <지금 canvas.json> <canvas-index.json> <쓸 파일>   앱 페이지만 바꾼 색인을 쓴다
//   node apps/mobile/scripts/design-canvas.mjs record         올린 뒤 Canvas 와 정의가 있는 페이지 항목에 지금 소스의 해시를 적는다
//   node apps/mobile/scripts/design-canvas.mjs status         그 항목 가운데 기록과 다른 것을 보인다
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { basename, dirname, join } from 'node:path'

import { build } from 'esbuild'

import { inlineImageFiles, inlineImagesPlugin, readInlineImages } from '../../../scripts/design-inline-images.mjs'
import { CANVAS, CANVAS_DIR, SCREENS_DIR, checkScreens, hashScreens, readPages, screenFiles } from './design-record.mjs'
import {
  GAME_IMAGE,
  IMAGE_LOADERS,
  LIMITS,
  NODE_ENV,
  baseOptions,
  buildStyles,
  checkInlineSafe,
  downloadGameImages,
  gameDataFixturePlugin,
  reactGlobals,
  setupPath,
  shimPlugin,
} from './design-system.mjs'

/** 화면 묶음이 `window` 에 두는 이름. 캔버스 화면이 `MapleAppScreens.CanvasBoard` 로 끼운다 */
export const SCREENS_NAMESPACE = 'MapleAppScreens'

/** 캔버스가 받는 한도. 파일 수 · 캔버스 화면의 가로 세로(px) · 화면 묶음의 크기(바이트) */
export const CANVAS_LIMITS = { files: 512, board: 8000, bundle: LIMITS.bundle }

/** 캔버스에서 화면 묶음 · CSS 의 자리. 묶음의 한 단계 위(`app/`)에 게임 그림과 데모 캐릭터 그림을 둔다(`design-system/demo.ts`) */
const SCREENS_JS = 'app/js/screens.js'
const SCREENS_CSS = 'app/js/screens.css'

/** 캔버스에 설치한 앱 디자인 시스템의 글꼴 파일. 화면 CSS(`app/js/`)에서 두 단계 위가 `project/` 다 */
const FONT_FILES = { 400: 'Pretendard-Regular.ttf', 600: 'Pretendard-SemiBold.ttf', 700: 'Pretendard-Bold.ttf' }
const FONT_BASE = '../../ds/mapleapp/fonts/'

/** 캔버스 화면이 놓이는 줄 사이와 같은 줄의 캔버스 화면 사이(px) */
const BOARD_SPACING = 200

const canvasEntry = (root) => join(root, CANVAS_DIR, 'index.ts')

/**
 * 캔버스 화면 정의와 화면 판을 node 에서 읽을 수 있게 묶어 가져온 것
 * @returns `pages` 캔버스 페이지 · `layout` 캔버스 화면의 크기와 칸 · `renderCell` 칸 하나를 그 테마로 그린 HTML · `screenExports` 화면 판 →
 *   내보내는 이름
 */
export async function loadCanvas(root) {
  const screens = screenFiles(root)
  const cache = join(root, 'node_modules', '.cache', 'design-canvas')
  mkdirSync(cache, { recursive: true })
  const entry = join(cache, 'canvas-entry.tsx')
  writeFileSync(
    entry,
    [
      `import ${JSON.stringify(setupPath(root))}`,
      "import { createElement } from 'react'",
      "import { renderToStaticMarkup } from 'react-dom/server'",
      `import { PAGES } from ${JSON.stringify(canvasEntry(root))}`,
      `import { boardLayout } from ${JSON.stringify(join(root, CANVAS_DIR, 'layout.ts'))}`,
      `import { ThemeScope } from ${JSON.stringify(join(root, CANVAS_DIR, 'ThemeScope.tsx'))}`,
      ...screens.map((file, i) => `import * as s${i} from ${JSON.stringify(join(root, SCREENS_DIR, file))}`),
      'export const pages = PAGES',
      'export const layout = boardLayout',
      'export function renderCell(cell) { return renderToStaticMarkup(createElement(ThemeScope, { theme: cell.theme }, cell.render())) }',
      `export const screenExports = { ${screens.map((file, i) => `${JSON.stringify(file)}: Object.keys(s${i}).sort()`).join(', ')} }`,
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
    absWorkingDir: root,
    define: NODE_ENV,
    logLevel: 'error',
    outfile,
    // React 는 하나만 있어야 훅이 돈다. 앱의 node_modules 에서 찾게 밖에 둔다
    external: ['react', 'react/*', 'react-dom', 'react-dom/*'],
    loader: IMAGE_LOADERS,
    plugins: [shimPlugin(root), gameDataFixturePlugin(root)],
  })
  try {
    // jest 는 `file://` 동적 가져오기를 따라가지 못해서 node 의 require 로 읽는다
    return createRequire(outfile)(outfile)
  } finally {
    rmSync(outfile, { force: true })
  }
}

/**
 * 캔버스 화면 부품을 묶은 `app/js/screens.js`. 공용 부품의 브라우저 판을 함께 묶어 디자인 시스템 묶음 없이 혼자 돈다
 * @param inlineImages 묶음에 넣을 그림(파일 이름 → data URI)
 * @returns `text` 묶음의 글 · `inputs` 묶음에 든 파일(앱 폴더 기준)
 */
export async function buildScreensBundle(root, inlineImages = {}) {
  const entry = [`import ${JSON.stringify(setupPath(root))}`, `export { CanvasBoard } from ${JSON.stringify(canvasEntry(root))}`].join('\n')
  const result = await build({
    ...baseOptions(root),
    stdin: { contents: entry, resolveDir: root, sourcefile: 'canvas-entry.ts', loader: 'ts' },
    globalName: SCREENS_NAMESPACE,
    minify: true,
    metafile: true,
    plugins: [reactGlobals, shimPlugin(root), gameDataFixturePlugin(root), inlineImagesPlugin(inlineImages)],
  })
  const text = result.outputFiles[0].text
  checkInlineSafe(text, 'screens.js')
  return { text, inputs: Object.keys(result.metafile.inputs) }
}

/**
 * 화면 CSS(`app/js/screens.css`). 앱 디자인 시스템과 같은 CSS 에 Pretendard 와 캔버스 화면의 바탕 · 이름 줄을 더한다. 캔버스는 설치한
 * 디자인 시스템의 글꼴을 화면에 싣지 않아서, 캔버스에 설치한 그 글꼴 파일을 여기서 싣는다
 */
export async function buildScreensStyles(root) {
  const faces = Object.entries(FONT_FILES).map(
    ([weight, file]) => `@font-face{font-family:Pretendard;font-style:normal;font-weight:${weight};font-display:block;src:url("${FONT_BASE}${file}")}`,
  )
  const board = [
    '.canvas-board{--font-sans:Pretendard,sans-serif;font-family:var(--font-sans);background:#f4f4f5}',
    '.canvas-label{margin:0;font-size:13px;line-height:20px;color:#52525b;white-space:nowrap}',
  ]
  return [...faces, ...board, await buildStyles(root)].join('\n')
}

/** 캔버스 화면 하나의 `.dc.html`. 화면 CSS · 묶음을 싣고 캔버스 화면 부품 하나를 끼운다 */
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
 * 캔버스 색인(`canvas.json`)의 페이지 · 캔버스 화면과, 캔버스 화면마다의 `.dc.html`. 페이지 안에서 줄마다 왼쪽부터 놓고, 줄은 위 줄의 가장
 * 높은 캔버스 화면 아래에 놓는다. 색인의 나머지(제목 · 설치한 디자인 시스템)는 올릴 때 지금 색인에서 가져온다
 * @returns `index` 색인의 `pages` · `boards` · `order` · `artboards` 파일 이름 → 글
 */
export function buildCanvasFiles(loaded) {
  const pages = loaded.pages.map((page, index) => ({ id: `page-${index + 1}`, name: page.name }))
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
 * 칸을 모두 HTML 로 그려 칸이 쓰는 서버 그림 파일을 모은다
 * @returns 그림 파일 이름(`<sha256>.webp`) 목록
 */
function canvasGameImages(loaded) {
  const files = new Set()
  for (const board of loaded.pages.flatMap((page) => page.rows.flat())) {
    for (const cell of loaded.layout(board).cells) {
      for (const match of loaded.renderCell(cell).matchAll(GAME_IMAGE)) files.add(match[1])
    }
  }
  return [...files].sort()
}

/** 칸이 가리키는 앱 그림(`design-system/image.tsx` 의 `appImageUri`). 묶음에 넣으면 캔버스 한도를 넘는 그림이다 */
const APP_IMAGE = /app-images\/([\w-]+\/[\w-]+\.png)/g

/**
 * 칸을 모두 HTML 로 그려 칸이 쓰는 앱 그림을 모은다
 * @returns `apps/mobile/assets/` 아래 경로 목록
 */
export function canvasAppImages(loaded) {
  const files = new Set()
  for (const board of loaded.pages.flatMap((page) => page.rows.flat())) {
    for (const cell of loaded.layout(board).cells) {
      for (const match of loaded.renderCell(cell).matchAll(APP_IMAGE)) files.add(match[1])
    }
  }
  return [...files].sort()
}

function write(path, text) {
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, text)
}

/**
 * `<out>/project/` 에 캔버스에 올릴 파일을 쓰고, 색인에 넣을 페이지 · 캔버스 화면을 `<out>/canvas-index.json` 에 쓴다. 게임 그림은
 * `<out>/game-images-cache/` 에 받아 두고 다시 받지 않는다. 타일 그림과 작은 그림은 파일로 쓰지 않고 묶음에 넣는다
 */
async function buildAll(root, out) {
  const project = join(out, 'project')
  rmSync(join(project, 'app', 'js'), { recursive: true, force: true })
  rmSync(join(project, 'app', 'game-images'), { recursive: true, force: true })
  rmSync(join(project, 'app', 'app-images'), { recursive: true, force: true })
  const loaded = await loadCanvas(root)
  const images = canvasGameImages(loaded)
  const cache = join(out, 'game-images-cache')
  await downloadGameImages(images, cache)
  const inline = inlineImageFiles(join(root, '..', '..'))
  const bundle = await buildScreensBundle(root, readInlineImages(images.filter((file) => inline.has(file)), cache))
  if (bundle.text.length > CANVAS_LIMITS.bundle) throw new Error(`screens.js 가 ${bundle.text.length} 바이트로 캔버스 한도를 넘는다`)
  write(join(project, SCREENS_JS), bundle.text)
  write(join(project, SCREENS_CSS), await buildScreensStyles(root))
  const { index, artboards } = buildCanvasFiles(loaded)
  for (const [path, html] of Object.entries(artboards)) write(join(project, path), html)
  write(join(out, 'canvas-index.json'), `${JSON.stringify(index, null, 2)}\n`)
  const files = images.filter((file) => !inline.has(file))
  for (const file of files) {
    mkdirSync(join(project, 'app', 'game-images'), { recursive: true })
    copyFileSync(join(cache, file), join(project, 'app', 'game-images', file))
  }
  const appImages = canvasAppImages(loaded)
  for (const file of appImages) {
    mkdirSync(dirname(join(project, 'app', 'app-images', file)), { recursive: true })
    copyFileSync(join(root, 'assets', file), join(project, 'app', 'app-images', file))
  }
  return { boards: Object.keys(artboards).length, images: files.length, inline: images.length - files.length, appImages: appImages.length }
}

/** 웹 스크립트(`apps/web/scripts/design-canvas.mjs`)가 그리는 페이지 id 와 캔버스 화면 파일의 앞글자 */
const WEB_PREFIX = 'web-'

/**
 * 지금 캔버스 색인에서 앱 페이지 · 캔버스 화면만 `build` 가 쓴 것으로 바꾼 색인. 웹 것과 나머지 키(제목 · 설치한 디자인 시스템)는 남기고 앱
 * 것을 앞에 둔다. 통째로 바꾸면 웹 페이지가 캔버스에서 사라진다
 * @param current 지금 캔버스의 `canvas.json`
 * @param index `build` 가 쓴 `canvas-index.json`
 */
export function mergeIndex(current, index) {
  const isWeb = (key) => key.startsWith(WEB_PREFIX)
  return {
    ...current,
    pages: [...index.pages, ...(current.pages ?? []).filter((page) => isWeb(page.id))],
    boards: { ...index.boards, ...Object.fromEntries(Object.entries(current.boards ?? {}).filter(([path]) => isWeb(path))) },
    order: [...index.order, ...(current.order ?? []).filter(isWeb)],
  }
}

/** 이 스크립트가 적는 항목. Canvas 와 정의가 있는 페이지 */
function ownedKeys(root) {
  const pages = readPages(root).pages
  const defined = Object.keys(pages).filter((name) => existsSync(join(root, CANVAS_DIR, `${pages[name].file}.tsx`)))
  return [CANVAS, ...defined]
}

const RECORD_PATH = join('scripts', 'design-record.json')

async function main() {
  // `import.meta` 는 CLI 로 돌 때만 읽는다. jest 는 이 파일을 CJS 로 바꿔 가져와서 모듈 최상위에서는 못 쓴다.
  const root = join(import.meta.dirname, '..')
  const recordPath = join(root, RECORD_PATH)
  const [command, arg, ...rest] = process.argv.slice(2)
  if (command === 'merge') {
    const [indexPath, outPath] = rest
    if (!arg || !indexPath || !outPath) throw new Error('쓰는 법: node apps/mobile/scripts/design-canvas.mjs merge <지금 canvas.json> <canvas-index.json> <쓸 파일>')
    const merged = mergeIndex(JSON.parse(readFileSync(arg, 'utf8')), JSON.parse(readFileSync(indexPath, 'utf8')))
    write(outPath, `${JSON.stringify(merged, null, 2)}\n`)
    console.log(`페이지 ${merged.pages.length} · 캔버스 화면 ${merged.order.length} → ${outPath}`)
  } else if (command === 'build') {
    if (!arg) throw new Error('쓰는 법: node apps/mobile/scripts/design-canvas.mjs build <폴더>')
    const result = await buildAll(root, arg)
    console.log(`캔버스 화면 ${result.boards} · 게임 그림 ${result.images} · 묶음에 넣은 그림 ${result.inline} · 앱 그림 ${result.appImages} → ${join(arg, 'project')}`)
  } else if (command === 'record') {
    const record = JSON.parse(readFileSync(recordPath, 'utf8'))
    const pages = Object.keys(readPages(root).pages)
    const keys = ownedKeys(root)
    const screens = Object.fromEntries([CANVAS, ...pages].map((key) => [key, keys.includes(key) ? { hash: hashScreens(root, key) } : 'pending']))
    writeFileSync(recordPath, `${JSON.stringify({ ...record, screens }, null, 2)}\n`)
    console.log(`항목 ${keys.length}개를 적었다: ${keys.join(', ')}`)
  } else if (command === 'status') {
    const record = JSON.parse(readFileSync(recordPath, 'utf8'))
    const changed = Object.entries(checkScreens(root, record)).filter(([, keys]) => keys.length > 0)
    for (const [kind, keys] of changed) console.log(`${kind}: ${keys.join(', ')}`)
    if (changed.length === 0) console.log('올린 뒤 바뀐 항목이 없다')
  } else {
    throw new Error('쓰는 법: node apps/mobile/scripts/design-canvas.mjs build <폴더> | merge <지금 canvas.json> <canvas-index.json> <쓸 파일> | record | status')
  }
}

if (basename(process.argv[1] ?? '') === 'design-canvas.mjs') {
  main().catch((error) => {
    console.error(error.message)
    process.exit(1)
  })
}
