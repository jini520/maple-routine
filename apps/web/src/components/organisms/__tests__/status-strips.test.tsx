/**
 * @jest-environment jsdom
 */
// 웹 본문 맨 위의 넥슨 점검 띠 · 결산 띠. 페이지마다 서는 띠, 함께 설 때의 차례, X 와 FAQ 창, 라이트 · 다크 색이 앱 띠와 같은지를 본다.
// 띠가 관리 페이지에 서지 않는 것은 그 페이지를 여는 스케줄러 · 보스 수입의 좁은 폭 테스트가 본다.
import { MAINTENANCE_BANNER_TITLE } from '@maple-routine/core/features/nexon-maintenance/copy'
import { nexonMaintenanceReporter, resetNexonMaintenanceForTest } from '@maple-routine/core/features/nexon-maintenance/store'
import {
  SETTLEMENT_BANNER_DETAIL_LEDGER,
  SETTLEMENT_BANNER_DETAIL_TODAY,
  SETTLEMENT_BANNER_TITLE,
} from '@maple-routine/core/features/settlement/banner-text'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'

import { StatusStrips, type StripPage } from '../StatusStrips'

let mockFaqs: Record<string, unknown> = {}
jest.mock('@maple-routine/core/features/faq/use-faq-sheet', () => ({ useFaqSheet: (key: string) => mockFaqs[key] ?? null }))
let mockSettling = false
const mockDismissSettlement = jest.fn(async () => {})
jest.mock('@maple-routine/core/features/settlement/query', () => ({
  useSettlementBanner: () => ({ visible: mockSettling, dismiss: mockDismissSettlement }),
}))

const MAINTENANCE = MAINTENANCE_BANNER_TITLE.game
const SETTLEMENT = SETTLEMENT_BANNER_TITLE

let host: HTMLDivElement
let root: Root

beforeAll(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
})

beforeEach(() => {
  resetNexonMaintenanceForTest()
  mockSettling = false
  mockDismissSettlement.mockClear()
  const faq = (title: string) => ({ title, items: [{ question: `${title}?`, answer: [{ text: '답' }] }] })
  mockFaqs = { 'nexon-maintenance': faq('Open API 점검'), settlement: faq('스케줄러 데이터 결산') }
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})

afterEach(() => {
  act(() => root.unmount())
  host.remove()
})

const show = (page: StripPage) => act(() => root.render(<StatusStrips page={page} />))
const maintain = (scope: 'game' | 'api' = 'game') => act(() => nexonMaintenanceReporter.maintenance(scope, '/character/basic'))
const button = (label: string) => host.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)
const press = (label: string) => act(async () => button(label)!.click())
/** 서 있는 띠의 첫 줄을 위에서부터 */
const strips = () => [...host.querySelectorAll('button[aria-label$="보기"]')].map((each) => each.firstElementChild?.textContent)

describe('페이지마다 서는 띠', () => {
  it.each<[StripPage, string[]]>([
    ['today', [SETTLEMENT, MAINTENANCE]],
    ['content', [MAINTENANCE]],
    ['boss', [MAINTENANCE]],
    ['profit', [MAINTENANCE]],
    ['cashbook', [SETTLEMENT, MAINTENANCE]],
    ['stats', [SETTLEMENT]],
    ['more', [MAINTENANCE]],
  ])('%s: 점검과 결산이 겹쳐도 그 페이지의 띠만 서고, 둘이면 결산이 위다', (page, titles) => {
    mockSettling = true
    maintain()
    show(page)
    expect(strips()).toEqual(titles)
  })

  it('결산 띠의 둘째 줄은 today 와 가계부 · 통계가 다르다', () => {
    mockSettling = true
    show('today')
    expect(host.textContent).toContain(SETTLEMENT_BANNER_DETAIL_TODAY)
    for (const page of ['cashbook', 'stats'] as const) {
      show(page)
      expect(host.textContent).toContain(SETTLEMENT_BANNER_DETAIL_LEDGER)
    }
  })

  // 상자가 남으면 아래 여백이 본문을 밀어, 점검이 아닌 때에도 페이지 위가 비어 보인다.
  it('점검도 결산도 아니면 빈 상자를 숨긴다', () => {
    show('today')
    const box = host.firstElementChild!
    expect(box.childNodes).toHaveLength(0)
    expect(box.className).toContain('empty:hidden')
  })

  it('넥슨 Open API 점검은 첫 줄이 다르다', () => {
    maintain('api')
    show('today')
    expect(strips()).toEqual([MAINTENANCE_BANNER_TITLE.api])
  })
})

describe('누르기', () => {
  it('X 는 그 띠만 닫는다', async () => {
    mockSettling = true
    maintain()
    show('today')

    await press('점검 안내 닫기')
    expect(strips()).toEqual([SETTLEMENT])
    expect(mockDismissSettlement).not.toHaveBeenCalled()

    await press('결산 안내 닫기')
    expect(mockDismissSettlement).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['점검이 무엇인지 보기', 'Open API 점검'],
    ['결산이 무엇인지 보기', '스케줄러 데이터 결산'],
  ])('%s: 띠의 글을 누르면 그 묶음의 FAQ 창이 열린다', async (label, title) => {
    mockSettling = true
    maintain()
    show('today')

    await press(label)
    expect(host.querySelector('[role="dialog"]')?.textContent).toContain(`${title}?`)
  })

  it('문항을 받지 못했으면 띠의 글이 눌리지 않고 닫기는 눌린다', () => {
    mockFaqs = {}
    maintain()
    show('today')
    expect(button('점검이 무엇인지 보기')?.disabled).toBe(true)
    expect(button('점검 안내 닫기')?.disabled).toBe(false)
  })
})

// 앱은 직업 테마와 상관없이 라이트 · 다크 두 벌이고, 웹도 같은 값이라 두 곳에서 같은 띠로 읽힌다.
describe('색', () => {
  const css = readFileSync(path.join(__dirname, '../../../app/globals.css'), 'utf8')
  const app = readFileSync(path.join(__dirname, '../../../../../mobile/src/theme/theme-vars.ts'), 'utf8')
  const NAMES = { tint: 'settlement-tint', ink: 'settlement-ink', inkMuted: 'settlement-ink-muted', mark: 'settlement-mark' }

  it.each([
    ['라이트', 'SETTLEMENT_LIGHT', '@theme {'],
    ['다크', 'SETTLEMENT_DARK', ":root[data-theme='dark'] {"],
  ])('%s 값이 앱과 같다', (_, constant, block) => {
    const start = css.indexOf(block)
    const web = css.slice(start, css.indexOf('\n}', start))
    const values = app.slice(app.indexOf(`const ${constant}`), app.indexOf('}', app.indexOf(`const ${constant}`)))
    for (const [key, name] of Object.entries(NAMES)) {
      const value = new RegExp(`\\b${key}: '(#[0-9A-F]{6})'`).exec(values)?.[1]
      expect(value).toBeDefined()
      expect(new RegExp(`--color-${name}: (#[0-9a-f]{6});`).exec(web)?.[1]).toBe(value?.toLowerCase())
    }
  })
})
