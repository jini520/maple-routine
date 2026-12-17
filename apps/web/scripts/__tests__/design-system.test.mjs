// 웹 디자인 시스템 아티팩트의 부품 묶음과 카드. 아티팩트는 손으로 고치지 않고 `design-system.mjs build` 로 다시 만들어 올리므로,
// 올린 뒤 바뀐 소스 · 카드가 빠진 공용 부품 · 그려지지 않는 카드를 여기서 잡는다.
import { readFileSync } from 'node:fs'
import path from 'node:path'

import { renderToStaticMarkup } from 'react-dom/server'

import {
  BUNDLE,
  LIMITS,
  NAMESPACE,
  TOKENS,
  buildBundle,
  buildLibraries,
  buildPreviews,
  cardComponentNames,
  checkRecord,
  componentExports,
  componentFiles,
  loadCards,
  previewFiles,
  sharedComponentKeys,
} from '../design-system.mjs'

const WEB_ROOT = path.join(__dirname, '..', '..')
const record = JSON.parse(readFileSync(path.join(WEB_ROOT, 'scripts', 'design-record.json'), 'utf8'))
const files = componentFiles(WEB_ROOT)

const RECORD_HELP = '웹 디자인 시스템을 다시 만들어 올리고 기록을 적는다: docs/foundation/design-system/artifacts.md 의 `웹 디자인 시스템 다시 올리기`'

describe('기록', () => {
  it('웹 디자인 시스템 아티팩트를 가리킨다', () => {
    expect(record.artifact).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/)
  })

  // 웹 부품 · 카드 · 웹 토큰 · 묶는 방법이 바뀌었는데 아티팩트를 다시 올리지 않으면 아티팩트의 부품이 코드와 달라진다
  it('올린 뒤 바뀐 소스가 없다', () => {
    const result = checkRecord(WEB_ROOT, record)

    expect({ ...result, help: RECORD_HELP }).toEqual({ missing: [], extra: [], stale: [], help: RECORD_HELP })
  })

  it('웹 토큰 · 묶는 방법 · 부품 파일마다 항목이 하나다', () => {
    expect(Object.keys(record.entries).sort()).toEqual([TOKENS, BUNDLE, ...files.map((file) => file.key)].sort())
  })
})

describe('카드', () => {
  const previews = previewFiles(WEB_ROOT)

  // 두 페이지 이상이 쓰는 부품은 디자인 시스템에서 모양을 본다. 한 페이지만 쓰는 부품은 그 페이지의 화면 캔버스에서 본다
  it('공용 부품 파일이 내보내는 부품마다 카드가 있다', () => {
    const shared = new Set(sharedComponentKeys(WEB_ROOT))
    const missing = []
    for (const file of files) {
      if (!shared.has(file.key)) continue
      if (!previews.includes(`design-system/previews/${file.key}.tsx`)) missing.push(file.key)
    }

    expect(missing).toEqual([])
  })

  it('카드 소스는 부품 파일과 같은 자리에 있다', () => {
    const keys = new Set(files.map((file) => `design-system/previews/${file.key}.tsx`))

    expect(previews.filter((preview) => !keys.has(preview))).toEqual([])
  })

  // 카드는 아티팩트에서 브라우저가 그린다. 여기서 던지면 아티팩트에서도 그 카드가 비어 보인다
  it('카드는 그 파일의 부품마다 하나씩이고, 그리면 내용이 나온다', async () => {
    await import('../../design-system/setup')
    const problems = []
    for (const preview of previews) {
      const key = preview.replace(/^design-system\/previews\//, '').replace(/\.tsx$/, '')
      const file = files.find((entry) => entry.key === key)
      const { cards } = await import(path.join(WEB_ROOT, preview))
      const names = Object.keys(cards)
      if (file && names.join() !== file.names.join()) problems.push(`${key}: 카드 ${names.join(', ')} · 부품 ${file.names.join(', ')}`)
      for (const name of names) {
        const card = cards[name]
        if (!Number.isInteger(card.height) || card.height < 40 || card.height > 4000) problems.push(`${name}: 높이 ${card.height}`)
        if (card.width !== undefined && (!Number.isInteger(card.width) || card.width < 40)) problems.push(`${name}: 폭 ${card.width}`)
        try {
          if (renderToStaticMarkup(card.render()).length === 0) problems.push(`${name}: 빈 카드`)
        } catch (error) {
          problems.push(`${name}: ${error.message}`)
        }
      }
    }

    expect(problems).toEqual([])
  })
})

describe('묶음', () => {
  it('부품 이름을 읽는다. 함수 선언과 forwardRef 로 감싼 상수이고 대문자 상수는 뺀다', () => {
    const text = [
      'export function Button() { return null }',
      'export const DateSelect = forwardRef(function DateSelect() { return null })',
      "export const WEB_THEME_LABELS = { light: '라이트' }",
      'function Inner() { return null }',
    ].join('\n')

    expect(componentExports(text, 'x.tsx')).toEqual(['Button', 'DateSelect'])
  })

  // 아티팩트는 묶음과 카드를 `<script>` 안에 그대로 넣기도 해서 `</script` 나 `<!--` 가 있으면 문서가 거기서 끊긴다
  it('웹 부품을 모두 내보내고, 첫 줄은 카드가 있는 부품만 적으며, 아티팩트의 한도 안이다', async () => {
    const bundle = await buildBundle(WEB_ROOT)
    const header = JSON.parse(bundle.slice(bundle.indexOf('{'), bundle.indexOf(' */')))
    const exported = files.flatMap((file) => file.names)

    expect(header).toEqual({ format: 4, namespace: NAMESPACE, components: cardComponentNames(WEB_ROOT).map((name) => ({ name })) })
    expect(bundle).toContain(`var ${NAMESPACE}=`)
    for (const name of exported) expect([name, bundle.includes(`${name}:()=>`)]).toEqual([name, true])
    expect(bundle.length).toBeLessThan(LIMITS.bundle)
    expect(bundle).not.toMatch(/<\/script|<!--/i)
  }, 60_000)

  // 웹의 `process.env` 는 빌드가 채운다. 묶음은 비운 값으로 묶어 넥슨 개발자 키 같은 값이 아티팩트에 실리지 않게 한다
  it('환경 변수의 값을 싣지 않는다', async () => {
    const bundle = await buildBundle(WEB_ROOT)

    expect(bundle).not.toMatch(/process\.env/)
  }, 60_000)

  // 카드가 core 를 따로 묶으면 게임 데이터 표가 카드마다 실려 아티팩트의 한도를 넘고, `setup.ts` 가 건 그림 주소도 카드에 닿지 않는다
  it('카드 문서는 묶음의 모듈을 함께 써서 아티팩트의 한도 안이다', async () => {
    const previews = await buildPreviews(WEB_ROOT, await loadCards(WEB_ROOT))
    const oversized = Object.entries(previews)
      .filter(([, html]) => html.length > LIMITS.preview)
      .map(([name, html]) => `${name}: ${html.length}`)

    expect(Object.keys(previews).sort()).toEqual(cardComponentNames(WEB_ROOT).sort())
    expect(oversized).toEqual([])
    for (const html of Object.values(previews)) expect(html).toMatch(new RegExp(`window\\.${NAMESPACE}\\.__modules\\[`))
  }, 120_000)

  it('React 19 를 아티팩트가 실을 수 있는 크기의 classic script 둘로 묶는다', async () => {
    const libraries = await buildLibraries(WEB_ROOT)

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
