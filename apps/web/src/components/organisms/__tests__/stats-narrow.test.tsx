/**
 * @jest-environment jsdom
 */
// 좁음 · 중간 폭의 웹 통계. 카드의 차례와 본문 전체 폭을 쓰는 카드, 제목 줄 아래로 내려간 기간, 추이 그래프 높이, 카드 폭에서 크기를 내는
// 도넛, 좁은 폭에서 제목 줄 밖에 서는 보스 합계, 읽는 동안의 막대 자리를 본다. 넓은 폭은 `stats.test.tsx` 가 본다. 두 열이 한 열로
// 바뀌는 폭과 글자 겹침은 배치를 계산하지 않는 jsdom 이 아니라 브라우저에서 잰다.
import type { CategoryTotal } from '@maple-routine/core/features/stats/aggregate'
import { statsRanges } from '@maple-routine/core/features/stats/periods'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'

import type { FrameKind } from '../../../frame/frame-boot'
import { FrameScope } from '../../../frame/use-frame'
import { StatsBody, type StatsHeadView } from '../../templates/StatsBody'
import { StatsBossCard } from '../StatsBossCard'
import type { StatsCards } from '../StatsCardGrid'
import { StatsCategoryCard } from '../StatsCategoryCard'
import { StatsTrendCard } from '../StatsTrendCard'

const noop = () => {}
const 억 = 100_000_000
const RANGES = statsRanges('weekly', '2026-09-24')

const bossDays = {
  '2026-09-24': [
    {
      kind: 'bossCrystal',
      ocid: 'a',
      characterName: 'a',
      payoutMeso: 3 * 억,
      count: 1,
      bosses: [{ bossKey: 'lucid', bossName: 'lucid', difficulty: 'hard', payoutMeso: 3 * 억 }],
    },
  ],
} as never

const incomeItems: CategoryTotal[] = [
  { key: 'boss_crystal', name: '보스 결정석', meso: 350 * 억 },
  { key: 'boss_drop', name: '보스 드롭', meso: 40 * 억 },
  { key: 'item_sale', name: '아이템 판매', meso: 30 * 억 },
  { key: 'hunting', name: '사냥', meso: 11 * 억 },
]

const head: StatsHeadView = {
  cycle: 'weekly',
  onSelectCycle: noop,
  period: {
    primary: '이번 주',
    secondary: '11월 26일 ~ 12월 2일',
    year: null,
    prev: { label: '이전 주', onClick: noop },
    next: { label: '다음 주', onClick: noop, disabled: true },
    jumpForward: { label: '이번 주로 이동', onClick: noop, disabled: true },
  },
}

/** 차례만 보는 카드. 추이는 보기를 고르는 단추까지 진짜다 */
const plain = (title: string) => <section aria-label={title} />
const CARDS: StatsCards = {
  net: plain('순수익'),
  trend: <StatsTrendCard days={{}} cycle="weekly" trend={RANGES.trend} />,
  characters: plain('캐릭터별'),
  income: plain('수입 내역'),
  bosses: plain('보스별 수입'),
  expense: plain('지출 내역'),
  hunt: plain('사냥 수입'),
  cumulative: plain('누적 순수익'),
}

const ORDER: Record<FrameKind, readonly string[]> = {
  wide: ['순수익', '추이', '캐릭터별', '수입 내역', '보스별 수입', '지출 내역', '사냥 수입', '누적 순수익'],
  mid: ['순수익', '추이', '캐릭터별', '수입 내역', '지출 내역', '보스별 수입', '사냥 수입', '누적 순수익'],
  phone: ['순수익', '추이', '캐릭터별', '수입 내역', '지출 내역', '사냥 수입', '보스별 수입', '누적 순수익'],
}

let container: HTMLDivElement
let root: Root
/** 카드 안쪽 폭. jsdom 은 배치를 계산하지 않아 `clientWidth` 를 여기서 준다 */
let cardWidth = 357

beforeAll(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  ;(globalThis as { ResizeObserver?: unknown }).ResizeObserver = class {
    observe() {}
    disconnect() {}
  }
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => cardWidth })
})

afterAll(() => {
  delete (HTMLElement.prototype as { clientWidth?: number }).clientWidth
})

beforeEach(() => {
  cardWidth = 357
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

const show = (frame: FrameKind, element: React.JSX.Element) => act(async () => root.render(<FrameScope value={frame}>{element}</FrameScope>))
const page = (cards: StatsCards | null) => <StatsBody faq={null} caption="12:34:56 기준" head={head} cards={cards} />
const cardNames = () => [...container.querySelectorAll('section')].map((card) => card.getAttribute('aria-label'))
const button = (name: string) => [...container.querySelectorAll<HTMLButtonElement>('button')].find((one) => one.getAttribute('aria-label') === name)!
const option = (group: string, name: string) =>
  [...container.querySelectorAll<HTMLButtonElement>(`[role="radiogroup"][aria-label="${group}"] [role="radio"]`)].find((one) => one.textContent === name)!

describe('카드 배치', () => {
  it.each(['wide', 'mid', 'phone'] as const)('%s 의 카드 차례는 값을 읽는 동안에도 같다', async (frame) => {
    await show(frame, page(CARDS))
    expect(cardNames()).toEqual(ORDER[frame])
    await show(frame, page(null))
    expect(cardNames()).toEqual(ORDER[frame])
  })

  it('중간 폭에서 순수익 · 추이 · 캐릭터별 · 보스별 수입만 본문 전체 폭이다', async () => {
    await show('mid', page(CARDS))
    const full = [...container.querySelectorAll('section')].filter((card) => card.parentElement!.classList.contains('mid:col-span-full'))
    expect(full.map((card) => card.getAttribute('aria-label'))).toEqual(['순수익', '추이', '캐릭터별', '보스별 수입'])
  })

  // 창 폭을 바꾸거나 태블릿을 돌리면 구간이 바뀐다. 카드를 새로 만들면 고른 보기가 처음으로 돌아간다.
  it('구간이 바뀌어도 카드에서 고른 보기가 남는다', async () => {
    await show('wide', page(CARDS))
    await act(async () => option('추이 보기', '지출').click())
    for (const frame of ['mid', 'phone', 'wide'] as const) {
      await show(frame, page(CARDS))
      expect(option('추이 보기', '지출').getAttribute('aria-checked')).toBe('true')
    }
  })
})

// 통계는 제목 줄 오른쪽이 `주간 · 월간` 하나라 좁은 폭에서도 제목과 한 줄에 든다. 기간까지는 중간 폭부터 들지 않는다.
it.each(['mid', 'phone'] as const)('%s 는 제목 줄에 `주간 · 월간` 만 남고 기간은 아래 줄로 내려간다', async (frame) => {
  await show(frame, page(CARDS))
  const row = container.querySelector('h1')!.closest(':has([role="radiogroup"])')!
  expect(row.querySelector('[role="radiogroup"]')!.getAttribute('aria-label')).toBe('통계 기간')
  expect(row.contains(button('이전 주'))).toBe(false)
  expect(row.nextElementSibling!.contains(button('이전 주'))).toBe(true)
})

it('추이 그래프는 좁은 폭에서만 앱과 같은 높이로 낮아지고, 읽는 동안의 자리도 같은 높이다', async () => {
  const height = () => container.querySelector<HTMLElement>('section[aria-label="추이"] > div[style*="height"]')!.style.height
  for (const [frame, expected] of [['wide', '190px'], ['mid', '190px'], ['phone', '162px']] as const) {
    await show(frame, page(CARDS))
    expect(height()).toBe(expected)
    await show(frame, page(null))
    expect(height()).toBe(expected)
  }
})

describe('도넛', () => {
  const income = <StatsCategoryCard title="수입 내역" side="income" items={incomeItems} />
  const size = () => {
    const svg = container.querySelector('svg[aria-hidden="true"]')!
    return { height: Number(svg.getAttribute('height')), left: Math.max(...[...container.querySelectorAll<HTMLElement>('div[style*="left"]')].map((one) => parseFloat(one.style.left))) }
  }

  it.each(['wide', 'mid', 'phone'] as const)('%s 에서 카드가 좁으면 바깥 글자가 카드 안에 서도록 폭에 맞춰 줄어든다', async (frame) => {
    cardWidth = 283
    await show(frame, income)
    const narrow = size()
    expect(narrow.height).toBeLessThan(143)
    // 높이 143 이면 바깥 글자가 260 에서 시작해 23 만 남는다. 앱처럼 폭의 4/5 앞에서 시작해야 `9% · 40.18억` 이 든다.
    expect(narrow.left).toBeLessThan(283 * 0.8)
  })

  it('카드가 넓으면 넓은 폭은 높이 143, 나머지는 추이 그래프와 같은 190 에서 멈춘다', async () => {
    cardWidth = 520
    await show('wide', income)
    expect(size().height).toBeCloseTo(143)
    await show('mid', income)
    expect(size().height).toBeCloseTo(190)
  })

  // 기록이 없는 주에는 도넛이 없다. 처음 한 번만 폭을 재면 기록이 있는 주로 옮겨도 첫 그림의 폭으로 남는다.
  it('기록이 없는 주에서 있는 주로 옮겨도 카드 폭을 잰다', async () => {
    cardWidth = 283
    await show('phone', <StatsCategoryCard title="수입 내역" side="income" items={[]} />)
    await show('phone', income)
    expect(size().height).toBeLessThan(143)
  })
})

// 폭 390 에서 제목 · 합계 · 처치 횟수 · 보기가 한 줄에 들지 않는다.
it('보스별 수입의 합계와 처치 횟수는 좁은 폭에서만 제목 줄 아래로 내려간다', async () => {
  const inTitleRow = () => container.querySelector('h2')!.closest(':has([role="radiogroup"])')!.textContent!.includes('처치 1회')
  await show('mid', <StatsBossCard days={bossDays} range={RANGES.current} />)
  expect(inTitleRow()).toBe(true)
  await show('phone', <StatsBossCard days={bossDays} range={RANGES.current} />)
  expect(inTitleRow()).toBe(false)
  expect(container.textContent).toContain('3억처치 1회')
})
