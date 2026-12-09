// 앱 디자인 시스템 아티팩트의 부품 묶음과 카드. 앱 부품의 브라우저 판은 `design-system.mjs build` 로 묶어 올리므로, 카드가 빠진 브라우저
// 판 · 기록이 가리키지 않는 브라우저 판 · 그려지지 않는 카드 · 아티팩트에 실리지 않는 묶음을 여기서 잡는다.
import { readFileSync } from 'node:fs'
import { basename, join } from 'node:path'

import { buildAppTokens } from '../app-tokens'
import { BUNDLE, FOUNDATIONS, listComponentKeys } from '../design-record.mjs'
import {
  LIMITS,
  NAMESPACE,
  buildBundle,
  buildLibraries,
  buildPreviews,
  buildStyles,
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

describe('브라우저 판과 기록', () => {
  const parts = partKeys(ROOT)

  it('브라우저 판은 앱의 부품 폴더 하나에 대응하고, 카드가 있다', () => {
    const folders = new Set(listComponentKeys(ROOT))

    expect(parts.filter((key) => !folders.has(key))).toEqual([])
    expect(previewKeys(ROOT)).toEqual(parts)
  })

  // 기록이 Figma 노드를 가리키면 앱 부품을 고쳤을 때 Figma 를 맞추라고 알린다. 아티팩트에 올린 부품이면 아티팩트를 맞추라고 알려야 한다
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
