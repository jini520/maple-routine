// 앱 디자인 시스템 아티팩트의 부품 묶음과 카드. 앱 부품의 브라우저 판은 `design-system.mjs build` 로 묶어 올리므로, 카드가 빠진 브라우저
// 판 · 기록이 가리키지 않는 브라우저 판 · 그려지지 않는 카드 · 아티팩트에 실리지 않는 묶음을 여기서 잡는다.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'

import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import ts from 'typescript'

import { Svg } from '../../design-system/shims/react-native-svg'
import { appearanceOf } from '../../design-system/theme'
import { THEME_IDS } from '../../design-system/theme-ids'
import themes from '../../src/data/job-themes.json'
import { buildAppTokens } from '../app-tokens'
import { BUNDLE, FOUNDATIONS, listComponentKeys } from '../design-record.mjs'
import {
  LIMITS,
  NAMESPACE,
  buildBundle,
  buildDocs,
  buildLibraries,
  buildPreviews,
  buildStyles,
  cardGameImages,
  loadCards,
  partKeys,
  previewKeys,
} from '../design-system.mjs'

// jest 가 이 파일을 CJS 로 바꿔 돌려서 `__dirname` 이 있다. 실행한 폴더가 아니라 이 파일 기준으로 앱 폴더를 잡는다.
const ROOT = join(__dirname, '..', '..')
const record = JSON.parse(readFileSync(join(ROOT, 'scripts', 'design-record.json'), 'utf8'))

/** 앱 코드가 내보내는 아이콘 이름. lucide 등록 목록과 직접 그린 아이콘의 배럴에서 읽는다 */
function appIconNames() {
  const dir = join(ROOT, 'src', 'components', 'atoms', 'Icon')
  const lucide = [...readFileSync(join(dir, 'lucide.ts'), 'utf8').matchAll(/^export const (\w+) = withIconInterop\(/gm)].map((match) => match[1])
  const drawn = [...readFileSync(join(dir, 'index.ts'), 'utf8').matchAll(/^export \{ (\w+) \} from/gm)].map((match) => match[1])
  return [...lucide, ...drawn]
}

/** 아티팩트에 함께 올리는 그림의 주소. 카드 문서에서 두 단계 위가 `project/` 다 */
const ARTIFACT_IMAGE = /^(\.\.\/\.\.\/(game-images\/[0-9a-f]{64}\.(png|webp|jpg)|demo-images\/[\w-]+\.png)$|data:image\/)/

/** 폴더 아래의 소스 파일. 테스트는 뺀다 */
function sourceFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return name === '__tests__' ? [] : sourceFiles(path)
    return /\.tsx?$/.test(name) && !/\.(test|spec)\.tsx?$/.test(name) ? [path] : []
  })
}

/** 상대 경로로 가져오는 소스 파일 */
function resolveSource(from, spec) {
  const base = join(dirname(from), spec)
  return [`${base}.ts`, `${base}.tsx`, join(base, 'index.ts'), join(base, 'index.tsx')].find((path) => existsSync(path))
}

/** 파일이 내보내는 부품 이름. 함수 · 변수 · 클래스(`ErrorBoundary`)이고, 대문자 하나와 소문자로 시작하는 이름이다. 대문자만 쓴 상수(`BADGE_VARIANT`)는 표라서 뺀다 */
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

/** 앱 부품 폴더가 내보내는 부품 이름. 폴더에 배럴(`index.ts`)이 있으면 배럴이 내보내는 것만 본다. 나머지는 폴더 안에서만 쓰는 조각이다 */
function appComponentNames(key) {
  const dir = join(ROOT, 'src', 'components', key)
  const barrel = ['index.ts', 'index.tsx'].map((name) => join(dir, name)).find((path) => existsSync(path))
  return [...new Set((barrel === undefined ? sourceFiles(dir) : [barrel]).flatMap(exportedComponents))].sort()
}

describe('브라우저 판과 기록', () => {
  const parts = partKeys(ROOT)

  // 부품 폴더를 새로 만들면 브라우저 판과 카드도 함께 만든다. 없으면 화면 캔버스가 그 부품을 끼울 수 없다
  it('부품 폴더는 모두 브라우저 판이 있다', () => {
    const missing = listComponentKeys(ROOT).filter((key) => !parts.includes(key))

    expect(missing).toEqual([])
  })

  // 화면 캔버스는 앱 코드와 같은 이름으로 부품을 끼운다. 브라우저 판에 앱 부품 이름이 빠지면 그 캔버스가 부품을 찾지 못한다
  it('브라우저 판은 앱 부품 폴더의 부품을 모두 같은 이름으로 내보낸다', async () => {
    const loaded = await loadCards(ROOT)
    const missing = parts.flatMap((key) => appComponentNames(key).filter((name) => !loaded.exportsOf[key].includes(name)).map((name) => `${key}: ${name}`))

    expect(missing).toEqual([])
  }, 60_000)

  it('브라우저 판은 앱의 부품 폴더 하나에 대응하고, 카드가 있다', () => {
    const folders = new Set(listComponentKeys(ROOT))

    expect(parts.filter((key) => !folders.has(key))).toEqual([])
    expect(previewKeys(ROOT)).toEqual(parts)
  })

  // 기록의 부품 이름은 아티팩트의 카드 폴더 이름이다. 다른 카드를 가리키면 앱 부품을 고쳤을 때 맞출 카드를 잘못 알린다
  it('브라우저 판이 있는 부품은 기록이 그 폴더 이름의 아티팩트 부품을 가리킨다', () => {
    const wrong = parts.filter((key) => record.entries[key]?.part !== basename(key))

    expect(wrong).toEqual([])
  })

  it('아티팩트 부품을 가리키는 항목에는 브라우저 판이 있다', () => {
    const missing = Object.entries(record.entries)
      .filter(([key, entry]) => key !== FOUNDATIONS && key !== BUNDLE && typeof entry === 'object' && 'part' in entry)
      .map(([key]) => key)
      .filter((key) => !parts.includes(key))

    expect(missing).toEqual([])
  })
})

describe('테마와 대체 파일', () => {
  // 아티팩트의 tokens.css 는 `data-theme` 이 없을 때 첫 테마의 색을 낸다. JS 로 읽는 값도 같은 테마여야 한 카드 안에서 색이 갈리지 않는다
  it('테마 훅은 아티팩트 테마 id 를 그 앱 테마로, 없거나 모르는 id 를 첫 테마로 바꾼다', () => {
    for (const [name, id] of Object.entries(THEME_IDS)) expect([id, appearanceOf(id)]).toEqual([id, { theme: name, definition: themes[name] }])
    const first = Object.keys(themes)[0]

    expect(appearanceOf(null).theme).toBe(first)
    expect(appearanceOf('unknown').theme).toBe(first)
  })

  // 진행률 링은 RN 의 `transform` 배열로 12시에서 시작하게 돌린다. 배열이 그대로 가면 브라우저가 버려서 링이 3시에서 시작한다
  it('svg 대체 파일은 RN 의 transform 배열을 CSS 글로 바꾼다', () => {
    const html = renderToStaticMarkup(createElement(Svg, { style: { transform: [{ rotate: '90deg' }, { scaleX: -1 }] } }))

    expect(html).toContain('transform:rotate(90deg) scaleX(-1)')
  })
})

describe('카드', () => {
  // 카드는 아티팩트에서 브라우저가 그린다. 여기서 던지면 아티팩트에서도 그 카드가 비어 보인다
  it('카드는 부품 폴더 이름 하나이고, 그리면 내용이 나온다', async () => {
    const loaded = await loadCards(ROOT)
    const problems = []
    for (const key of partKeys(ROOT)) {
      const cards = loaded.all[key]
      const names = Object.keys(cards)
      if (names.join() !== basename(key)) problems.push(`${key}: 카드 ${names.join(', ')}`)
      for (const name of names) {
        const card = cards[name]
        if (!Number.isInteger(card.height) || card.height < 40 || card.height > 4000) problems.push(`${name}: 높이 ${card.height}`)
        if (card.width !== undefined && (!Number.isInteger(card.width) || card.width < 40)) problems.push(`${name}: 폭 ${card.width}`)
        try {
          if (loaded.render(card).length === 0) problems.push(`${name}: 빈 카드`)
        } catch (error) {
          problems.push(`${name}: ${error.message}`)
        }
      }
    }

    expect(problems).toEqual([])
  }, 60_000)

  // 아티팩트는 밖의 그림 주소를 불러오지 않는다. 카드의 그림은 함께 올리는 `game-images/` · `demo-images/` 이거나 data URI 여야 보인다. `#` 로 시작하는 것은 SVG 안의 그라디언트 참조다
  it('카드가 그리는 그림은 아티팩트에 함께 올리는 그림이거나 data URI 다', async () => {
    const loaded = await loadCards(ROOT)
    const outside = []
    for (const [key, cards] of Object.entries(loaded.all)) {
      for (const card of Object.values(cards)) {
        const html = loaded.render(card)
        const urls = [...html.matchAll(/(?:src|href)="([^"]*)"|url\((?:&quot;)?([^)&]*)(?:&quot;)?\)/g)].map((match) => match[1] ?? match[2])
        for (const url of urls) if (!url.startsWith('#') && !ARTIFACT_IMAGE.test(url)) outside.push(`${key}: ${url.slice(0, 80)}`)
      }
    }

    expect(outside).toEqual([])
    expect(cardGameImages(loaded).length).toBeGreaterThan(0)
  }, 60_000)
})

describe('묶음', () => {
  // 아티팩트는 묶음과 카드를 `<script>` 안에 그대로 넣기도 해서 `</script` 나 `<!--` 가 있으면 문서가 거기서 끊긴다
  it('앱 아이콘을 모두 앱과 같은 이름으로 내보내고, 아티팩트의 한도 안이다', async () => {
    const { text } = await buildBundle(ROOT, await loadCards(ROOT))
    const names = appIconNames()

    expect(names.length).toBeGreaterThan(90)
    for (const name of names) expect([name, text.includes(`${name}:()=>`)]).toEqual([name, true])
    expect(text).toContain(`var ${NAMESPACE}=`)
    expect(text.length).toBeLessThan(LIMITS.bundle)
    expect(text).not.toMatch(/<\/script|<!--/i)
  }, 60_000)

  // 브라우저에는 RN 이 없다. 대체 파일을 거치지 않은 RN 모듈이 묶이면 아티팩트에서 묶음 전체가 멈춘다
  it('RN 모듈과 환경 변수의 값을 싣지 않는다', async () => {
    const { text, inputs } = await buildBundle(ROOT, await loadCards(ROOT))

    expect(inputs.filter((input) => /node_modules\/(react-native(-[\w-]+)?|nativewind|expo(-[\w-]+)?|@expo|@react-native[\w-]*)\//.test(input))).toEqual([])
    expect(text).not.toMatch(/process\.env/)
  }, 60_000)

  // 앱 클래스는 `var(--color-*)` 를 읽고, 아티팩트는 색 토큰마다 그 이름의 변수를 테마별로 낸다. 토큰에 없는 변수는 색이 빠진다
  it('CSS 가 읽는 색 변수는 모두 아티팩트 색 토큰에 있다', async () => {
    const css = await buildStyles(ROOT)
    const tokens = new Set(buildAppTokens({ appRoot: ROOT, synced: '2026-12-09' }).color.tokens.map((token) => token.name))
    const used = [...new Set([...css.matchAll(/var\(--(color-[\w-]+)/g)].map((match) => match[1]))]

    expect(used.length).toBeGreaterThan(0)
    expect(used.filter((name) => !tokens.has(name))).toEqual([])
    expect(css).not.toMatch(/<\/style/i)
  }, 60_000)

  // 카드가 모듈을 따로 묶으면 아이콘 99개가 카드마다 실리고, 묶음의 부품과 다른 사본을 그린다
  it('카드 문서는 묶음의 모듈을 함께 쓰고, 묶음이 내보내지 않는 카드는 보기 페이지다', async () => {
    const loaded = await loadCards(ROOT)
    const previews = await buildPreviews(ROOT, loaded)

    expect(Object.keys(previews).sort()).toEqual(partKeys(ROOT).map((key) => basename(key)).sort())
    for (const [name, html] of Object.entries(previews)) {
      expect([name, html.length < LIMITS.preview]).toEqual([name, true])
      expect(html).toMatch(new RegExp(`window\\.${NAMESPACE}\\.__modules\\[`))
      const page = !loaded.exported.includes(name)
      expect([name, / page -->$/.test(html.split('\n')[0])]).toEqual([name, page])
    }
  }, 120_000)

  // 머리 주석의 문단은 마침표 없이 끝나기도 해서, 한 줄로 이으면 앞 문단 끝과 다음 문단 첫머리가 한 문장처럼 붙는다
  it('카드 README 는 브라우저 판 머리 주석의 문단을 문단마다 따로 옮긴다', async () => {
    const loaded = await loadCards(ROOT)
    const { readmes } = buildDocs(ROOT, loaded)
    const merged = []
    for (const key of partKeys(ROOT)) {
      const header = /^\/\*\*([\s\S]*?)\*\//.exec(readFileSync(join(ROOT, 'design-system', 'parts', `${key}.tsx`), 'utf8'))
      if (header === null) continue
      const paragraphs = header[1]
        .split('\n')
        .map((line) => line.replace(/^\s*\* ?/, ''))
        .join('\n')
        .split(/\n\s*\n/)
        .map((paragraph) => paragraph.replace(/\s+/g, ' ').trim())
        .filter((paragraph) => paragraph !== '')
      const readme = readmes[basename(key)].split('\n\n')
      for (const paragraph of paragraphs) if (!readme.includes(paragraph)) merged.push(`${key}: ${paragraph.slice(0, 40)}`)
    }

    expect(merged).toEqual([])
  }, 120_000)

  // 색인을 읽는 쪽은 함수로 적힌 이름을 부품으로 부른다. context 나 글자를 부르면 그리지 못한다
  it('index.d.ts 는 부품 함수만 함수로 적고, context · 글자 같은 값은 그 값의 꼴로 적는다', async () => {
    const loaded = await loadCards(ROOT)
    const { types } = buildDocs(ROOT, loaded)
    const declared = [...types.matchAll(/^export declare (function|const) (\w+)[(:] ?(.*)$/gm)].map(([, form, name, rest]) => [name, form, rest])
    const values = declared.filter(([name, form]) => form === 'const' || /^[A-Z_]+$|Context$|Target$/.test(name)).map(([name, form, rest]) => `${name} ${form} ${rest}`)

    expect(values.sort()).toEqual([
      'BottomBarOverlayTarget const React.Context<unknown>',
      'FabPlacementContext const React.Context<unknown>',
      'INSET_ROW_CLASS const string',
      'SheetFooterInset const React.Context<unknown>',
    ])
  }, 120_000)

  it('React 19 를 아티팩트가 실을 수 있는 크기의 classic script 둘로 묶는다', async () => {
    const libraries = await buildLibraries(ROOT)

    expect(libraries.version).toMatch(/^19\./)
    for (const text of [libraries.react, libraries.reactDom]) {
      expect(text.length).toBeLessThan(LIMITS.library)
      expect(text).not.toMatch(/<\/script|<!--/i)
    }
    expect(libraries.react).toMatch(/^var React=/)
    expect(libraries.reactDom).toMatch(/^var ReactDOM=/)
    expect(libraries.reactDom).toContain('createRoot')
  }, 60_000)
})
