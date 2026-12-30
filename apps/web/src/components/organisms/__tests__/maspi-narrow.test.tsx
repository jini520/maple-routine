/**
 * @jest-environment jsdom
 */
// 좁음 · 중간 폭의 웹 MASPI. 목록만 서고 줄을 누르면 그 아이템의 상세 페이지가 서는지, 그 페이지가 더한 방문 기록과 뒤로 가기 · 제목 줄의
// 뒤로 단추, 중간 폭이 본문 폭 651(창 폭 699)을 사이에 두고 두 열과 목록만으로 갈리는지, 지수 카드의 꺾은선이 카드 안쪽 폭을 따르는지 본다.
// 넓은 폭의 두 열은 `maspi.test.tsx` 가 본다.
import { marketItemFace } from '@maple-routine/core/features/market/catalog'
import type { MarketBoard } from '@maple-routine/core/features/market/use-market-board'
import type { MarketEntry, MarketItemResponse } from '@maple-routine/core/server/market'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'

import { MaspiHost } from '../../../app/utility/maspi/maspi-host'
import type { FrameKind } from '../../../frame/frame-boot'
import { FrameScope } from '../../../frame/use-frame'

jest.mock('next/navigation', () => ({ usePathname: () => '/utility/maspi' }))
jest.mock('@maple-routine/core/features/faq/use-faq-sheet', () => ({ useFaqSheet: () => null }))
jest.mock('@maple-routine/core/features/game-data/sync', () => ({ useGameTable: () => undefined }))
jest.mock('@maple-routine/core/features/market/query', () => ({
  useMaspi: () => undefined,
  useMarketItem: (itemKey: string | null) => (itemKey === null ? undefined : mockDetailOf(itemKey)),
}))
jest.mock('@maple-routine/core/features/market/use-market-board', () => ({
  ...jest.requireActual('@maple-routine/core/features/market/use-market-board'),
  useMarketBoard: () => mockBoard(),
}))

const 억 = 100_000_000

function 시세(itemKey: string, price: number): MarketEntry {
  return { itemKey, price, changePct: 0, low: price, high: price + 4_000_000, grade: 'normal', spark: [price, price] }
}

/** 배선이 받는 목록 상태. 장비 두 줄이다 */
function mockBoard(): MarketBoard {
  return { kind: '장비', selectKind: () => {}, entries: [시세('restraint_ring_lv4', 32 * 억), 시세('magic_eyepatch', 26 * 억)], date: '2026-11-26' }
}

/** 배선이 받는 상세 시세. 어느 아이템이든 같은 시세에 그 아이템의 키다 */
function mockDetailOf(itemKey: string): MarketItemResponse {
  return {
    date: '2026-11-26',
    itemKey,
    price: 32 * 억,
    changePct: 0,
    low: 31 * 억,
    high: 33 * 억,
    grade: 'normal',
    series: [
      { date: '2026-11-25', price: 32 * 억, low: 31 * 억, high: 33 * 억 },
      { date: '2026-11-26', price: 32 * 억, low: 31 * 억, high: 33 * 억 },
    ],
  }
}

describe('MASPI 의 좁음 · 중간 폭', () => {
  let container: HTMLDivElement
  let root: Root
  /** 모든 요소의 폭. jsdom 은 늘 0 으로 재서 본문과 카드의 폭을 이 값으로 준다 */
  let width = 0
  let resized: (() => void)[] = []

  beforeAll(() => {
    ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
    // jsdom 에 없다. 본문과 그래프가 폭을 재는 데 쓴다.
    ;(globalThis as { ResizeObserver?: unknown }).ResizeObserver = class {
      constructor(private readonly callback: () => void) {}
      observe() {
        resized.push(this.callback)
      }
      disconnect() {
        resized = resized.filter((each) => each !== this.callback)
      }
    }
    Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => width })
  })

  afterAll(() => {
    delete (HTMLElement.prototype as { clientWidth?: number }).clientWidth
  })

  beforeEach(() => {
    window.history.replaceState({ at: 'maspi' }, '', '/utility/maspi')
    window.scrollTo = jest.fn()
    resized = []
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
  })

  const show = (frame: FrameKind, bodyWidth: number) => {
    width = bodyWidth
    act(() =>
      root.render(
        <FrameScope value={frame}>
          <MaspiHost />
        </FrameScope>,
      ),
    )
    act(() => resized.forEach((notify) => notify()))
  }
  const rows = () => [...container.querySelectorAll<HTMLButtonElement>('button[aria-pressed]')]
  const press = (index: number) => act(() => rows()[index].click())
  const backButton = () => container.querySelector<HTMLButtonElement>('button[aria-label="뒤로"]')
  const chart = () => container.querySelector('section[aria-label="시세 그래프"]')
  const nextPop = () => new Promise<void>((resolve) => window.addEventListener('popstate', () => resolve(), { once: true }))

  // 앱은 줄을 누르면 상세 화면을 민다. 폭 358 에 두 열을 두면 상세 열이 들어가지 않는다.
  it('목록만 서고, 줄을 누르면 그 아이템의 상세 페이지가 서며 방문 기록이 하나 늘어난다', () => {
    show('phone', 358)
    expect(rows()).toHaveLength(2)
    expect(chart()).toBeNull()

    const visits = window.history.length
    press(1)

    expect(rows()).toHaveLength(0)
    expect(backButton()).not.toBeNull()
    expect(container.textContent).toContain(marketItemFace('magic_eyepatch').name)
    expect(window.history.length).toBe(visits + 1)
  })

  // 기록을 더하지 않으면 휴대폰의 뒤로 가기가 MASPI 를 떠난다.
  it('휴대폰의 뒤로 가기는 목록으로 돌아가고, 상세를 연 때의 스크롤 위치에서 보인다', async () => {
    show('phone', 358)
    Object.defineProperty(window, 'scrollY', { value: 640, configurable: true })
    press(1)
    expect(window.scrollTo).toHaveBeenLastCalledWith(0, 0)

    const popped = nextPop()
    await act(async () => {
      window.history.back()
      await popped
    })

    expect(rows()).toHaveLength(2)
    expect(rows()[1].getAttribute('aria-pressed')).toBe('true')
    await act(async () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())))
    expect(window.scrollTo).toHaveBeenLastCalledWith(0, 640)
  })

  // 남기면 목록으로 돌아온 뒤의 뒤로 가기 한 번이 아무 일도 하지 않는다.
  it('제목 줄의 뒤로 단추는 더한 방문 기록을 걷고 목록으로 돌아간다', async () => {
    show('phone', 358)
    press(0)

    const popped = nextPop()
    await act(async () => {
      backButton()?.click()
      await popped
    })

    expect(rows()).toHaveLength(2)
    expect(window.history.state).toEqual({ at: 'maspi' })
  })

  // 폰을 가로로 돌리면 중간 폭이 된다. 그때 뒤로 가기가 더한 칸만 걷으면, 다시 세로로 돌렸을 때 닫은 줄 안 상세가 다시 선다.
  it('상세를 연 뒤 두 열이 서는 폭으로 바뀌어도 휴대폰의 뒤로 가기가 상세 페이지를 닫는다', async () => {
    show('phone', 358)
    press(1)
    show('mid', 772)
    expect(rows()).toHaveLength(2)

    const popped = nextPop()
    await act(async () => {
      window.history.back()
      await popped
    })
    show('phone', 358)

    expect(rows()).toHaveLength(2)
    expect(backButton()).toBeNull()
  })

  // 폭 372 로 그리면 폭 358 목록 열의 카드 밖으로 선이 넘친다.
  it('지수 카드의 꺾은선은 카드 안쪽 폭으로 그린다', () => {
    show('phone', 330)

    expect(container.querySelector('section[aria-label="MASPI 지수"] svg')?.getAttribute('width')).toBe('330')
  })

  it('본문 폭 651 부터는 두 열이라, 줄을 누르면 페이지를 옮기지 않고 오른쪽 상세만 바꾼다', () => {
    show('mid', 651)
    const visits = window.history.length
    expect(chart()).not.toBeNull()
    press(1)

    expect(rows()).toHaveLength(2)
    expect(rows()[1].getAttribute('aria-pressed')).toBe('true')
    expect(backButton()).toBeNull()
    expect(window.history.length).toBe(visits)
  })

  // 두 열로 두면 상세 열이 315 보다 좁아, 기간 세그먼트의 `1년` 이 그래프 카드 밖으로 나간다.
  it('본문 폭 651 보다 좁은 중간 폭은 목록만 서고, 줄을 누르면 상세 페이지가 선다', async () => {
    show('mid', 650)
    expect(rows()).toHaveLength(2)
    expect(chart()).toBeNull()

    press(1)
    expect(rows()).toHaveLength(0)
    expect(chart()).not.toBeNull()
    expect(container.textContent).toContain(marketItemFace('magic_eyepatch').name)

    const popped = nextPop()
    await act(async () => {
      backButton()?.click()
      await popped
    })
    expect(rows()).toHaveLength(2)
    expect(chart()).toBeNull()
  })
})
