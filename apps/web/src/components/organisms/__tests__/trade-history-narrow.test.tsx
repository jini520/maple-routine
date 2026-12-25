/**
 * @jest-environment jsdom
 */
// 좁음 · 중간 폭의 웹 거래 내역. 본문 폭 752(창 폭 800)를 사이에 두고 필터가 목록 왼쪽과 위로 갈리는지, 좁은 폭의 필터 카드가 목록 위에
// 쌓이는지, 폭이 바뀌어도 넣던 필터가 남는지 본다. 넓은 폭은 `trade-history.test.tsx` 가 본다.
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'

import { TradesHost } from '../../../app/cashbook/trades/trades-host'
import type { FrameKind } from '../../../frame/frame-boot'
import { FrameScope } from '../../../frame/use-frame'

jest.mock('next/navigation', () => ({ usePathname: () => '/cashbook/trades', useRouter: () => ({ push: () => {} }) }))
jest.mock('../../../app/web-shell', () => ({ useWebSession: () => ({ access: 'ready' }) }))
jest.mock('@maple-routine/core/features/faq/use-faq-sheet', () => ({ useFaqSheet: () => null }))
jest.mock('@maple-routine/core/features/refresh/freshness', () => ({ useRealtimeFetchedAt: () => null }))
jest.mock('@maple-routine/core/features/cashbook/records', () => ({
  ...jest.requireActual<object>('@maple-routine/core/features/cashbook/records'),
  loadTrackedCharacters: async () => [],
}))
jest.mock('@maple-routine/core/features/trade-history/query', () => ({
  useTradeHistory: () => ({ data: { rows: [], owners: [], floorDateKey: '2025-06-01' }, failed: false, retry: () => {} }),
}))

let container: HTMLDivElement
let root: Root
let bodyWidth = 0
let resized: (() => void)[] = []

beforeAll(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  ;(globalThis as { ResizeObserver?: unknown }).ResizeObserver = class {
    constructor(private readonly callback: () => void) {}
    observe() {
      resized.push(this.callback)
    }
    disconnect() {
      resized = resized.filter((each) => each !== this.callback)
    }
  }
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => bodyWidth })
})

afterAll(() => {
  delete (HTMLElement.prototype as { clientWidth?: number }).clientWidth
})

beforeEach(() => {
  resized = []
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

async function show(frame: FrameKind, width: number): Promise<void> {
  bodyWidth = width
  await act(async () => {
    root.render(
      <FrameScope value={frame}>
        <TradesHost />
      </FrameScope>,
    )
  })
  await act(async () => resized.forEach((notify) => notify()))
}
const search = () => container.querySelector<HTMLInputElement>('input[placeholder="아이템 검색"]')!
/** 기간 · 캐릭터 · 검색을 모두 담은 가장 작은 상자 */
const filter = () => search().closest('[data-trade-filter]')!
const place = () => filter().getAttribute('data-trade-filter')
/** 필터가 화면을 내려도 따라오는가 */
const follows = () => filter().closest('.sticky') !== null

describe('필터의 자리', () => {
  // 폭 구간은 600 ~ 1023 하나라 800 은 본문 폭으로 가른다.
  it('중간 폭은 본문 폭 752 부터 목록 왼쪽에서 따라오고, 그보다 좁으면 목록 위 한 판이다', async () => {
    await show('mid', 752)
    expect([place(), follows()]).toEqual(['side', true])
    await show('mid', 751)
    expect([place(), follows()]).toEqual(['top', false])
    await show('mid', 772)
    expect([place(), follows()]).toEqual(['side', true])
  })

  it('좁은 폭은 목록 위의 카드이고 따라오지 않는다', async () => {
    await show('phone', 358)
    expect([place(), follows()]).toEqual(['stack', false])
    expect(filter().textContent).toContain('기간')
    expect(filter().textContent).toContain('캐릭터')
  })

  // 가려 둔 본문은 폭이 0 으로 재진다. 좁은 폭의 인벤토리가 열린 동안이 그렇다.
  it('가려진 동안의 폭 0 은 세지 않아, 다시 보일 때 필터의 자리가 흔들리지 않는다', async () => {
    await show('mid', 772)
    await show('mid', 0)
    expect(place()).toBe('side')
  })

  it('폭이 바뀌어도 넣던 검색이 남는다', async () => {
    await show('phone', 358)
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(search(), '벨트')
      search().dispatchEvent(new Event('input', { bubbles: true }))
    })
    await show('mid', 700)
    expect(search().value).toBe('벨트')
    await show('mid', 800)
    expect(search().value).toBe('벨트')
  })
})
