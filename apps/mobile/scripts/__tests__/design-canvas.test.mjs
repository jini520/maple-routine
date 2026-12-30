// 화면 캔버스. 앱 화면은 `design-system/screens/` 의 화면 판으로 다시 그리고 `design-canvas.mjs build` 로 묶어 올리므로, 앱 화면과 이름이
// 갈린 화면 판 · 맡은 페이지가 없는 화면 파일 · 던지는 장면 · 캔버스에 실리지 않는 묶음 · 테마가 섞이는 테마 상자를 여기서 잡는다.
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import vm from 'node:vm'

import * as React from 'react'
import { act, createElement } from 'react'
import * as ReactDOM from 'react-dom'
import { renderToStaticMarkup } from 'react-dom/server'
import ts from 'typescript'

import { ThemeScope, themeVariables } from '../../design-system/canvas/ThemeScope'
import { useThemeAppearance } from '../../design-system/theme'
import themes from '../../src/data/job-themes.json'
import { inlineImageFiles } from '../../../../scripts/design-inline-images.mjs'
import { buildAppTokens } from '../app-tokens'
import { CANVAS_DIR, SCREENS_DIR, appScreenFiles, readPages, screenFiles } from '../design-record.mjs'
import { CANVAS_LIMITS, SCREENS_NAMESPACE, buildCanvasFiles, buildScreensBundle, buildScreensStyles, canvasAppImages, loadCanvas, mergeIndex } from '../design-canvas.mjs'
import { POPOVER_GAP } from '../../src/components/molecules/Popover/popover-shape'
import { resolveBottomBarSpace } from '../../src/lib/bottom-bar-metrics'
import { FAB_LIFT_PX, resolveFabPlacement } from '../../src/lib/fab-metrics'
import { DESIGN_BAR_EDGE, DESIGN_BOTTOM_SAFE_AREA_PX, DESIGN_SCREEN_LAYOUT } from '../../design-system/device'

// jest 가 이 파일을 CJS 로 바꿔 돌려서 `__dirname` 이 있다. 실행한 폴더가 아니라 이 파일 기준으로 앱 폴더를 잡는다.
const ROOT = join(__dirname, '..', '..')

// jsdom 은 ESM 전용 패키지를 가져와서 jest 의 require 로는 못 읽는다. jest 가 갈아 끼우지 않은 node 의 require 로 읽는다
const { JSDOM } = process.getBuiltinModule('node:module').createRequire(__filename)('jsdom')

/** 캔버스에 함께 올리는 그림의 주소. node 에서 그리면 묶음 자리를 몰라서 두 단계 위(`../../`)를 쓴다(`design-system/demo.ts`) */
const CANVAS_IMAGE = /^(\.\.\/\.\.\/(game-images\/[0-9a-f]{64}\.(png|webp|jpg)|demo-images\/[\w-]+\.png|app-images\/[\w-]+\/[\w-]+\.png)$|data:image\/)/

/** 상대 경로로 가져오는 소스 파일 */
function resolveSource(from, spec) {
  const base = join(dirname(from), spec)
  return [`${base}.ts`, `${base}.tsx`, join(base, 'index.ts'), join(base, 'index.tsx')].find((path) => existsSync(path))
}

/** 파일이 내보내는 부품 이름. 대문자 하나와 소문자로 시작하는 함수 · 변수 · 클래스 이름이다. 대문자만 쓴 상수는 표라서 뺀다 */
function exportedComponents(file) {
  const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, false, ts.ScriptKind.TSX)
  const names = []
  for (const statement of source.statements) {
    if (ts.isExportDeclaration(statement)) {
      if (statement.isTypeOnly || statement.moduleSpecifier === undefined) continue
      const clause = statement.exportClause
      if (clause === undefined) names.push(...exportedComponents(resolveSource(file, statement.moduleSpecifier.text)))
      else if (ts.isNamedExports(clause)) names.push(...clause.elements.filter((element) => !element.isTypeOnly).map((element) => element.name.text))
      continue
    }
    if (!statement.modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword)) continue
    if ((ts.isFunctionDeclaration(statement) || ts.isClassDeclaration(statement)) && statement.name !== undefined) names.push(statement.name.text)
    if (ts.isVariableStatement(statement)) {
      for (const declaration of statement.declarationList.declarations) if (ts.isIdentifier(declaration.name)) names.push(declaration.name.text)
    }
  }
  return names.filter((name) => /^[A-Z][a-z]/.test(name))
}

/**
 * 칸 하나를 jsdom 문서에 그린 상자. 효과 · 포털까지 돈 뒤의 DOM 이다. 그리는 동안만 브라우저 전역을 jsdom 으로 채운다. `prepare` 는 그리기 전에
 * jsdom 창을 고치는 자리다(jsdom 은 자리를 재지 않아 상자의 자리를 정해 준다)
 * @example const box = await renderInDom(cell.render())
 */
async function renderInDom(element, prepare) {
  const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true })
  prepare?.(dom.window)
  const globals = {
    window: dom.window,
    document: dom.window.document,
    navigator: dom.window.navigator,
    getComputedStyle: dom.window.getComputedStyle.bind(dom.window),
    MutationObserver: dom.window.MutationObserver,
    requestAnimationFrame: dom.window.requestAnimationFrame.bind(dom.window),
    cancelAnimationFrame: dom.window.cancelAnimationFrame.bind(dom.window),
    ResizeObserver: class {
      observe() {}
      disconnect() {}
    },
    IS_REACT_ACT_ENVIRONMENT: true,
  }
  const saved = Object.fromEntries(Object.keys(globals).map((key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)]))
  Object.assign(globalThis, globals)
  try {
    // 문서가 있는지는 React DOM 을 처음 읽을 때 정해진다. 브라우저 전역을 채운 뒤에 읽는다
    const { createRoot } = require('react-dom/client')
    const box = dom.window.document.createElement('div')
    dom.window.document.body.append(box)
    // 그리다 던진 것이 여럿이면 act 가 묶어 던진다. 첫 것을 꺼내야 무엇이 던졌는지 보인다
    try {
      await act(async () => createRoot(box).render(element))
    } catch (error) {
      throw error.errors?.[0] ?? error
    }
    return box
  } finally {
    for (const [key, descriptor] of Object.entries(saved)) {
      if (descriptor === undefined) delete globalThis[key]
      else Object.defineProperty(globalThis, key, descriptor)
    }
  }
}

/** 맡은 경로(`today/` 는 폴더, 나머지는 파일)에 드는지 */
const ownedBy = (owns, file) => owns.some((own) => (own.endsWith('/') ? file.startsWith(own) : file === own))

describe('페이지 표', () => {
  const pages = readPages(ROOT)
  const files = appScreenFiles(ROOT)

  // 맡은 페이지가 없는 화면 파일은 고쳐도 기록이 막지 않는다. 그리지 않는 파일이면 그 까닭을 적어 둔다
  it('앱 화면 파일은 모두 한 페이지가 맡거나, 그리지 않는 까닭과 함께 적혀 있다', () => {
    const problems = files.flatMap((file) => {
      const owners = Object.entries(pages.pages)
        .filter(([, page]) => ownedBy(page.owns, file))
        .map(([name]) => name)
      if (file in pages.unowned) owners.push('그리지 않음')
      return owners.length === 1 ? [] : [`${file}: ${owners.join(', ') || '없음'}`]
    })

    expect(files.length).toBeGreaterThan(200)
    expect(problems).toEqual([])
  })

  it('맡은 경로와 그리지 않는 파일은 지금 있는 앱 화면 파일을 가리키고, 그리지 않는 까닭이 비어 있지 않다', () => {
    const owns = Object.values(pages.pages).flatMap((page) => page.owns)

    expect(owns.filter((own) => !files.some((file) => ownedBy([own], file)))).toEqual([])
    expect(Object.keys(pages.unowned).filter((file) => !files.includes(file))).toEqual([])
    expect(Object.entries(pages.unowned).filter(([, reason]) => reason.length < 10)).toEqual([])
  })

  // 쓰는 파일은 다른 페이지가 맡은 파일이다. 자기가 맡은 파일이나 그리지 않는 파일을 적으면 어느 페이지가 그 파일을 그리는지 갈린다
  it('페이지가 쓰는 파일은 지금 있는 앱 화면 파일이고, 다른 페이지가 맡은 파일이다', () => {
    const problems = Object.entries(pages.pages).flatMap(([name, page]) =>
      (page.uses ?? []).flatMap((file) => {
        if (!files.includes(file)) return [`${name}: ${file} 이 없다`]
        const owner = Object.entries(pages.pages).find(([, other]) => ownedBy(other.owns, file))?.[0]
        return owner === undefined || owner === name ? [`${name}: ${file} 의 주인 ${owner ?? '없음'}`] : []
      }),
    )

    expect(problems).toEqual([])
  })

  // 읽는 파일은 `src/app/` 밖에서 페이지가 그리는 값을 정하는 파일이다. `src/app/` 안의 파일은 맡거나 쓰는 파일로 적어야 어느 페이지가 그 파일을 그리는지 갈린다
  it('페이지가 읽는 파일은 src/app 밖에 지금 있는 src 파일이다', () => {
    const problems = Object.entries(pages.pages).flatMap(([name, page]) =>
      (page.reads ?? []).flatMap((file) => {
        if (file.startsWith('app/')) return [`${name}: ${file} 은 src/app 안이다`]
        return existsSync(join(ROOT, 'src', file)) ? [] : [`${name}: ${file} 이 없다`]
      }),
    )

    expect(problems).toEqual([])
  })

  // 놓는 페이지는 칸을 내보내는 다른 페이지다. 없는 페이지를 적으면 기록이 그 페이지의 변화를 보지 못한다
  it('페이지가 놓는 페이지는 자기가 아닌 페이지 표의 페이지다', () => {
    const problems = Object.entries(pages.pages).flatMap(([name, page]) =>
      (page.draws ?? []).filter((other) => other === name || !(other in pages.pages)).map((other) => `${name}: ${other}`),
    )

    expect(problems).toEqual([])
  })

  // 캔버스 페이지의 이름은 Figma 페이지 이름이다. 정의 파일은 페이지 표의 `file` 이름으로만 두어 기록이 그 정의를 본다
  it('페이지 정의는 페이지 표의 페이지 하나에 대응하고, 캔버스 페이지의 이름이 그 페이지 이름이다', async () => {
    const loaded = await loadCanvas(ROOT)
    const defined = Object.entries(pages.pages)
      .filter(([, page]) => existsSync(join(ROOT, CANVAS_DIR, `${page.file}.tsx`)))
      .map(([name]) => name)

    expect(defined.length).toBeGreaterThan(0)
    expect(loaded.pages.map((page) => page.name)).toEqual(defined)
  }, 60_000)
})

describe('화면 판', () => {
  const pages = readPages(ROOT)
  const screens = screenFiles(ROOT)

  // 화면 판은 앱 화면과 같은 경로 · 이름으로 둔다. 앱 화면을 고친 사람이 같은 경로에서 화면 판을 찾는다
  it('화면 판마다 같은 경로의 앱 화면 파일이 있고, 그 파일이 내보내는 부품을 모두 같은 이름으로 내보낸다', async () => {
    const loaded = await loadCanvas(ROOT)
    const problems = screens.flatMap((file) => {
      const app = join(ROOT, 'src', 'app', file)
      if (!existsSync(app)) return [`${file}: 앱 화면 파일이 없다`]
      const exported = loaded.screenExports[file] ?? []
      // 앱 화면에서 떼어 낸 그리는 부분(`XxxView`)은 화면 판 그 자체다. 화면 판은 저장소를 읽지 않고 받은 값을 그리기만 한다
      const isDrawn = (name) => exported.includes(name) || (/View$/.test(name) && ['Screen', ''].some((end) => exported.includes(name.replace(/View$/, end))))
      return exportedComponents(app)
        .filter((name) => !isDrawn(name))
        .map((name) => `${file}: ${name}`)
    })

    expect(screens.length).toBeGreaterThan(0)
    expect(problems).toEqual([])
  }, 60_000)

  // 기록은 페이지가 맡거나 쓰는 경로의 화면 판만 본다. 그 페이지가 그려지지 않으면 그 화면 판을 고쳐도 아무것도 막지 않는다
  it('화면 판은 정의가 있는 페이지가 맡거나 쓰는 경로에 있다', () => {
    const drawn = Object.values(pages.pages).filter((page) => existsSync(join(ROOT, CANVAS_DIR, `${page.file}.tsx`)))

    expect(screens.filter((file) => !drawn.some((page) => ownedBy([...page.owns, ...(page.uses ?? [])], file)))).toEqual([])
    expect(existsSync(join(ROOT, SCREENS_DIR))).toBe(true)
  })
})

describe('캔버스 화면', () => {
  // 캔버스 화면은 캔버스에서 브라우저가 그린다. 여기서 던지면 캔버스에서도 그 칸이 비어 보인다
  it('캔버스 화면마다 칸을 적힌 테마로 그리면 던지지 않고 내용이 나온다', async () => {
    const loaded = await loadCanvas(ROOT)
    const problems = []
    for (const page of loaded.pages) {
      for (const board of page.rows.flat()) {
        for (const cell of loaded.layout(board).cells) {
          try {
            if (loaded.renderCell(cell).length < 200) problems.push(`${board.title} · ${cell.label}: 빈 칸`)
          } catch (error) {
            problems.push(`${board.title} · ${cell.label}: ${error.message}`)
          }
        }
      }
    }

    expect(problems).toEqual([])
  }, 120_000)

  it('캔버스 화면은 캔버스가 받는 크기 안이고, 캔버스 화면의 id 가 겹치지 않는다', async () => {
    const loaded = await loadCanvas(ROOT)
    const boards = loaded.pages.flatMap((page) => page.rows.flat())
    const oversize = boards
      .map((board) => ({ board, size: loaded.layout(board) }))
      .filter(({ size }) => size.width > CANVAS_LIMITS.board || size.height > CANVAS_LIMITS.board || size.width < 40 || size.height < 40)
      .map(({ board, size }) => `${board.title}: ${size.width} × ${size.height}`)

    expect(oversize).toEqual([])
    expect(new Set(boards.map((board) => board.id)).size).toBe(boards.length)
    expect(boards.every((board) => /^[a-z0-9-]+$/.test(board.id))).toBe(true)
  }, 60_000)

  // 부품 칸은 그림보다 이름이 긴 것이 있다(48px 버튼). 그림 폭으로만 자리를 잡으면 이름 줄이 옆 칸 이름 위로 겹친다
  it('부품 칸의 이름 줄은 같은 줄의 다음 칸과 캔버스 화면의 오른쪽 여백에 닿지 않는다', async () => {
    const loaded = await loadCanvas(ROOT)
    // 13px 이름 줄에서 글자가 차지하는 가장 좁은 어림. 한글은 글자 크기에 가깝고 영문 · 숫자 · 기호는 그 절반쯤이다
    const narrowest = (label) => [...label].reduce((sum, char) => sum + (char.charCodeAt(0) < 128 ? 6 : 12), 0)
    const touching = []
    for (const board of loaded.pages.flatMap((page) => page.rows.flat()).filter((board) => board.kind === 'parts')) {
      const { width, cells } = loaded.layout(board)
      cells.forEach((cell, i) => {
        const next = cells[i + 1]
        const end = cell.x + Math.max(cell.width, narrowest(cell.label))
        const limit = next !== undefined && next.y === cell.y ? next.x : width - 40
        if (end > limit) touching.push(`${board.title} · ${cell.label}`)
      })
    }

    expect(touching).toEqual([])
  }, 60_000)

  // 캔버스는 밖의 그림 주소를 불러오지 않는다. 그림은 함께 올리는 `game-images/` · `demo-images/` · `app-images/` 이거나 data URI 여야 보인다
  it('칸이 그리는 그림은 캔버스에 함께 올리는 그림이거나 data URI 다', async () => {
    const loaded = await loadCanvas(ROOT)
    const outside = []
    for (const board of loaded.pages.flatMap((page) => page.rows.flat())) {
      for (const cell of loaded.layout(board).cells) {
        const html = loaded.renderCell(cell)
        const urls = [...html.matchAll(/(?:src|href)="([^"]*)"|url\((?:&quot;)?([^)&]*)(?:&quot;)?\)/g)].map((match) => match[1] ?? match[2])
        for (const url of urls) if (!url.startsWith('#') && !CANVAS_IMAGE.test(url)) outside.push(`${board.title} · ${cell.label}: ${url.slice(0, 80)}`)
      }
    }

    expect(outside).toEqual([])
  }, 120_000)

  // 앱의 동작 칸은 넥슨이 동작마다 주는 그림이다. 캔버스는 그 주소를 불러오지 못해서, 칸이 캐릭터 그림 한 장을 같이 쓰면 모든 칸이 같은 자세로 보인다
  it('대표 캐릭터 동작 시트의 칸은 칸마다 제 행동 · 표정의 데모 그림을 쓴다', async () => {
    const loaded = await loadCanvas(ROOT)
    const cells = loaded.pages
      .find((page) => page.name === 'App/today')
      .rows.flat()
      .flatMap((board) => loaded.layout(board).cells)
      .filter((cell) => cell.label.startsWith('FigureMotionSheet'))
    const tiles = cells.flatMap((cell) =>
      [...loaded.renderCell(cell).matchAll(/data-testid="figure-motion-layer-(\w+)"[^>]*?src="([^"]+)"/g)].map((match) => [match[1], match[2]]),
    )

    expect(cells.length).toBe(2)
    expect(tiles.length).toBeGreaterThan(40)
    expect(tiles.filter(([code, src]) => !src.endsWith(`demo-images/adele-look-${code}.png`))).toEqual([])
  }, 60_000)

  // 앱은 ＋ 를 포털로 하단 바 뒤에 그려 바까지 덮는다. 화면 안에 그리면 뒤에 그리는 하단 바 아래에 깔려 스크림이 바를 덮지 못한다
  it('탭 화면에서 바 위 층(＋ 스크림)은 하단 바 뒤에 그려진다', async () => {
    const loaded = await loadCanvas(ROOT)
    const cell = loaded.pages
      .flatMap((page) => page.rows.flat())
      .flatMap((board) => loaded.layout(board).cells)
      .find((one) => one.label.endsWith('추가 메뉴 열림'))
    const box = await renderInDom(cell.render())
    const bar = box.querySelector('[data-testid="bottom-bar"]')
    const scrim = box.querySelector('[data-testid="speed-dial-scrim"]')

    expect(bar).not.toBeNull()
    expect(scrim).not.toBeNull()
    expect(bar.compareDocumentPosition(scrim) & bar.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  }, 60_000)

  // 앱의 하위 페이지는 루트 스택에 쌓여 하단 바가 없고, 화면마다 배경 그림을 든다. 탭 셸로 그리면 저장 바 위에 하단 바가 겹친다
  it('하위 페이지 장면은 하단 바 없이 테마 배경 그림 위에 그린다', async () => {
    const loaded = await loadCanvas(ROOT)
    // 배경 그림은 배경을 선언한 테마(혼테일)에서만 선다
    const cell = loaded.pages
      .flatMap((page) => page.rows.flat())
      .flatMap((board) => loaded.layout(board).cells)
      .find((one) => one.label === '혼테일 · 컨텐츠 관리 · 일일')
    const html = loaded.renderCell(cell)

    expect(html).not.toContain('data-testid="bottom-bar"')
    expect(html).toContain('data-testid="theme-backdrop"')
    expect(html).toContain('data-testid="content-manage-action-bar"')
  }, 60_000)

  // Figma 가 공용 부품을 한 화면의 값으로 그린 칸은 그 화면 판이 내보내는 값으로 그린다. 칸에 값을 따로 적으면 화면과 칸이 갈린다
  it('화면의 값으로 그린 레일 칸은 같은 테마의 화면 장면과 같은 레일을 그린다', async () => {
    const loaded = await loadCanvas(ROOT)
    const cells = loaded.pages.flatMap((page) => page.rows.flat()).flatMap((board) => loaded.layout(board).cells)
    // React 가 문서마다 매기는 `useId` 값(`:r0:`, 버전에 따라 겹화살괄호로 감싼 `r0`)은 앞에 그린 부품 수에 따라 달라서 뺀다
    const railOf = async (label) => {
      const box = await renderInDom(cells.find((one) => one.label === label).render())
      return box.querySelector('[data-testid="character-rail"]')?.outerHTML.replace(/[:\u00ab]r[0-9a-z]+[:\u00bb]/g, '') ?? ''
    }
    const pairs = [
      ['CharacterRail · 컨텐츠', '머쉬맘 · 일일'],
      ['CharacterRail · 컨텐츠 관리', '머쉬맘 · 컨텐츠 관리 · 일일'],
      ['CharacterRail · 메이플 ID', '머쉬맘 · 공유'],
      ['CharacterRail · 보스', '머쉬맘 · 전체 · 맨 위'],
    ]

    for (const [part, scene] of pairs) {
      const rail = await railOf(part)
      expect([part, rail.length > 200]).toEqual([part, true])
      expect([part, rail]).toEqual([part, await railOf(scene)])
    }
  }, 60_000)

  // 앱은 누른 트리거를 재서 팝오버를 띄운다. 장면도 연 트리거를 재야 화면이 바뀌어도 팝오버가 트리거 아래에 선다
  it('팝오버가 열린 장면은 연 트리거를 재서 그 아래에 팝오버를 띄운다', async () => {
    const loaded = await loadCanvas(ROOT)
    const cells = loaded.pages.flatMap((page) => page.rows.flat()).flatMap((board) => loaded.layout(board).cells)
    const trigger = { left: 293, top: 257, width: 70, height: 30 }
    const scenes = [
      ['머쉬맘 · 총 수입 자세히', 'item-revenue-popover'],
      ['머쉬맘 · 월드별 결정석', 'world-crystal-breakdown'],
      ['머쉬맘 · 캐릭터 아이템 수입', 'item-revenue-popover'],
    ]

    for (const [label, popover] of scenes) {
      const cell = cells.find((one) => one.label === label)
      expect([label, cell === undefined]).toEqual([label, false])
      // 연 트리거만 그 자리에 서고 나머지 상자는 장면의 왼쪽 위 끝에 선다
      const box = await renderInDom(cell.render(), (window) => {
        window.HTMLElement.prototype.getBoundingClientRect = function () {
          const rect = this.hasAttribute('data-popover-anchor') ? trigger : { left: 0, top: 0, width: 0, height: 0 }
          return { ...rect, x: rect.left, y: rect.top, right: rect.left + rect.width, bottom: rect.top + rect.height }
        }
      })

      expect([label, box.querySelectorAll('[data-popover-anchor]').length]).toEqual([label, 1])
      expect([label, box.querySelector(`[data-testid="${popover}"]`)?.style.top]).toEqual([label, `${trigger.top + trigger.height + POPOVER_GAP}px`])
    }
  }, 60_000)

  // 앱의 떠 있는 원은 하단 바 위로 뜬다. 바를 모르고 화면 끝에 세우면 바의 오른쪽 칸을 덮는다
  it('탭 화면의 떠 있는 원은 앱처럼 하단 바 위에 서고, 바가 없는 부품 칸에서는 칸 끝에서 뜬다', async () => {
    const loaded = await loadCanvas(ROOT)
    // 장면 이름은 페이지마다 겹친다(가계부에도 `주간 · 맨 위` 가 있다). 보스 수입 페이지의 칸에서 찾는다
    const profit = loaded.pages.find((page) => page.name === 'App/보스 수입')
    const cells = profit.rows.flat().flatMap((board) => loaded.layout(board).cells)
    const tab = resolveFabPlacement({
      layout: DESIGN_SCREEN_LAYOUT,
      bottomSafeAreaPx: DESIGN_BOTTOM_SAFE_AREA_PX,
      barSpacePx: resolveBottomBarSpace(DESIGN_SCREEN_LAYOUT, DESIGN_BAR_EDGE).spacePx,
    })

    for (const [label, bottom] of [
      ['머쉬맘 · 주간 · 맨 위', tab.bottomPx],
      ['DropPriceFab', FAB_LIFT_PX],
    ]) {
      const cell = cells.find((one) => one.label === label)
      const box = await renderInDom(cell.render())
      expect([label, box.querySelector('[data-testid="drop-price-fab"]')?.style.bottom]).toEqual([label, `${bottom}px`])
    }
  }, 60_000)

  // 앱은 칸 금액과 그날 합계를 같은 기록에서 센다. 장면의 두 값이 갈리면 한 화면에서 같은 날의 돈이 둘로 읽힌다
  it('가계부 장면의 고른 날 칸 금액은 그날 합계 카드의 수입 · 지출과 같다', async () => {
    const loaded = await loadCanvas(ROOT)
    const cashbook = loaded.pages.find((page) => page.name === 'App/가계부')
    const cells = cashbook.rows
      .flat()
      .filter((board) => board.kind === 'screens')
      .flatMap((board) => loaded.layout(board).cells)
      .filter((cell) => cell.label.startsWith('머쉬맘 · '))

    const checked = []
    for (const cell of cells) {
      const box = await renderInDom(cell.render())
      const total = box.querySelector('[data-testid="cashbook-day-total"]')
      if (total === null) continue
      const [, month, day] = /(\d+)월 (\d+)일/.exec(box.querySelector('[data-testid="cashbook-selected-day"]').textContent)
      const dateKey = `-${month.padStart(2, '0')}-${day.padStart(2, '0')}`
      // 칸은 0 인 금액을 비워 두고 합계 카드는 0 을 적는다. 보스 기록만 선 날은 지출 칸이 비어 있다
      const calendar = ['income', 'expense']
        .map((kind) => box.querySelector(`[data-testid^="calendar-${kind}-"][data-testid$="${dateKey}"]`).textContent)
        .map((text) => (text.trim() === '' ? '0' : text))
      const halves = [...total.firstElementChild.children].map((half) => half.lastElementChild.textContent)
      expect([cell.label, ...calendar]).toEqual([cell.label, ...halves])
      checked.push(cell.label)
    }
    expect(checked.length).toBeGreaterThan(3)
  }, 120_000)

  // 가계부와 통계는 한 데모 장부를 함께 그린다. 페이지마다 금액을 따로 적으면 같은 주 · 같은 달의 순수익이 두 페이지에서 갈린다
  it('가계부와 통계의 같은 기간 장면은 기간 순수익 · 수입 · 지출이 같다', async () => {
    const loaded = await loadCanvas(ROOT)
    const cellOf = (pageName, label) =>
      loaded.pages
        .find((page) => page.name === pageName)
        .rows.flat()
        .filter((board) => board.kind === 'screens')
        .flatMap((board) => loaded.layout(board).cells)
        .find((cell) => cell.label === label)
    /** 기간 합계 세 값. 부호 글자는 화면마다 달라 숫자와 단위만 남긴다 */
    const totalsOf = (box, ids) => ids.map((id) => box.querySelector(`[data-testid="${id}"]`).textContent.replace(/[^0-9.,억조만]/g, ''))

    for (const label of ['머쉬맘 · 주간 · 맨 위', '머쉬맘 · 월간 · 맨 위']) {
      const cashbook = await renderInDom(cellOf('App/가계부', label).render())
      const stats = await renderInDom(cellOf('App/통계', label).render())
      const sources = stats.querySelector('[data-testid="stats-summary"]').querySelectorAll('.text-xs.font-semibold')
      expect([label, ...totalsOf(stats, ['stats-summary-net']), ...[...sources].map((source) => source.textContent.replace(/[^0-9.,억조만]/g, ''))]).toEqual([
        label,
        ...totalsOf(cashbook, ['cashbook-summary-net', 'cashbook-summary-income', 'cashbook-summary-expense']),
      ])
    }
  }, 120_000)

  // 인벤토리의 사냥 조각은 통계와 같은 데모 장부의 조각 이동에서 센다. 따로 적으면 두 페이지의 보유 조각이 갈린다
  it('인벤토리의 사냥 조각 칸은 통계 사냥 카드의 보유 조각과 같은 수다', async () => {
    const loaded = await loadCanvas(ROOT)
    const cellOf = (pageName, label) =>
      loaded.pages
        .find((page) => page.name === pageName)
        .rows.flat()
        .filter((board) => board.kind === 'screens')
        .flatMap((board) => loaded.layout(board).cells)
        .find((cell) => cell.label === label)
    const inventory = await renderInDom(cellOf('App/인벤토리', '머쉬맘 · 전체').render())
    const stats = await renderInDom(cellOf('App/통계', '머쉬맘 · 주간 · 맨 위').render())
    const hunt = [...inventory.querySelectorAll('[data-testid^="inventory-cell-"]')].find((cell) => cell.getAttribute('aria-label').includes('사냥'))

    expect(hunt.getAttribute('aria-label').match(/([\d,]+)개$/)[1]).toBe(
      stats.querySelector('[data-testid="stats-hunt-held"]').textContent.match(/([\d,]+)개/)[1].replace(/,/g, ''),
    )
  }, 120_000)

  // 캔버스 빌드는 정적 HTML 에 든 게임 그림만 모은다. 격자가 폭을 재기 전에 칸을 그리지 않으면 격자에만 나오는 그림이 빠진다
  it('인벤토리 화면 장면의 정적 HTML 은 격자의 칸을 모두 그린다', async () => {
    const loaded = await loadCanvas(ROOT)
    const cell = loaded.pages
      .find((page) => page.name === 'App/인벤토리')
      .rows.flat()
      .filter((board) => board.kind === 'screens')
      .flatMap((board) => loaded.layout(board).cells)
      .find((one) => one.label === '머쉬맘 · 전체')

    expect(loaded.renderCell(cell).match(/data-testid="inventory-cell-\d+"/g)).toHaveLength(5)
  }, 120_000)

  // 연 계산 기록은 계산기에 지금 열린 값이다. 두 장면이 보스를 따로 적으면 연 기록의 합계와 계산기의 합계가 갈린다
  it('유틸리티의 계산기 합계는 연 계산 기록의 합계와 같고, 보스가 없는 캐릭터를 골라도 같다', async () => {
    const loaded = await loadCanvas(ROOT)
    const cells = loaded.pages
      .find((page) => page.name === 'App/유틸리티')
      .rows.flat()
      .filter((board) => board.kind === 'screens')
      .flatMap((board) => loaded.layout(board).cells)
    const render = (label) => renderInDom(cells.find((cell) => cell.label === label).render())
    const calculator = await render('머쉬맘 · 주간 보스 수입 계산기')
    const empty = await render('머쉬맘 · 주간 보스 수입 계산기 · 보스 없음')
    const records = await render('머쉬맘 · 계산 기록')
    const opened = [...records.querySelectorAll('[data-testid^="calculator-record-"]')].filter((row) => row.textContent.includes('열려 있음'))
    const total = calculator.querySelector('[data-testid="calculator-total"]').textContent

    expect(total).toMatch(/억/)
    expect(opened).toHaveLength(1)
    expect([opened[0].querySelector('.text-lg').textContent, empty.querySelector('[data-testid="calculator-total"]').textContent]).toEqual([total, total])
  }, 120_000)

  // MASPI 목록과 상세는 같은 날의 시세를 그린다. 따로 적으면 목록에서 누른 아이템의 값이 상세에서 바뀐다
  it('유틸리티의 MASPI 상세 장면은 소비 목록 장면의 그 아이템 줄과 기준가 · 범위가 같다', async () => {
    const loaded = await loadCanvas(ROOT)
    const cells = loaded.pages
      .find((page) => page.name === 'App/유틸리티')
      .rows.flat()
      .filter((board) => board.kind === 'screens')
      .flatMap((board) => loaded.layout(board).cells)
    const render = (label) => renderInDom(cells.find((cell) => cell.label === label).render())
    const list = await render('머쉬맘 · MASPI · 소비')
    const detail = await render('머쉬맘 · MASPI 상세 · 신념의 연마석')
    const row = list.querySelector('[data-testid="market-row-faith_whetstone"]')
    const price = detail.querySelector('[data-testid="maspi-item-price"]').textContent
    const range = [...detail.querySelectorAll('.text-xs.font-semibold')].find((label) => label.textContent === '범위').parentElement.nextElementSibling.textContent

    expect(row.textContent).toContain(price)
    expect(row.textContent).toContain(`범위 ${range}`)
  }, 120_000)
  // 더보기와 소식 전체는 같은 앱 공지를 그린다. 두 장면이 공지를 따로 적으면 더보기에서 누른 공지가 전체 목록의 차례와 갈린다
  it('더보기 맨 위의 NOTICE 세 줄은 소식 전체 · NOTICE 장면의 첫 세 줄과 같다', async () => {
    const loaded = await loadCanvas(ROOT)
    const cells = loaded.pages
      .find((page) => page.name === 'App/더보기')
      .rows.flat()
      .filter((board) => board.kind === 'screens')
      .flatMap((board) => loaded.layout(board).cells)
    const render = (label) => renderInDom(cells.find((cell) => cell.label === label).render())
    const rows = (root) => [...root.querySelectorAll('[data-testid="notice-row"]')].map((row) => row.textContent)
    const settings = rows(await render('머쉬맘 · 더보기 · 맨 위'))
    const notices = rows(await render('머쉬맘 · 소식 전체 · NOTICE'))

    expect(notices.length).toBeGreaterThan(3)
    expect(settings.slice(0, 3)).toEqual(notices.slice(0, 3))
  }, 120_000)

  // 설정의 배지는 캐릭터 관리에서 고른 캐릭터 수다. 따로 적으면 배지와 목록의 수가 갈린다
  it('설정의 캐릭터 관리 배지 수는 캐릭터 관리 장면의 선택된 캐릭터 줄 수와 같다', async () => {
    const loaded = await loadCanvas(ROOT)
    const cells = loaded.pages
      .find((page) => page.name === 'App/더보기')
      .rows.flat()
      .filter((board) => board.kind === 'screens')
      .flatMap((board) => loaded.layout(board).cells)
    const render = (label) => renderInDom(cells.find((cell) => cell.label === label).render())
    const settings = await render('머쉬맘 · 설정')
    const characters = await render('머쉬맘 · 캐릭터 관리')
    const row = [...settings.querySelectorAll('[role="button"]')].find((button) => button.textContent.startsWith('캐릭터 관리'))
    const selected = characters.querySelectorAll('[data-testid="character-manage-selected-row"]')

    expect(selected.length).toBeGreaterThan(0)
    expect(row.textContent).toBe(`캐릭터 관리${selected.length}개`)
  }, 120_000)

  // 확인 화면은 고르기 화면에서 방금 고른 것을 그린다. 두 장면에 값을 따로 적으면 확인 화면이 고르지 않은 등급을 보인다
  it('진입의 MVP 등급 확인 장면은 고르기 장면에서 고른 등급의 혜택과 적용 시작일을 계정마다 그린다', async () => {
    const loaded = await loadCanvas(ROOT)
    const cells = loaded.pages
      .find((page) => page.name === 'App/진입')
      .rows.flat()
      .filter((board) => board.kind === 'screens')
      .flatMap((board) => loaded.layout(board).cells)
    const render = (label) => renderInDom(cells.find((cell) => cell.label === label).render())
    const leaves = (root) => [...root.querySelectorAll('*')].filter((element) => element.children.length === 0).map((element) => element.textContent)
    const picked = leaves(await render('머쉬맘 · MVP 등급 고르기'))
    const confirmed = leaves(await render('머쉬맘 · MVP 등급 확인'))
    const benefits = (texts) => texts.filter((text) => /^경매장 수수료 \d+%/.test(text))
    const dates = (texts) => texts.filter((text) => /^\d+월 \d+일 \([월화수목금토일]\)$/.test(text))

    expect(benefits(confirmed)).toHaveLength(2)
    expect(benefits(confirmed)).toEqual(benefits(picked))
    expect(dates(confirmed)).toEqual(dates(picked))
  }, 120_000)

  // 창 목록은 각 페이지 정의가 내보낸 창 칸을 놓는다. 칸을 다시 적으면 화면 페이지를 고칠 때 목록만 옛 값으로 남는다
  it('App/Modal 은 페이지마다 창 · 시트 칸을 모두 같은 차례로 놓고, 그 페이지를 페이지 표의 draws 에 적는다', async () => {
    const loaded = await loadCanvas(ROOT)
    const modal = loaded.pages.find((page) => page.name === 'App/Modal')
    const placed = modal.rows.flat().flatMap((board) => board.items)
    const drawn = []
    for (const page of loaded.pages.filter((one) => one !== modal)) {
      const layers = page.rows
        .flat()
        .filter((board) => board.kind === 'parts' && board.id.endsWith('-layers'))
        .flatMap((board) => board.items)
      if (layers.length === 0) continue
      drawn.push(page.name)
      expect([page.name, placed.filter((item) => layers.includes(item)).map((item) => item.name)]).toEqual([page.name, layers.map((item) => item.name)])
    }

    expect(drawn.length).toBeGreaterThan(10)
    expect([...readPages(ROOT).pages['App/Modal'].draws].sort()).toEqual(drawn.sort())
  }, 60_000)

  // 앱은 태블릿의 세로와 가로에서 배치를 다르게 놓는다. 한쪽만 그리면 다른 쪽이 바뀌어도 그림에서 보이지 않는다
  it('App/태블릿 은 줄마다 세로와 가로 장면을 그리고, 줄의 수가 페이지 표의 draws 와 같다', async () => {
    const loaded = await loadCanvas(ROOT)
    const rows = loaded.pages
      .find((page) => page.name === 'App/태블릿')
      .rows.flat()
      .flatMap((board) => board.rows)
    const devices = rows.map((row) => [row.title, [...new Set(row.scenes.map((scene) => scene.device))].sort()])

    expect(devices).toEqual(rows.map((row) => [row.title, ['tablet-land', 'tablet-port']]))
    expect(rows).toHaveLength(readPages(ROOT).pages['App/태블릿'].draws.length)
  }, 60_000)

  // Figma 의 창 목록은 열 머리가 테마 이름이고 칸마다 그 열의 테마로 그린다
  it('App/Modal 의 캔버스 화면은 열 머리가 앱 테마 전부이고, 칸을 그 열의 테마로 그린다', async () => {
    const loaded = await loadCanvas(ROOT)
    const boards = loaded.pages.find((page) => page.name === 'App/Modal').rows.flat()

    expect(boards.length).toBeGreaterThan(10)
    for (const board of boards) {
      const layout = loaded.layout(board)
      const columns = new Map(layout.captions.map((caption) => [caption.x, caption.text]))
      expect([board.title, layout.captions.map((caption) => caption.text)]).toEqual([board.title, Object.keys(themes)])
      expect([board.title, layout.cells.filter((cell) => columns.get(cell.x) !== cell.theme).map((cell) => cell.key)]).toEqual([board.title, []])
    }
  }, 60_000)

  // 화면 장면에만 그린 창은 그 페이지 정의가 창 칸으로 함께 내보낸다. 칸이 장면과 다른 값을 쓰면 목록과 화면이 갈린다
  it('App/Modal 이 화면 장면의 창을 놓은 칸은 그 장면이 그린 창과 같은 글을 그린다', async () => {
    const loaded = await loadCanvas(ROOT)
    const cellsOf = (name) => loaded.pages.find((page) => page.name === name).rows.flat().flatMap((board) => loaded.layout(board).cells)
    const leaves = (html) => {
      const { document } = new JSDOM(`<body>${html}</body>`).window
      return [...document.body.querySelectorAll('*')].filter((element) => element.children.length === 0 && element.textContent !== '').map((element) => element.textContent)
    }
    const modal = cellsOf('App/Modal')
    const pairs = [
      ['App/today', '머쉬맘 · 로딩 (첫 회차 불러오는 중)', 'TodayLoadingModal'],
      ['App/보스 스케줄러', '머쉬맘 · 파티 인원 모달', 'BossScreen · BossManageScreen · PartySizeModal'],
      ['App/유틸리티', '머쉬맘 · 주간 보스 수입 계산기 · 파티 인원', 'BossProfitCalculatorScreen · PartySizeModal'],
    ]
    for (const [page, sceneLabel, item] of pairs) {
      const scene = leaves(loaded.renderCell(cellsOf(page).find((cell) => cell.label === sceneLabel)))
      const window = leaves(loaded.renderCell(modal.find((cell) => cell.key === `머쉬맘-${item}`)))
      expect(window).not.toEqual([])
      expect([item, window.filter((text) => !scene.includes(text))]).toEqual([item, []])
    }
  }, 120_000)

  // 묶음에 넣으면 한도를 넘는 앱 그림은 `build` 가 `assets/` 에서 옮겨 함께 올린다. 없는 경로를 가리키면 캔버스에서 그림이 빈다
  it('칸이 app-images/ 로 가리키는 앱 그림은 apps/mobile/assets/ 의 같은 경로에 있다', async () => {
    const images = canvasAppImages(await loadCanvas(ROOT))

    expect(images).toContain('splash/body-wide.png')
    expect(images.filter((image) => !existsSync(join(ROOT, 'assets', image)))).toEqual([])
  }, 120_000)

  // 캔버스 하나에 파일 512 개까지 둔다. 캔버스 화면 · 그림 · 두 디자인 시스템이 함께 든다
  it('캔버스 색인과 캔버스 화면은 캔버스 화면마다 한 파일이고, 색인의 크기가 그린 크기와 같다', async () => {
    const loaded = await loadCanvas(ROOT)
    const { index, artboards } = buildCanvasFiles(loaded)
    const boards = loaded.pages.flatMap((page) => page.rows.flat())

    expect(Object.keys(artboards).sort()).toEqual(Object.keys(index.boards).sort())
    expect(Object.keys(artboards).length).toBe(boards.length)
    for (const board of boards) {
      const path = `${board.id}.dc.html`
      const size = loaded.layout(board)
      expect([board.title, index.boards[path].w, index.boards[path].h]).toEqual([board.title, size.width, size.height])
      expect(artboards[path]).toContain(`component-from-global-scope="${SCREENS_NAMESPACE}.CanvasBoard"`)
    }
    expect(index.pages.map((page) => page.name)).toEqual(loaded.pages.map((page) => page.name))
    expect(Object.keys(artboards).length).toBeLessThan(CANVAS_LIMITS.files / 4)
  }, 60_000)

  // 앱과 웹 두 스크립트가 한 색인을 고친다. 한쪽이 통째로 바꾸면 다른 쪽 페이지가 캔버스에서 사라진다
  it('색인을 합치면 웹 페이지 · 캔버스 화면 · 설치한 디자인 시스템을 남기고, 앱 것만 바꿔 앞에 둔다', () => {
    const current = {
      v: 3,
      title: '메이플 루틴 화면',
      pages: [
        { id: 'page-1', name: 'App/옛 페이지' },
        { id: 'web-page-1', name: 'Web/today' },
      ],
      boards: {
        'old-parts.dc.html': { x: 0, y: 0, w: 10, h: 10, page: 'page-1' },
        'web-today-page.dc.html': { x: 0, y: 0, w: 20, h: 20, page: 'web-page-1' },
      },
      order: ['old-parts.dc.html', 'web-today-page.dc.html'],
      designSystems: [{ namespace: 'mapleapp' }, { namespace: 'mapleweb' }],
    }
    const index = {
      pages: [{ id: 'page-1', name: 'App/today' }],
      boards: { 'today-parts.dc.html': { x: 0, y: 0, w: 30, h: 30, page: 'page-1' } },
      order: ['today-parts.dc.html'],
    }

    expect(mergeIndex(current, index)).toEqual({
      v: 3,
      title: '메이플 루틴 화면',
      pages: [
        { id: 'page-1', name: 'App/today' },
        { id: 'web-page-1', name: 'Web/today' },
      ],
      boards: {
        'today-parts.dc.html': { x: 0, y: 0, w: 30, h: 30, page: 'page-1' },
        'web-today-page.dc.html': { x: 0, y: 0, w: 20, h: 20, page: 'web-page-1' },
      },
      order: ['today-parts.dc.html', 'web-today-page.dc.html'],
      designSystems: [{ namespace: 'mapleapp' }, { namespace: 'mapleweb' }],
    })
  })
})

describe('테마 상자', () => {
  // 캔버스는 `data-theme` 을 읽지 않는다. 상자가 단 값이 토큰과 다르면 캔버스의 화면이 디자인 시스템과 다른 색으로 그려진다
  it('테마 상자가 다는 색 변수는 앱 토큰이 그 테마에 내는 색과 같다', () => {
    const tokens = buildAppTokens({ appRoot: ROOT, synced: '2026-12-09' }).color
    const names = Object.keys(themes)

    for (const [index, name] of names.entries()) {
      const variables = Object.fromEntries(Object.entries(themeVariables(name)).map(([variable, value]) => [variable, value.toLowerCase()]))
      const expected = Object.fromEntries(tokens.tokens.map((token) => [`--${token.name}`, token.value[tokens.themes[index].id]]))
      expect([name, variables]).toEqual([name, expected])
    }
  })

  // 테마를 JS 로 읽는 부품(링의 색 · 판의 색)이 상자 밖의 테마를 읽으면 한 칸 안에서 클래스의 색과 JS 의 색이 갈린다
  it('테마 훅은 테마 상자 안에서 그 상자의 테마를 읽는다', () => {
    function Probe() {
      return createElement('i', null, useThemeAppearance().theme)
    }
    const html = renderToStaticMarkup(
      createElement('div', null, createElement(Probe), createElement(ThemeScope, { theme: '혼테일' }, createElement(Probe))),
    )

    expect(html).toContain(`<i>${Object.keys(themes)[0]}</i>`)
    expect(html).toContain('<i>혼테일</i>')
  })
})

describe('화면 묶음', () => {
  // 캔버스는 묶음을 `<script>` 안에 그대로 넣기도 해서 `</script` 나 `<!--` 가 있으면 문서가 거기서 끊긴다. RN 이 묶이면 묶음 전체가 멈춘다
  it('캔버스 화면 부품을 내보내고, 크기 한도 안이며, 문서를 끊는 글과 RN 모듈과 환경 변수의 값을 싣지 않는다', async () => {
    const { text, inputs } = await buildScreensBundle(ROOT)

    expect(text).toContain(`var ${SCREENS_NAMESPACE}=`)
    expect(text.length).toBeLessThan(CANVAS_LIMITS.bundle)
    expect(text).not.toMatch(/<\/script|<!--/i)
    expect(text).not.toMatch(/process\.env/)
    expect(inputs.filter((input) => /node_modules\/(react-native(-[\w-]+)?|nativewind|expo(-[\w-]+)?|@expo|@react-native[\w-]*)\//.test(input))).toEqual([])
  }, 60_000)

  // 캔버스는 묶음을 `blob:` 주소로 싣고, 캔버스 파일은 캔버스 실행 파일(`artifact-type/`)과 같은 판 폴더의 `project/` 에서만 내준다.
  // blob 주소를 기준 삼아 그림 자리를 셈하면 묶음이 실리다 멈추고 캔버스 화면이 모두 빈다. 묶음은 jsx 를 createElement 로 대신하므로,
  // 정적 자식 배열을 배열째 넘기면 React 가 자식마다 key 경고를 낸다
  it('캔버스처럼 blob 주소로 실어도 멈추지 않고, 그림을 캔버스 판 폴더의 project/app/ 에서 찾으며, 그릴 때 React 경고가 없다', async () => {
    const { text } = await buildScreensBundle(ROOT)
    const document = {
      currentScript: { src: 'blob:https://canvas.test/0f8c2d6e' },
      baseURI: 'https://canvas.test/appifact/today-parts.dc.html',
      scripts: [{ src: 'blob:https://canvas.test/5a1e' }, { src: 'https://canvas.test/_f/1796800753-1000/artifact-type/dc-runtime.js' }],
    }
    const context = vm.createContext({ React, ReactDOM, document, URL, console, setTimeout, clearTimeout })
    context.window = context
    vm.runInContext(text, context)

    const warnings = jest.spyOn(console, 'error').mockImplementation(() => undefined)
    try {
      const html = renderToStaticMarkup(createElement(context[SCREENS_NAMESPACE].CanvasBoard, { board: 'today-parts' }))
      const images = [...html.matchAll(/src="([^"]+)"/g)].map((match) => match[1]).filter((src) => !src.startsWith('data:'))
      expect(images.length).toBeGreaterThan(0)
      expect(images.filter((src) => !/^https:\/\/canvas\.test\/_f\/1796800753-1000\/project\/app\/(game-images|demo-images)\//.test(src))).toEqual([])
      expect(warnings.mock.calls.map((call) => String(call[0]).split('\n')[0])).toEqual([])
    } finally {
      warnings.mockRestore()
    }
  }, 60_000)

  // 그림을 모두 파일로 올리면 캔버스의 파일 한도(512개)를 넘는다. 묶음에 넣은 그림은 파일로 올리지 않으므로, 화면이 그 그림을 쓰지 않으면
  // 캔버스에서만 그림이 깨진다
  it('묶음에 넣은 그림은 화면이 파일 대신 그 그림을 그리고, 넣지 않은 그림은 파일을 가리킨다', async () => {
    const loaded = await loadCanvas(ROOT)
    const board = loaded.pages.flatMap((page) => page.rows.flat()).find((entry) => entry.id === 'content-scheduler-parts')
    const drawn = loaded.layout(board).cells.map((cell) => loaded.renderCell(cell)).join('')
    const [inlined, ...others] = [...inlineImageFiles(join(ROOT, '..', '..'))].filter((file) => drawn.includes(file))
    expect(others.length).toBeGreaterThan(0)

    const { text } = await buildScreensBundle(ROOT, { [inlined]: 'data:image/webp;base64,VElMRQ==' })
    const document = {
      currentScript: { src: 'blob:https://canvas.test/0f8c2d6e' },
      baseURI: 'https://canvas.test/appifact/content-scheduler-parts.dc.html',
      scripts: [{ src: 'https://canvas.test/_f/1796800753-1000/artifact-type/dc-runtime.js' }],
    }
    const context = vm.createContext({ React, ReactDOM, document, URL, console, setTimeout, clearTimeout })
    context.window = context
    vm.runInContext(text, context)
    const html = renderToStaticMarkup(createElement(context[SCREENS_NAMESPACE].CanvasBoard, { board: 'content-scheduler-parts' }))

    expect(html).toContain('data:image/webp;base64,VElMRQ==')
    expect(html).not.toContain(inlined)
    expect(others.filter((file) => !html.includes(`/app/game-images/${file}`))).toEqual([])
  }, 60_000)

  // 캔버스는 화면 묶음을 제가 싣는 React 18 로 그린다. React 18 은 함수 부품에 단 ref 를 props 로 넘기지 않아서, props 로 받은 ref 는
  // 늘 비어 있다. 그 ref 로 재는 부품은 캔버스에서만 재지 못한 채 남는다
  it('캔버스가 그리는 React 18 에 맞게, 묶음의 함수 부품은 ref 를 props 로 받지 않는다', async () => {
    const { inputs } = await buildScreensBundle(ROOT)
    const sources = inputs.filter((input) => /\.tsx?$/.test(input) && !input.includes('node_modules/')).map((input) => join(ROOT, input))
    const takesRef = (parameter) =>
      (ts.isObjectBindingPattern(parameter.name) &&
        parameter.name.elements.some((element) => (element.propertyName ?? element.name).getText() === 'ref')) ||
      (parameter.type !== undefined &&
        ts.isTypeLiteralNode(parameter.type) &&
        parameter.type.members.some((member) => member.name?.getText() === 'ref'))
    const found = []
    for (const file of sources.filter((path) => existsSync(path))) {
      const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
      const visit = (node) => {
        if (ts.isFunctionLike(node) && node.parameters.length > 0 && takesRef(node.parameters[0])) {
          found.push(`${file.slice(ROOT.length + 1)}:${source.getLineAndCharacterOfPosition(node.getStart()).line + 1}`)
        }
        ts.forEachChild(node, visit)
      }
      visit(source)
    }

    expect(sources.length).toBeGreaterThan(0)
    expect(found).toEqual([])
  }, 60_000)

  // 캔버스는 설치한 디자인 시스템의 글꼴을 화면에 싣지 않는다. 싣지 않으면 글자가 시스템 글꼴로 그려진다
  it('CSS 가 Pretendard 굵기 셋을 캔버스에 설치한 앱 디자인 시스템의 글꼴 파일로 싣는다', async () => {
    const css = await buildScreensStyles(ROOT)
    const faces = [...css.matchAll(/@font-face\{([^}]*)\}/g)].map((match) => match[1])

    expect(faces.map((face) => face.match(/font-weight:(\d+)/)?.[1]).sort()).toEqual(['400', '600', '700'])
    for (const face of faces) {
      expect(face).toMatch(/font-family:Pretendard/)
      expect(face).toMatch(/url\("?\.\.\/\.\.\/ds\/mapleapp\/fonts\/Pretendard-\w+\.ttf"?\)/)
    }
    expect(css).not.toMatch(/<\/style/i)
  }, 60_000)
})
