// 화면 캔버스의 웹 페이지. 웹 페이지는 페이지 정의가 웹 부품에 데모 값을 넣어 그리고 `design-canvas.mjs build` 로 묶어 올리므로, 맡은 페이지가
// 없는 웹 화면 파일 · 올린 뒤 바뀐 페이지 · 던지는 장면 · 캔버스에 실리지 않는 묶음 · 토큰과 다른 칸의 색 · 앱 페이지를 지우는 색인을 여기서 잡는다.
import { execFileSync } from 'node:child_process'
import { appendFileSync, cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import vm from 'node:vm'

import * as React from 'react'
import { createElement } from 'react'
import * as ReactDOM from 'react-dom'
import { renderToStaticMarkup } from 'react-dom/server'
import ts from 'typescript'

import { NOTICE_KIND_LABELS } from '@maple-routine/core/features/notice/notice-display'

import { inlineImageFiles } from '../../../../scripts/design-inline-images.mjs'
import { FRAME_SCREENS, VIEWPORT_HEIGHT } from '../../design-system/canvas/layout'
import { ThemeScope } from '../../design-system/canvas/ThemeScope'
import {
  CANVAS,
  CANVAS_LIMITS,
  SCREENS_NAMESPACE,
  WEB_PREFIX,
  appFiles,
  buildCanvasFiles,
  buildScreensBundle,
  canvasFileCount,
  canvasGameImages,
  checkScreens,
  hashScreens,
  loadCanvas,
  mergeIndex,
  pageSources,
  readPages,
} from '../design-canvas.mjs'
import { buildWebTokens } from '../design-tokens.mjs'

const WEB_ROOT = path.join(__dirname, '..', '..')
const record = JSON.parse(readFileSync(path.join(WEB_ROOT, 'scripts', 'design-record.json'), 'utf8'))
const pages = readPages(WEB_ROOT)

const RECORD_HELP = '웹 화면 캔버스를 다시 만들어 올리고 기록을 적는다: docs/foundation/design-system/artifacts.md 의 `웹 화면 캔버스 다시 올리기`'

/** 칸 하나를 그린 HTML 의 글. 태그를 걷고 공백을 하나로 줄인다 */
function textOf(html) {
  return html
    .replace(/<style[^>]*>[^<]*<\/style>/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

let loaded
beforeAll(async () => {
  loaded = await loadCanvas(WEB_ROOT)
}, 120_000)

function boardOf(id) {
  const board = loaded.pages.flatMap((page) => page.rows.flat()).find((entry) => entry.id === id)
  if (board === undefined) throw new Error(`캔버스 화면이 없다: ${id}`)
  return board
}

describe('기록', () => {
  it('화면 캔버스를 가리키고, 웹 페이지 항목이 페이지 표의 페이지와 일대일이다', () => {
    expect(record.canvas).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/)
    expect(Object.keys(record.screens)).toEqual([CANVAS, ...Object.keys(pages.pages)])
  })

  // 웹 부품 · 배선 · 페이지 정의가 바뀌었는데 캔버스를 다시 올리지 않으면 캔버스의 웹 화면이 코드와 달라진다
  it('올린 뒤 바뀐 웹 페이지가 없다', () => {
    const { missing, extra, stale, invalid } = checkScreens(WEB_ROOT, record)

    expect({ missing, extra, stale, invalid, help: RECORD_HELP }).toEqual({ missing: [], extra: [], stale: [], invalid: [], help: RECORD_HELP })
  })

  // 맡은 페이지가 없는 배선 파일은 바뀌어도 기록이 막지 않는다
  it('`src/app/` 의 파일마다 맡은 페이지가 하나이거나, 모든 페이지를 감싸는 배선(`frame`)이다', () => {
    const owners = Object.fromEntries(
      appFiles(WEB_ROOT).map((file) => {
        const pagesOf = Object.entries(pages.pages)
          .filter(([, page]) => page.owns.some((owned) => (owned.endsWith('/') ? file.startsWith(owned) : file === owned)))
          .map(([name]) => name)
        return [file, pages.frame.includes(file) ? ['frame', ...pagesOf] : pagesOf]
      }),
    )

    expect(Object.entries(owners).filter(([, names]) => names.length !== 1)).toEqual([])
    for (const file of pages.frame) expect(existsSync(path.join(WEB_ROOT, 'src', 'app', file))).toBe(true)
  })

  // 웹은 부품을 다시 그리지 않고 묶어 쓴다. 페이지가 그리는 부품이 바뀌면 그 페이지를 다시 올려야 한다
  it('페이지가 보는 소스는 그 페이지가 그리는 부품과 맡은 배선을 담고, 다른 페이지만 쓰는 부품은 담지 않는다', () => {
    const sources = pageSources(WEB_ROOT, 'Web/today')

    expect(sources).toEqual(
      expect.arrayContaining([
        'design-system/canvas/today.tsx',
        'src/app/today/today-host.tsx',
        'src/components/templates/TodayBody.tsx',
        'src/components/organisms/RemainingScheduleWidget.tsx',
      ]),
    )
    expect(sources).not.toContain('src/components/templates/StatsBody.tsx')
    expect(sources).not.toContain('design-system/canvas/layout.ts')
  })

  // 놓는 페이지는 칸을 내보내는 다른 페이지다. 없는 페이지를 적으면 기록이 그 페이지의 변화를 보지 못한다
  it('페이지가 놓는 페이지는 자기가 아닌 페이지 표의 페이지다', () => {
    const problems = Object.entries(pages.pages).flatMap(([name, page]) =>
      (page.draws ?? []).filter((other) => other === name || !(other in pages.pages)).map((other) => `${name}: ${other}`),
    )

    expect(problems).toEqual([])
  })

  // 창 목록은 다른 페이지 정의가 내보낸 칸을 놓는다. 그 페이지가 바뀌면 목록도 다시 올려야 한다
  it('다른 페이지의 칸을 놓는 페이지는 놓는 페이지의 정의 · 배선이 바뀌면 해시가 달라지고, 놓지 않는 페이지에는 그대로다', () => {
    const root = mkdtempSync(path.join(tmpdir(), 'web-draws-'))
    try {
      for (const dir of ['design-system', 'src']) cpSync(path.join(WEB_ROOT, dir), path.join(root, dir), { recursive: true })
      const table = JSON.parse(readFileSync(path.join(root, 'design-system/canvas/pages.json'), 'utf8'))
      table.pages['Web/Modal'] = { ...table.pages['Web/Modal'], draws: ['Web/통계'] }
      writeFileSync(path.join(root, 'design-system/canvas/pages.json'), JSON.stringify(table))
      const change = (rel) => appendFileSync(path.join(root, rel), '\nexport const changed = 1\n')
      for (const rel of ['design-system/canvas/stats.tsx', 'src/app/stats/stats-host.tsx']) {
        const before = hashScreens(root, 'Web/Modal')
        change(rel)
        expect([rel, hashScreens(root, 'Web/Modal')]).not.toEqual([rel, before])
      }
      const before = hashScreens(root, 'Web/Modal')
      change('design-system/canvas/inventory.tsx')
      expect(hashScreens(root, 'Web/Modal')).toBe(before)
    } finally {
      rmSync(root, { recursive: true })
    }
  })
})

describe('캔버스 화면', () => {
  it('페이지 정의의 칸이 테마마다 던지지 않고 내용을 그린다', () => {
    const warnings = jest.spyOn(console, 'error').mockImplementation(() => undefined)
    try {
      const empty = []
      for (const board of loaded.pages.flatMap((page) => page.rows.flat())) {
        for (const cell of loaded.layout(board).cells) {
          if (textOf(loaded.renderCell(cell)) === '') empty.push(`${board.id} · ${cell.key}`)
        }
      }
      expect(empty).toEqual([])
      expect(warnings.mock.calls.map((call) => String(call[0]).split('\n')[0])).toEqual([])
    } finally {
      warnings.mockRestore()
    }
  }, 60_000)

  // 웹 캔버스 화면은 앱과 한 캔버스에 놓인다. 앞글자가 없으면 색인을 합칠 때 앱 것과 웹 것을 가르지 못한다
  it('캔버스 화면이 캔버스 한도 안이고, 웹 페이지 id 와 캔버스 화면 파일이 `web-` 로 시작한다', () => {
    const { index, artboards } = buildCanvasFiles(loaded)

    for (const board of loaded.pages.flatMap((page) => page.rows.flat())) {
      const size = loaded.layout(board)
      expect([board.id, size.width <= CANVAS_LIMITS.board, size.height <= CANVAS_LIMITS.board]).toEqual([board.id, true, true])
    }
    expect(index.pages.map((page) => page.name)).toEqual(loaded.pages.map((page) => page.name))
    expect(index.pages.filter((page) => !page.id.startsWith(WEB_PREFIX))).toEqual([])
    expect(Object.keys(artboards).filter((file) => !file.startsWith(WEB_PREFIX))).toEqual([])
    expect(index.order).toEqual(Object.keys(index.boards))
    for (const html of Object.values(artboards)) expect(html).toContain(`component-from-global-scope="${SCREENS_NAMESPACE}.CanvasBoard"`)
  }, 60_000)

  // 캔버스 하나에 파일 512 개까지 둔다. 앱 캔버스 화면 · 게임 그림 · 두 디자인 시스템이 함께 들어서, 올리기 직전에 캔버스의 파일 목록으로 센다
  it('웹 파일을 올린 뒤의 캔버스 파일 수는 다시 쓰는 웹 파일을 걷고, 앱과 함께 쓰는 게임 그림을 하나로 센다', () => {
    const current = [
      'canvas.json',
      'today-parts.dc.html',
      'web-old.dc.html',
      'web/js/screens.js',
      'web/js/screens.css',
      'web/demo-images/adele.png',
      'app/game-images/a.webp',
      'ds/mapleweb/components/bundle.js',
    ]
    const built = ['web-new.dc.html', 'web/js/screens.js', 'web/js/screens.css', 'app/game-images/a.webp', 'app/game-images/b.webp']

    expect(canvasFileCount(current, built)).toBe(9)
  })

  // 두 스크립트가 한 색인을 고친다. 한쪽이 통째로 바꾸면 다른 쪽 페이지가 캔버스에서 사라진다
  it('색인을 합치면 앱 페이지 · 캔버스 화면 · 설치한 디자인 시스템을 남기고, 웹 것만 바꿔 앱 뒤에 둔다', () => {
    const current = {
      v: 3,
      title: '메이플 루틴 화면',
      pages: [
        { id: 'page-1', name: 'App/today' },
        { id: 'web-page-1', name: 'Web/옛 페이지' },
      ],
      boards: {
        'today-parts.dc.html': { x: 0, y: 0, w: 10, h: 10, page: 'page-1' },
        'web-old.dc.html': { x: 0, y: 0, w: 10, h: 10, page: 'web-page-1' },
      },
      order: ['today-parts.dc.html', 'web-old.dc.html'],
      designSystems: [{ namespace: 'mapleapp' }],
    }
    const index = {
      pages: [{ id: 'web-page-1', name: 'Web/today' }],
      boards: { 'web-today-page.dc.html': { x: 0, y: 0, w: 20, h: 20, page: 'web-page-1' } },
      order: ['web-today-page.dc.html'],
    }

    expect(mergeIndex(current, index)).toEqual({
      v: 3,
      title: '메이플 루틴 화면',
      pages: [
        { id: 'page-1', name: 'App/today' },
        { id: 'web-page-1', name: 'Web/today' },
      ],
      boards: {
        'today-parts.dc.html': { x: 0, y: 0, w: 10, h: 10, page: 'page-1' },
        'web-today-page.dc.html': { x: 0, y: 0, w: 20, h: 20, page: 'web-page-1' },
      },
      order: ['today-parts.dc.html', 'web-today-page.dc.html'],
      designSystems: [{ namespace: 'mapleapp' }],
    })
  })
})

describe('테마 상자', () => {
  /**
   * 웹 화면 CSS. Tailwind 가 jest 가 읽지 못하는 ESM 패키지를 가져와서 node 를 따로 띄워 만든다
   */
  let css
  beforeAll(() => {
    const script = pathToFileURL(path.join(WEB_ROOT, 'scripts', 'design-canvas.mjs')).href
    const code = `const { buildScreensStyles } = await import(${JSON.stringify(script)}); process.stdout.write(await buildScreensStyles(${JSON.stringify(WEB_ROOT)}))`
    css = execFileSync(process.execPath, ['--input-type=module', '-e', code], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  }, 120_000)

  /** 줄인 16진 색(`#fff` · `#fff8`)을 토큰처럼 두 자리씩 편 값. CSS 를 줄이면 `#ffffff` 가 `#fff` 가 된다 */
  function expanded(value) {
    return /^#[0-9a-f]{3,4}$/.test(value) ? `#${[...value.slice(1)].map((digit) => digit + digit).join('')}` : value
  }

  /** 선택자가 `selector` 를 담는 CSS 규칙의 `--color-*` 값 */
  function colorsOf(css, selector) {
    const rule = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].find((match) => match[1].split(',').includes(selector))
    if (rule === undefined) throw new Error(`규칙이 없다: ${selector}`)
    return Object.fromEntries([...rule[2].matchAll(/--color-([a-z0-9-]+):([^;]+)/g)].map((match) => [match[1], expanded(match[2].trim().toLowerCase())]))
  }

  // 캔버스는 `:root` 의 `data-theme` 을 읽지 않는다. 칸 상자가 단 값이 토큰과 다르면 웹 화면이 디자인 시스템과 다른 색으로 그려진다
  it('칸 상자가 다는 라이트 · 다크 색은 웹 토큰과 같다', () => {
    const tokens = buildWebTokens({ webRoot: WEB_ROOT, synced: '2026-12-10' }).color.tokens
    const expected = (theme, names) => Object.fromEntries(tokens.filter((token) => names.includes(token.name.slice(6))).map((token) => [token.name.slice(6), token.value[theme].toLowerCase()]))
    const light = colorsOf(css, '.canvas-theme')
    const dark = colorsOf(css, '.canvas-theme[data-theme=dark]')

    expect(Object.keys(light).length).toBeGreaterThan(10)
    expect(light).toEqual(expected('light', Object.keys(light)))
    expect(Object.keys(dark).length).toBeGreaterThan(10)
    expect(dark).toEqual(expected('dark', Object.keys(dark)))
    expect(renderToStaticMarkup(createElement(ThemeScope, { theme: 'dark' }, 'x'))).toMatch(/^<div class="canvas-theme[^"]*" data-theme="dark"/)
  })

  // 캔버스는 설치한 디자인 시스템의 글꼴을 화면에 싣지 않는다. 싣지 않으면 글자가 시스템 글꼴로 그려진다
  it('웹 화면 CSS 가 Pretendard 가변 글꼴을 캔버스에 설치한 웹 디자인 시스템의 글꼴 파일로 싣는다', () => {
    const faces = [...css.matchAll(/@font-face\{([^}]*)\}/g)].map((match) => match[1])

    expect(faces.filter((face) => /font-family:"?Pretendard Variable"?/.test(face)).map((face) => face.match(/url\("?([^")]+)"?\)/)?.[1])).toEqual([
      '../../ds/mapleweb/fonts/PretendardVariable.woff2',
    ])
    expect(faces.filter((face) => /font-family:"?Kalam"?/.test(face)).map((face) => face.match(/url\("?([^")]+)"?\)/)?.[1])).toEqual([
      '../../ds/mapleweb/fonts/Kalam-700.woff2',
    ])
    expect(css).not.toContain('kalam-latin-700-normal')
    expect(css).not.toMatch(/<\/style/i)
  })

  // 캔버스의 칸 문서는 캔버스 화면만큼 높아서, 창 높이(`100dvh`)에서 센 본문 최소 높이가 본문을 늘려 바닥글을 내린다
  it('페이지 장면은 `canvas-page` 상자 안에 그려, 칸 문서 높이를 따라 본문이 늘지 않는다', () => {
    const scenes = loaded.pages
      .flatMap((page) => page.rows.flat())
      .flatMap((board) => loaded.layout(board).cells.map((cell) => loaded.renderCell(cell)))
      .filter((html) => html.includes('<main'))

    expect(scenes.length).toBeGreaterThan(0)
    expect(scenes.filter((html) => !/class="canvas-page"[^>]*>[\s\S]*<main/.test(html))).toEqual([])
    expect(css).toContain('.canvas-page [data-frame-column]{min-height:0}')
  })

  // 캔버스 문서에 여백이 들어가면 칸이 아니라 캔버스 화면 전체가 길어지고, 떠 있는 단추는 바닥글을 덮는다
  it('떠 있는 단추의 끝 여백은 문서가 아니라 페이지 상자가 든다', () => {
    expect(css).toContain('body{padding-bottom:0!important}')
    expect(css).toMatch(/\.canvas-page:has\(\[data-fab\][^{]*\{padding-bottom:92px\}/)
    expect(css).toMatch(/\.canvas-page:has\(\[data-fab=upper\][^{]*\{padding-bottom:160px\}/)
  })

  // 칸 문서는 캔버스 화면만큼 높아서, `dvh` 로 센 창 높이(`82dvh`)가 화면 한 장이 아니라 캔버스 화면 높이에서 선다
  it('웹 화면 CSS 는 `dvh` 를 칸의 화면 높이(넓음 `VIEWPORT_HEIGHT`, 좁음 · 중간 `FRAME_SCREENS`)로 센다', () => {
    const declarations = [...css.matchAll(/\{([^{}]*)\}/g)].map((match) => match[1])

    expect(declarations.filter((block) => /[\d.]dvh/.test(block))).toEqual([])
    expect(css).toContain(`.canvas-theme{--canvas-vh:${VIEWPORT_HEIGHT / 100}px}`)
    for (const [frame, { height }] of Object.entries(FRAME_SCREENS)) expect(css).toContain(`.canvas-theme[data-frame=${frame}]{--canvas-vh:${height / 100}px}`)
    expect(css).toContain('.h-\\[82dvh\\]{height:calc(var(--canvas-vh)*82)}')
  })
})

describe('화면 묶음', () => {
  let bundle
  beforeAll(async () => {
    bundle = await buildScreensBundle(WEB_ROOT)
  }, 120_000)

  it('캔버스가 받는 크기 안이고 문서를 끊는 글이 없다', () => {
    expect(bundle.text.length).toBeLessThan(CANVAS_LIMITS.bundle)
    expect(bundle.text).not.toMatch(/<\/script|<!--/i)
    expect(bundle.inputs.filter((input) => /node_modules\/(\.pnpm\/)?react(-dom)?@/.test(input))).toEqual([])
  })

  // 캔버스는 화면 묶음을 제가 싣는 React 로 그린다. 묶음이 React 를 따로 실으면 훅이 두 React 에 나뉘어 던진다. 캔버스는 묶음을 `blob:`
  // 주소로 실어서, 그 주소를 기준 삼아 그림 자리를 셈하면 묶음이 실리다 멈추고 캔버스 화면이 모두 빈다. 캔버스 파일은 캔버스 실행 파일
  // (`artifact-type/`)과 같은 판 폴더의 `project/` 에서만 내주고, 게임 그림은 앱과 함께 쓰는 폴더에 있다. 웹 `public/` 그림은 캔버스에
  // 그 경로가 없어서 묶음에 data URI 로 든다
  it('캔버스처럼 blob 주소로 실어도 멈추지 않고, 캔버스의 React 로 모든 캔버스 화면을 그리며, 그림을 묶음과 캔버스의 `project/` 에서만 읽는다', () => {
    const document = {
      currentScript: { src: 'blob:https://canvas.test/0f8c2d6e' },
      scripts: [{ src: 'blob:https://canvas.test/5a1e' }, { src: 'https://canvas.test/_f/1796800753-1000/artifact-type/dc-runtime.js' }],
    }
    const context = vm.createContext({ React, ReactDOM, document, URL, console, setTimeout, clearTimeout })
    context.window = context
    vm.runInContext(bundle.text, context)

    const warnings = jest.spyOn(console, 'error').mockImplementation(() => undefined)
    try {
      const boards = loaded.pages.flatMap((page) => page.rows.flat()).map((board) => board.id)
      const html = boards.map((board) => renderToStaticMarkup(createElement(context[SCREENS_NAMESPACE].CanvasBoard, { board }))).join('')
      const images = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map((match) => match[1]).filter((src) => !src.startsWith('data:') && !src.startsWith('#'))
      expect(images.length).toBeGreaterThan(0)
      // 동작 창의 칸 그림은 앱 캔버스가 올린 아델의 칸 그림(`app/demo-images/adele-look-`)을 함께 쓴다. 웹에 따로 두면 캔버스 파일 한도를 넘는다
      expect(
        images.filter(
          (src) =>
            /\.(png|webp|jpg|svg)$/.test(src) &&
            !/^https:\/\/canvas\.test\/_f\/1796800753-1000\/project\/(app\/game-images\/|web\/demo-images\/|app\/demo-images\/adele-look-)/.test(src),
        ),
      ).toEqual([])
      expect(warnings.mock.calls.map((call) => String(call[0]).split('\n')[0])).toEqual([])
    } finally {
      warnings.mockRestore()
    }
  })

  // 그림을 모두 파일로 올리면 캔버스의 파일 한도를 넘는다. 묶음에 넣은 그림은 파일로 올리지 않으므로, 화면이 그 그림을 쓰지 않으면 캔버스에서만 깨진다
  it('묶음에 넣은 그림은 화면이 파일 대신 그 그림을 그린다', async () => {
    const inline = inlineImageFiles(path.join(WEB_ROOT, '..', '..'))
    const images = canvasGameImages(loaded).filter((file) => inline.has(file))
    // 단추를 누른 뒤에야 서는 그림은 정적 HTML 에 없다
    const cells = loaded.pages.flatMap((page) => page.rows.flat()).flatMap((board) => loaded.layout(board).cells.map((cell) => loaded.renderCell(cell))).join('')
    const drawn = images.filter((file) => cells.includes(file))
    expect(drawn.length).toBeGreaterThan(0)

    const { text } = await buildScreensBundle(WEB_ROOT, Object.fromEntries(images.map((file) => [file, `data:image/webp;base64,${file}`])))
    const document = { currentScript: null, scripts: [{ src: 'https://canvas.test/_f/1796800753-1000/artifact-type/dc-runtime.js' }] }
    const context = vm.createContext({ React, ReactDOM, document, URL, console, setTimeout, clearTimeout })
    context.window = context
    vm.runInContext(text, context)
    const boards = loaded.pages.flatMap((page) => page.rows.flat()).map((board) => board.id)
    const html = boards.map((board) => renderToStaticMarkup(createElement(context[SCREENS_NAMESPACE].CanvasBoard, { board }))).join('')

    expect(images.filter((file) => html.includes(`game-images/${file}`))).toEqual([])
    expect(drawn.filter((file) => !html.includes(`data:image/webp;base64,${file}`))).toEqual([])
  }, 120_000)

  // 캔버스는 React 18 로 그린다. React 18 은 함수 부품에 단 ref 를 props 로 넘기지 않아서, props 로 받은 ref 는 캔버스에서만 늘 비어 있다
  it('캔버스가 그리는 React 18 에 맞게, 묶음의 함수 부품은 ref 를 props 로 받지 않는다', () => {
    const sources = bundle.inputs.filter((input) => /\.tsx?$/.test(input) && !input.includes('node_modules/')).map((input) => path.join(WEB_ROOT, input))
    const takesRef = (parameter) =>
      (ts.isObjectBindingPattern(parameter.name) && parameter.name.elements.some((element) => (element.propertyName ?? element.name).getText() === 'ref')) ||
      (parameter.type !== undefined && ts.isTypeLiteralNode(parameter.type) && parameter.type.members.some((member) => member.name?.getText() === 'ref'))
    const found = []
    for (const file of sources.filter((entry) => existsSync(entry))) {
      const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
      const visit = (node) => {
        if (ts.isFunctionLike(node) && node.parameters.length > 0 && takesRef(node.parameters[0])) {
          found.push(`${path.relative(WEB_ROOT, file)}:${source.getLineAndCharacterOfPosition(node.getStart()).line + 1}`)
        }
        ts.forEachChild(node, visit)
      }
      visit(source)
    }

    expect(sources.filter((file) => file.includes(`${path.sep}src${path.sep}components${path.sep}`)).length).toBeGreaterThan(10)
    expect(found).toEqual([])
  })
})

describe('Web/today', () => {
  /** 캔버스 화면에서 이름 줄이 `label` 인 칸의 글 */
  function cellText(boardId, label) {
    const cell = loaded.layout(boardOf(boardId)).cells.find((entry) => entry.label === label)
    if (cell === undefined) throw new Error(`${boardId} 에 ${label} 칸이 없다`)
    return textOf(loaded.renderCell(cell))
  }

  // 위젯 섹션의 데모 값 칸과 페이지 장면은 같은 데모 값으로 그린 같은 위젯이다. 한쪽 값만 고치면 둘이 다른 화면을 보인다
  it('위젯 섹션의 데모 값 칸은 페이지 장면의 같은 위젯과 같은 글을 그린다', () => {
    const page = textOf(loaded.renderCell(loaded.layout(boardOf('web-today-page')).cells[0]))
    const widgets = [
      ['web-today-greeting', '데모 값'],
      ['web-today-shared', '메이플 ID 2개(데모 값)'],
      ['web-today-crystal', '메이플 ID 2개 · 일반 월드만(데모 값)'],
      ['web-today-remaining', '일일 · 다 끝냄(데모 값)'],
      ['web-today-next-party', '가장 가까운 회차 하나 · 며칠 뒤 · 메모 없음(데모 값)'],
      ['web-today-weekly-income', '데모 값'],
      ['web-today-top-price', '데모 값'],
      ['web-today-unpriced', '데모 값'],
    ]

    for (const [board, label] of widgets) expect([board, page.includes(cellText(board, label))]).toEqual([board, true])
  })
})

describe('Web/비로그인', () => {
  // 웹 셸은 로그인한 뒤에만 가방을 단다. 비로그인 장면에 가방이나 계정 단추를 그리면 로그인하지 않은 사람이 보지 못하는 화면이 된다
  it('비로그인 장면은 웹 셸처럼 상단 바에 `로그인` 단추를 두고 인벤토리 가방을 띄우지 않는다', () => {
    const scenes = loaded.layout(boardOf('web-landing-page')).cells.map((cell) => loaded.renderCell(cell))

    expect(scenes).toHaveLength(2)
    for (const html of scenes) {
      expect(html).toMatch(/<header[\s\S]*>로그인<\/button>[\s\S]*<\/header>/)
      expect(html).not.toContain('aria-label="인벤토리"')
      expect(html).not.toContain('aria-label="설정"')
    }
  })
})

describe('Web/진입', () => {
  // 온보딩 창의 제목 · 설명 · 단추 글은 배선이 부품에 넘긴다. 페이지 정의가 옮겨 적은 글이 배선과 다르면 캔버스가 지금 웹과 다른 창을 보인다
  it('온보딩 창 장면은 배선(`onboarding-host.tsx`)이 넘기는 제목 · 설명 · 단추 글을 그대로 그린다', () => {
    const host = readFileSync(path.join(WEB_ROOT, 'src', 'app', 'onboarding', 'onboarding-host.tsx'), 'utf8')
    const copies = [...host.matchAll(/(?:title|description|label)="([^"]+)"|label: '([^']+)'/g)].map((match) => match[1] ?? match[2])
    const page = loaded.pages.find((entry) => entry.name === 'Web/진입')
    if (page === undefined) throw new Error('Web/진입 페이지 정의가 없다')
    const scenes = page.rows
      .flat()
      .flatMap((board) => loaded.layout(board).cells.map((cell) => textOf(loaded.renderCell(cell))))
      .join('\n')

    expect(copies.length).toBeGreaterThan(5)
    expect(copies.filter((copy) => !scenes.includes(copy))).toEqual([])
  })
})

/** 장면 상자(`Pressed`)가 정적 HTML 에 적어 둔, 그린 뒤 누를 단추 이름 */
function pressesOf(html) {
  const match = /data-canvas-press="([^"]*)"/.exec(html)
  return match === null ? null : JSON.parse(match[1].replace(/&quot;/g, '"').replace(/&amp;/g, '&'))
}

/** 페이지에서 그린 뒤 단추를 누르는 장면 */
function pressedScenes(name) {
  const page = loaded.pages.find((entry) => entry.name === name)
  if (page === undefined) throw new Error(`${name} 페이지 정의가 없다`)
  return page.rows
    .flat()
    .flatMap((board) => loaded.layout(board).cells.map((cell) => loaded.renderCell(cell)))
    .map((html) => ({ html, names: pressesOf(html) }))
    .filter((scene) => scene.names !== null && scene.names.length > 0)
}

/** 누를 첫 단추가 장면에 없는 장면의 그 단추 이름 */
function missingFirstPress(scenes) {
  return scenes.filter(({ html, names }) => !html.includes(`aria-label="${names[0]}"`) && !html.includes(`>${names[0]}<`)).map(({ names }) => names[0])
}

describe('Web/파티 스케줄', () => {
  // 창의 단계와 팝오버는 캔버스가 장면을 그린 뒤 단추를 눌러 연다. 단추 이름이 바뀌거나 장면의 주가 지난 주로 그려져 `수정` 이 없으면
  // 캔버스에서만 창이 열리지 않는다
  it('단추를 눌러 여는 장면마다 누를 첫 단추가 그 장면에 있다', () => {
    const scenes = pressedScenes('Web/파티 스케줄')
    expect(scenes.length).toBeGreaterThanOrEqual(14)
    expect(missingFirstPress(scenes)).toEqual([])
  })
})

describe('Web/보스 스케줄러', () => {
  // 저장 확인은 바꾼 것이 있어야 뜨고, FAQ 는 제목 옆 단추가 연다. 줄 이름이나 단추 이름이 그 장면에 없으면 캔버스에서만 창이 뜨지 않는다
  it('저장 확인 장면은 관리 창의 줄 하나를 누른 뒤 닫고, 장면마다 누를 첫 단추가 있다', () => {
    const scenes = pressedScenes('Web/보스 스케줄러')
    expect(scenes.filter(({ names }) => names.length >= 2 && names.at(-1) === '닫기').length).toBeGreaterThanOrEqual(2)
    expect(missingFirstPress(scenes)).toEqual([])
  })
})

describe('Web/보스 수입', () => {
  // 가격 입력 · 상자 결과 고르기는 창 안의 단계이고, 총 수입 자세히 · 월드별 결정석 · 캐릭터 문제 설명은 팝오버다. 모두 캔버스가 단추를
  // 눌러 연다. 단추 이름이 그 장면에 없으면 캔버스에서만 창의 단계와 팝오버가 열리지 않는다
  it('창의 단계와 팝오버를 단추로 여는 장면마다 누를 첫 단추가 그 장면에 있고, 상자 결과 고르기는 결과와 등급까지 누른다', () => {
    const scenes = pressedScenes('Web/보스 수입')
    expect(scenes.length).toBeGreaterThanOrEqual(8)
    expect(missingFirstPress(scenes)).toEqual([])
    expect(scenes.filter(({ names }) => names.length === 3 && names.at(-1) === '4레벨').length).toBeGreaterThanOrEqual(2)
  })
})

/** 장면 상자가 정적 HTML 에 적어 둔, 그린 뒤 초점 신호를 보낼 칸 */
function focusOf(html) {
  const match = /data-canvas-focus="([^"]*)"/.exec(html)
  return match === null ? null : JSON.parse(match[1].replace(/&quot;/g, '"').replace(/&amp;/g, '&'))
}

describe('Web/가계부', () => {
  // 분류 · 항목 · 폼은 창 안의 단계라 캔버스가 단추를 눌러 열고, 금액 판 · 아이템 이름 목록은 칸에 초점 신호를 보내 연다. 단추나 칸의
  // 이름이 그 장면에 없으면 캔버스에서만 창의 단계와 판이 열리지 않는다
  it('창 장면마다 누를 첫 단추가 그 장면에 있고, 초점 신호를 보낼 칸이 그 장면의 창에 있다', () => {
    const scenes = pressedScenes('Web/가계부')
    expect(scenes.length).toBeGreaterThanOrEqual(40)
    expect(missingFirstPress(scenes)).toEqual([])

    const page = loaded.pages.find((entry) => entry.name === 'Web/가계부')
    const focused = page.rows
      .flat()
      .flatMap((board) => loaded.layout(board).cells.map((cell) => loaded.renderCell(cell)))
      .map((html) => ({ html, focus: focusOf(html) }))
      .filter((scene) => scene.focus !== null)
    expect(focused.length).toBeGreaterThanOrEqual(6)
    expect(focused.filter(({ html, focus }) => !html.includes(`aria-label="${focus.label}"`)).map(({ focus }) => focus.label)).toEqual([])
  })

  // 가계부 기록 창의 지출 항목 격자와 아이템 이름 목록은 단추를 누르거나 칸에 초점 신호를 보낸 뒤에야 서서 정적 HTML 에 그 그림이 없다.
  // 장면이 적은 그림을 빌드가 모으지 않으면 캔버스에서만 그 그림이 깨진다
  it('누르거나 초점을 준 뒤에야 서는 그림은 장면이 적고, 정적 HTML 에 없어도 빌드가 모은다', () => {
    const page = loaded.pages.find((entry) => entry.name === 'Web/가계부')
    const scenes = page.rows.flat().flatMap((board) => board.items)
    const listed = scenes.flatMap((item) => item.images ?? [])

    expect(['컨텐츠', '이벤트·BM', '버프', '주문서', '하이마운틴', '맞는 아이템이 있는 이름'].filter((name) => !scenes.some((item) => item.name === name && (item.images ?? []).length > 0))).toEqual([])
    const files = listed.map((src) => /game-images\/([0-9a-f]{64}\.(?:png|webp|jpg))/.exec(src)?.[1])
    const shown = page.rows
      .flat()
      .flatMap((board) => loaded.layout(board).cells.map((cell) => loaded.renderCell(cell)))
      .join('\n')

    expect(files.length).toBeGreaterThanOrEqual(5)
    expect(files.filter((file) => file === undefined)).toEqual([])
    expect(files.filter((file) => !shown.includes(file)).length).toBeGreaterThan(0)
    const gathered = canvasGameImages(loaded)
    expect(files.filter((file) => !gathered.includes(file))).toEqual([])
  })
})

describe('Web/거래 내역', () => {
  // 상세 창은 목록의 줄을 눌러 연다. 장면이 목록에 없는 줄을 열면 캔버스가 웹에서 나올 수 없는 창을 보인다
  it('상세 장면은 그 장면의 목록에 있는 줄을 연다', () => {
    const page = loaded.pages.find((entry) => entry.name === 'Web/거래 내역')
    if (page === undefined) throw new Error('Web/거래 내역 페이지 정의가 없다')
    const details = page.rows
      .flat()
      .flatMap((board) => loaded.layout(board).cells.map((cell) => loaded.renderCell(cell)))
      .filter((html) => html.includes('role="dialog"'))
    const unlisted = details.filter((html) => {
      const dialog = html.slice(html.indexOf('role="dialog"'))
      const name = /text-sm font-bold text-text">([^<]+)</.exec(dialog)?.[1]
      const rows = [...html.slice(0, html.indexOf('role="dialog"')).matchAll(/aria-label="(?:판매|구매) ([^"]+)"/g)].map((match) => match[1])
      return name === undefined || !rows.some((row) => row.startsWith(`${name} `))
    })

    expect(details.length).toBeGreaterThanOrEqual(4)
    expect(unlisted.length).toBe(0)
  })
})

describe('Web/통계', () => {
  // 추이 막대 · 누적 점의 말풍선, 수입 내역 조각의 팝오버, 누적 시작 날짜 달력, FAQ 는 캔버스가 단추를 눌러 연다. 막대 · 점의 단추 이름은
  // core 의 기간 이름에서 나와서, 이름이 바뀌면 캔버스에서만 말풍선이 뜨지 않는다
  it('고름 장면마다 누를 첫 단추가 그 장면에 있다', () => {
    const scenes = pressedScenes('Web/통계')
    expect(scenes.length).toBeGreaterThanOrEqual(10)
    expect(missingFirstPress(scenes)).toEqual([])
  })
})

describe('Web/인벤토리', () => {
  /** 페이지 칸마다 그린 HTML */
  function inventoryCells() {
    const page = loaded.pages.find((entry) => entry.name === 'Web/인벤토리')
    if (page === undefined) throw new Error('Web/인벤토리 페이지 정의가 없다')
    return page.rows.flat().flatMap((board) => loaded.layout(board).cells.map((cell) => loaded.renderCell(cell)))
  }

  // 판매 창의 날짜는 창이 읽은 오늘이다. 실제 시계를 읽으면 캔버스의 판매 창만 장면의 오늘(11월 26일)이 아닌 날을 머리에 단다
  it('판매 창은 장면의 오늘을 머리 날짜로 그리고, 넣기 창은 처음 값의 주인과 아이템을 그린다', () => {
    const texts = inventoryCells().map(textOf)
    const sales = texts.filter((text) => text.includes('아이템 판매') || text.includes('기타 조각 판매') || text.includes('사냥 전리품 판매'))

    expect(sales.length).toBeGreaterThanOrEqual(4)
    expect(sales.filter((text) => !text.includes('11월 26일'))).toEqual([])
    expect(texts.some((text) => text.includes('아이템 넣기') && text.includes('주계정 · 스카니아') && text.includes('생명의 연마석'))).toBe(true)
  })

  // 칸 메뉴는 캔버스가 칸을 눌러 연다. 칸의 이름은 아이템 이름과 개수에서 나와서, 바뀌면 캔버스에서만 메뉴가 뜨지 않는다
  it('칸 메뉴 장면은 누를 칸을 담는다', () => {
    const scenes = pressedScenes('Web/인벤토리')
    expect(scenes.length).toBeGreaterThanOrEqual(2)
    expect(missingFirstPress(scenes)).toEqual([])
  })
})

describe('Web/컨텐츠 스케줄러', () => {
  // 저장 확인은 바꾼 것이 있어야 뜬다. 캔버스가 관리 창의 줄 하나를 누른 뒤 `닫기` 를 누르므로, 줄 이름이 그 창에 없으면 확인 창이 뜨지 않는다
  it('저장 확인 장면은 관리 창의 줄 하나를 누른 뒤 닫는다', () => {
    const scenes = pressedScenes('Web/컨텐츠 스케줄러')
    expect(scenes.length).toBeGreaterThanOrEqual(2)
    expect(scenes.map(({ names }) => names.at(-1))).toEqual(scenes.map(() => '닫기'))
    expect(missingFirstPress(scenes)).toEqual([])
  })
})

describe('Web/더보기', () => {
  /** 더보기 페이지의 라이트 열 칸 하나를 그린 HTML */
  function moreCell(scene) {
    const page = loaded.pages.find((entry) => entry.name === 'Web/더보기')
    if (page === undefined) throw new Error('Web/더보기 페이지 정의가 없다')
    const cell = page.rows
      .flat()
      .flatMap((board) => loaded.layout(board).cells)
      .find((entry) => entry.key === `light-${scene}`)
    if (cell === undefined) throw new Error(`칸이 없다: ${scene}`)
    return loaded.renderCell(cell)
  }

  /** 공지 링크(`NoticeLink`)가 단추로 그린 줄의 글. 제목과 발행일이다 */
  function noticeRows(html) {
    return [...html.matchAll(/<button type="button" class="text-left [^"]*">(.*?)<\/button>/g)].map((match) => textOf(match[1]))
  }

  // 더보기의 NOTICE 줄과 NOTICE 페이지의 목록은 한 공지 묶음을 그린다. 장면마다 공지를 따로 적으면 두 장면의 공지가 갈린다
  it('더보기 맨 위의 NOTICE 세 줄은 NOTICE 페이지 목록의 첫 세 줄과 같다', () => {
    const more = moreCell('더보기')
    const section = more.slice(more.indexOf(`aria-label="${NOTICE_KIND_LABELS.app}"`))
    const lines = noticeRows(section.slice(0, section.indexOf('</section>')))
    const list = moreCell('NOTICE')
    const nav = list.slice(list.indexOf(`aria-label="${NOTICE_KIND_LABELS.app} 목록"`))
    const listed = [...nav.slice(0, nav.indexOf('</nav>')).matchAll(/<a [^>]*>(.*?)<\/a>/g)].map((match) => textOf(match[1]))

    expect(listed.length).toBeGreaterThan(3)
    expect(lines).toEqual(listed.slice(0, 3))
  })

  // 설정의 캐릭터 관리에는 그 창에서 고른 캐릭터 수가 있다. 따로 적으면 카드와 목록의 수가 갈린다
  it('설정의 캐릭터 관리에 적은 수는 캐릭터 관리 장면의 선택된 캐릭터 줄 수와 같다', () => {
    const settings = textOf(moreCell('설정'))
    const manage = moreCell('캐릭터 관리')
    const selected = manage.slice(manage.indexOf('aria-label="선택된 캐릭터"')).match(/<li draggable="true"/g) ?? []

    expect(selected.length).toBeGreaterThan(0)
    expect(settings).toContain(`캐릭터 관리 ${selected.length}개`)
  })
})

describe('Web/유틸리티', () => {
  /** 유틸리티 페이지의 라이트 열 칸 하나를 그린 HTML */
  function utilityCell(scene) {
    const page = loaded.pages.find((entry) => entry.name === 'Web/유틸리티')
    if (page === undefined) throw new Error('Web/유틸리티 페이지 정의가 없다')
    const cell = page.rows
      .flat()
      .flatMap((board) => loaded.layout(board).cells)
      .find((entry) => entry.key === `light-${scene}`)
    if (cell === undefined) throw new Error(`칸이 없다: ${scene}`)
    return loaded.renderCell(cell)
  }

  /** 처음 맞는 요소의 글. 없으면 빈 글 */
  function firstText(html, pattern) {
    return textOf(html.match(pattern)?.[1] ?? '')
  }

  // 목록에서 고른 줄과 오른쪽 상세는 한 아이템의 시세를 그린다. 상세 시세를 따로 적으면 두 곳의 이름 · 기준가가 갈린다
  it.each(['MASPI · 장비', 'MASPI · 소비'])('%s 장면의 오른쪽 상세 머리는 목록에서 고른 줄의 이름 · 기준가와 같다', (scene) => {
    const html = utilityCell(scene)
    const row = [...html.matchAll(/<button[^>]*aria-pressed="true"[^>]*>(.*?)<\/button>/g)].map((match) => match[1]).find((inner) => inner.includes('범위 ')) ?? ''
    const name = firstText(row, /<span class="truncate text-sm font-bold text-text">(.*?)<\/span>/)
    const price = firstText(row, /<span class="text-sm font-bold text-text">(.*?)<\/span>/)

    expect(name).not.toBe('')
    expect(firstText(html, /<h2 class="[^"]*text-base font-bold text-text">(.*?)<\/h2>/)).toBe(name)
    expect(firstText(html, /<p class="text-2xl font-bold text-text tabular-nums">(.*?)<\/p>/)).toBe(price)
  })

  // 계산 기록 창의 열린 기록은 지금 계산기와 같은 보스를 든다. 기록을 따로 적으면 창의 금액과 계산기 총액이 갈린다
  it('계산 기록 창의 열려 있는 기록 금액은 계산기 장면의 주간 보스 예상 수입과 같다', () => {
    const page = utilityCell('주간 보스 수입 계산기 · 기본')
    const total = firstText(page.slice(page.indexOf('aria-label="주간 보스 예상 수입"')), /<span class="text-2xl font-bold tabular-nums text-text">(.*?)<\/span>/)
    const records = utilityCell('주간 보스 수입 계산기 · 계산 기록')
    const opened = records.slice(records.indexOf('열려 있음'))

    expect(total).not.toBe('')
    expect(firstText(opened, /<span class="shrink-0 text-lg font-bold text-text tabular-nums">(.*?)<\/span>/)).toBe(total)
  })
})

describe('Web/Modal', () => {
  // 창 목록은 각 페이지 정의가 내보낸 창 칸을 놓는다. 칸을 다시 적으면 화면 페이지를 고칠 때 목록만 옛 값으로 남는다
  it('섹션마다 그 페이지 정의가 내보낸 창 칸을 모두 같은 차례로 놓고, 그 페이지를 페이지 표의 draws 에 적는다', () => {
    const modal = loaded.pages.find((page) => page.name === 'Web/Modal')
    const placed = modal.rows.flat().flatMap((board) => board.items)
    const drawing = loaded.pages.filter((page) => (page.modals ?? []).length > 0)
    const exported = drawing.flatMap((page) => page.modals)

    expect(drawing.length).toBe(12)
    expect(placed.map((item) => item.name)).toEqual(exported.map((item) => item.name))
    expect(placed.filter((item, index) => item !== exported[index]).map((item) => item.name)).toEqual([])
    expect([...pages.pages['Web/Modal'].draws].sort()).toEqual(drawing.map((page) => page.name).sort())
  })

  // 창의 단계와 FAQ 는 칸을 그린 뒤 단추를 눌러 연다. 창만 그린 칸에 그 단추가 없으면 캔버스에서만 단계가 열리지 않는다
  it('단추를 눌러 여는 창 칸마다 누를 첫 단추가 그 칸에 있다', () => {
    const scenes = pressedScenes('Web/Modal')
    expect(scenes.length).toBeGreaterThan(0)
    expect(missingFirstPress(scenes)).toEqual([])
  })
})
