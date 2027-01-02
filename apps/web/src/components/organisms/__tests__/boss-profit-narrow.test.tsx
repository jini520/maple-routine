/**
 * @jest-environment jsdom
 */
// 좁음 · 중간 폭의 웹 보스 수입. 떠 있는 아이템 가격 입력, 좁은 폭에서 눌러 펼치는 캐릭터 카드, 창으로 남는 드롭 기록, 목록은 페이지이고
// 가격 단계만 창인 아이템 가격 입력과 그 뒤로 가기, 중간 폭의 왼쪽 목록 · 오른쪽 상세를 본다. 넓은 폭은 `boss-profit.test.tsx` 와
// `boss-drops.test.tsx` 가 본다.
import type { DropPriceGroup } from '@maple-routine/core/features/boss-profit/drop-price-store'
import type { BossProfitRow } from '@maple-routine/core/features/boss-profit/rows'
import { MAINTENANCE_CHARACTER_TEXT } from '@maple-routine/core/features/nexon-maintenance/copy'
import { nexonMaintenanceReporter, resetNexonMaintenanceForTest } from '@maple-routine/core/features/nexon-maintenance/store'
import { getCurrentBossProfitPeriod } from '@maple-routine/core/lib/boss/boss-profit-period'
import type { BossCycle } from '@maple-routine/core/types'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { create } from 'zustand'

import { ProfitHost } from '../../../app/profit/profit-host'
import type { FrameKind } from '../../../frame/frame-boot'
import { FrameScope } from '../../../frame/use-frame'

jest.mock('next/navigation', () => ({ usePathname: () => '/profit' }))
jest.mock('@maple-routine/core/features/faq/use-faq-sheet', () => ({ useFaqSheet: () => null }))
jest.mock('../../../app/web-shell', () => ({ useWebSession: () => ({ access: 'ready' }) }))
jest.mock('../../../app/boss/boss-manage-host', () => ({
  BossManageHost: ({ ocid }: { ocid: string }) => <div role="dialog">{`관리 창 ${ocid}`}</div>,
  BossManagePage: ({ chosen, onClose }: { chosen: string; onClose: () => void }) => (
    <>
      <h1>{`관리 페이지 ${chosen}`}</h1>
      <button type="button" onClick={onClose}>
        관리 닫기
      </button>
    </>
  ),
}))
jest.mock('@maple-routine/core/features/boss-profit/store', () => ({
  ...jest.requireActual<object>('@maple-routine/core/features/boss-profit/store'),
  useBossProfitStore: () => mockProfitStore(),
}))
jest.mock('@maple-routine/core/features/boss-profit/period-query', () => ({
  useBossProfitPeriod: (tab: BossCycle, periodKey: string) => ({
    snapshot: {
      rows: mockRows.filter((row) => tab === 'weekly' || row.cycle === 'monthly'),
      weeklySubtotals: tab === 'weekly' ? [] : mockSubtotals,
      unqueryableCards: [{ ocid: 'c', characterName: '청묘', imageUrl: null }],
      dropsByRowKey: {},
      periodState: 'ready',
      periodPendingAggregation: false,
      canGoPreviousPeriod: true,
      ...mockSnapshot,
    },
    loadedTab: tab,
    loadedPeriodKey: periodKey,
    isWindowSyncing: false,
  }),
}))
jest.mock('@maple-routine/core/features/boss-profit/round-view', () => ({
  useBossProfitRound: () => ({ characterIssues: { c: 'unavailable' }, staleCharacterNames: [], hasNetworkFailure: false, error: null }),
}))
jest.mock('@maple-routine/core/features/boss-profit/drop-price-store', () => ({ useDropPriceStore: () => mockPriceStore() }))
jest.mock('@maple-routine/core/features/boss-profit/use-unpriced-drop-count', () => ({ useUnpricedDropCount: () => mockUnpriced }))
jest.mock('@maple-routine/core/features/boss-profit/use-period-error-toast', () => ({ usePeriodLoadErrorToast: () => {} }))
jest.mock('@maple-routine/core/features/boss-profit/monthly-crystals', () => ({
  ...jest.requireActual<object>('@maple-routine/core/features/boss-profit/monthly-crystals'),
  useMonthlyCrystalsUpToWeek: () => null,
}))
jest.mock('@maple-routine/core/features/drop-effect/store', () => ({
  useDropEffectStore: (pick: (state: object) => unknown) => pick({ enabled: false, setEnabled: async () => {} }),
}))
jest.mock('@maple-routine/core/features/maple-id/use-maple-id-owners', () => ({ useMapleIdOwners: () => null }))
jest.mock('@maple-routine/core/features/mvp-grade/store', () => ({ useMvpGradeContext: () => null, autoFeeFrom: () => null }))
jest.mock('@maple-routine/core/features/query/reset-timer', () => ({ useResetBoundaryTick: () => {} }))
jest.mock('@maple-routine/core/features/refresh/freshness', () => ({ useRealtimeFetchedAt: () => null }))
jest.mock('@maple-routine/core/features/schedule-sync/schedule-query', () => ({ refreshSchedules: async () => {} }))
jest.mock('@maple-routine/core/features/schedule-sync/use-schedule-queries', () => ({
  useTrackedOcids: () => mockTracked,
  useCharacterProfiles: () => mockProfiles,
}))
jest.mock('@maple-routine/core/features/schedule-sync/use-sync-error-toast', () => ({
  useScheduleSyncErrorToast: () => {},
  useStaleCharactersToast: () => {},
}))
jest.mock('@maple-routine/core/features/server-sync/record-summary', () => ({ useRecordSummaryPrefetch: () => {} }))
jest.mock('@maple-routine/core/features/tutorial/use-tutorial-page', () => ({ useTutorialPage: (...args: unknown[]) => mockTutorialPage(...args) }))

const mockTutorialPage = jest.fn()

const TRACKED = ['a', 'b', 'c']
let mockTracked = TRACKED
/** 이름을 아는 캐릭터 */
let mockProfiles: object = { a: {} }
/** 가격을 적지 않은 드롭의 수. 모르면 `null` */
let mockUnpriced: number | null = null
/** 기간 스냅샷에서 바꿀 값 */
let mockSnapshot = {}
const WEEK = getCurrentBossProfitPeriod('weekly', new Date()).periodKey
const MONTH = getCurrentBossProfitPeriod('monthly', new Date()).periodKey

function row(ocid: string, characterName: string, overrides: Partial<BossProfitRow> = {}): BossProfitRow {
  return {
    ocid,
    characterName,
    imageUrl: null,
    world: null,
    worldKey: null,
    bossKey: 'lotus',
    bossName: '스우',
    difficulty: 'hard',
    cycle: 'weekly',
    periodKey: WEEK,
    periodLabel: '이번 주',
    priceMeso: 100_000_000,
    maxPartySize: 6,
    partySize: 1,
    payoutMeso: 100_000_000,
    crystalMyShare: null,
    crystalSharesTotal: null,
    splitFeePercent: null,
    isComplete: true,
    defeatedOn: null,
    source: 'auto',
    ...overrides,
  }
}
const mockRows = [
  row('a', '아델'),
  row('b', '세나'),
  row('b', '세나', { bossKey: 'black_mage', bossName: '검은 마법사', difficulty: 'extreme', cycle: 'monthly' }),
]
const mockSubtotals = [{ ocid: 'a', characterName: '아델', imageUrl: null, periodKey: WEEK, totalMeso: 100_000_000, drops: [], state: 'inProgress' }]

function resetPeriod(tab: BossCycle) {
  return { tab, periodKey: tab === 'weekly' ? WEEK : MONTH }
}
/** 탭과 기간만 진짜처럼 바뀌는 보스 수입 스토어 */
const mockProfitStore = create<Record<string, unknown>>((set) => ({
  ...resetPeriod('weekly'),
  setTab: (tab: BossCycle) => set(resetPeriod(tab)),
  goToPreviousPeriod: () => set({ periodKey: '2026-11-26' }),
  goToNextPeriod: () => {},
  goToCurrentPeriod: async () => {},
  followCurrentPeriod: () => {},
  resetToCurrentWeek: () => {},
  retryPeriod: async () => {},
  setRowParty: async () => {},
  setBossDrops: async () => {},
  partyPlans: {},
  loadPartyPlans: async () => {},
}))

const SHARE = { mode: 'even' as const, partySize: 1, myShare: 1, sharesTotal: 1 }
const entry = (dropIndex: number, itemName: string) => ({
  id: `drop-${dropIndex}`,
  ocid: 'a',
  bossKey: 'lotus',
  bossName: '스우',
  difficulty: 'hard' as const,
  periodKey: WEEK,
  dropIndex,
  drop: { dropRecordId: `drop-${dropIndex}`, category: 'equipment' as const, itemKey: `item-${dropIndex}`, itemName, quantity: 1 },
  defaultShare: SHARE,
})
const GROUPS: DropPriceGroup[] = [{ ocid: 'a', characterName: '아델', imageUrl: null, entries: [entry(0, '첫 아이템'), entry(1, '둘째 아이템')] }]
const mockPriceStore = create<Record<string, unknown>>(() => ({
  status: 'ready',
  periodKey: WEEK,
  groups: GROUPS,
  load: async () => {},
  savePrice: async () => {},
  excludePrice: async () => {},
}))

let container: HTMLDivElement
let root: Root

beforeAll(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  ;(globalThis as { ResizeObserver?: unknown }).ResizeObserver = class {
    observe() {}
    disconnect() {}
  }
})

beforeEach(() => {
  resetNexonMaintenanceForTest()
  mockProfiles = { a: {} }
  mockSnapshot = {}
  mockUnpriced = null
  window.history.replaceState({ at: 'profit' }, '', '/profit')
  window.scrollTo = jest.fn()
  mockProfitStore.setState(resetPeriod('weekly'))
  mockPriceStore.setState({ savePrice: async () => {} })
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
  jest.restoreAllMocks()
})

const show = (frame: FrameKind) =>
  act(async () =>
    root.render(
      <FrameScope value={frame}>
        <ProfitHost />
      </FrameScope>,
    ),
  )
const title = () => container.querySelector('h1')?.textContent
const dialog = () => container.querySelector('[role="dialog"]')
const buttons = (name: string) =>
  [...container.querySelectorAll<HTMLButtonElement>('button')].filter((one) => one.getAttribute('aria-label') === name || one.textContent === name)
function button(name: string): HTMLButtonElement {
  const [found] = buttons(name)
  if (found === undefined) throw new Error(`${name} 단추가 없다`)
  return found
}
const press = (name: string) => act(async () => button(name).click())
const nextPop = () => new Promise<void>((resolve) => window.addEventListener('popstate', () => resolve(), { once: true }))
async function goBack(): Promise<void> {
  const popped = nextPop()
  await act(async () => {
    window.history.back()
    await popped
  })
}
/** 단추로 닫으면 더한 방문 기록도 걷힌다. 걷는 뒤로 가기가 끝날 때까지 기다린다 */
async function pressAndRelease(name: string): Promise<void> {
  const popped = nextPop()
  await act(async () => {
    button(name).click()
    await popped
  })
}
/** 지금 방문 기록 칸까지 겹쳐 연 것의 수 */
const pageEntries = () => (window.history.state as { mapleClosablePage?: number }).mapleClosablePage ?? 0
const setScrollY = (value: number) => Object.defineProperty(window, 'scrollY', { value, configurable: true })
const card = (name: string) => `${name} 보스 수입`
const expanded = (name: string) => button(card(name)).getAttribute('aria-expanded')
/** 금액 칸에 숫자를 친다 */
const amountInput = () => dialog()!.querySelector<HTMLInputElement>('input')!
async function typeAmount(value: string): Promise<void> {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(amountInput(), value)
    amountInput().dispatchEvent(new Event('input', { bubbles: true }))
  })
}
const PRICE = '아이템 가격 입력'

describe('제목 줄', () => {
  it('두 폭 모두 제목 줄에는 탭만 있고, `아이템 가격 입력` 은 주간에만 미입력 건수를 달고 떠 있다', async () => {
    mockUnpriced = 12
    for (const frame of ['phone', 'mid'] as const) {
      await show(frame)
      await press('주간')
      const line = container.querySelector('h1')!.closest(':has([role="radiogroup"])')!
      const floating = button(`${PRICE}, 미입력 12건`)
      expect(line.contains(floating)).toBe(false)
      expect(line.contains(button('이전 기간'))).toBe(false)
      expect(floating.closest('[data-fab]')?.textContent).toBe('9+')

      await press('월간')
      expect(container.querySelector('[data-fab]')).toBeNull()
    }
  })

  it('넓은 폭은 제목 줄의 글자 버튼이고 떠 있는 단추가 없다', async () => {
    await show('wide')
    expect(container.querySelector('h1')!.closest(':has([role="radiogroup"])')!.contains(button(PRICE))).toBe(true)
    expect(container.querySelector('[data-fab]')).toBeNull()
  })
})

describe('튜토리얼', () => {
  const ready = () => (mockTutorialPage.mock.lastCall as [string, { ready: boolean }])[1].ready

  afterEach(() => {
    mockTracked = TRACKED
    mockSnapshot = {}
  })

  // 데모 화면을 그리므로 내가 무엇을 보고 있었는지는 상관없다.
  it('지난 주나 월간 탭을 보고 있어도 뜬다', async () => {
    await show('phone')
    expect(ready()).toBe(true)
    await press('이전 기간')
    expect(ready()).toBe(true)
    await press('월간')
    expect(ready()).toBe(true)
  })

  it('캐릭터나 클리어한 보스가 없어도 뜨고, 불러오지 못했으면 뜨지 않는다', async () => {
    const noRows = { rows: [], unqueryableCards: [] }
    mockTracked = []
    mockSnapshot = noRows
    await show('phone')
    expect(ready()).toBe(true)

    mockTracked = TRACKED
    await show('phone')
    expect(ready()).toBe(true)

    mockSnapshot = { ...noRows, periodState: 'failed' }
    await show('phone')
    expect(ready()).toBe(false)
  })
})

describe('넥슨 점검', () => {
  // 앱에서도 보스 관리와 아이템 가격 입력에는 띠가 없고, 누르기 전 페이지에 이미 서 있다.
  it('점검 띠는 제목 위에 서고, 본문 대신 연 관리 · 가격 입력 페이지에는 없다', async () => {
    nexonMaintenanceReporter.maintenance('game', '/character/basic')
    await show('phone')
    const [strip] = buttons('점검 안내 닫기')
    expect(strip!.compareDocumentPosition(container.querySelector('h1')!)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)

    await press(PRICE)
    expect(title()).toBe(PRICE)
    expect(buttons('점검 안내 닫기')).toHaveLength(0)
    await goBack()

    await press(card('아델'))
    await press('보스 관리')
    expect(title()).toBe('관리 페이지 a')
    expect(buttons('점검 안내 닫기')).toHaveLength(0)
  })

  it('카드가 없을 때 이름을 하나도 모르면 언제 채워지는지, 하나라도 알거나 점검이 아니면 처치한 보스가 없다고 적는다', async () => {
    mockSnapshot = { rows: [], unqueryableCards: [], periodState: 'confirmedEmpty' }
    const NO_KILLS = '아직 처치한 보스가 없습니다'

    mockProfiles = {}
    await show('phone')
    expect(container.textContent).toContain(NO_KILLS)

    await act(async () => nexonMaintenanceReporter.maintenance('game', '/character/basic'))
    expect(container.textContent).toContain(MAINTENANCE_CHARACTER_TEXT)
    expect(container.textContent).not.toContain(NO_KILLS)

    mockProfiles = { a: {} }
    await show('mid')
    expect(container.textContent).toContain(NO_KILLS)
  })
})

describe('좁은 폭의 캐릭터 카드', () => {
  it('모두 접힌 채 서고, 누른 카드만 여닫혀 여러 장을 함께 펼칠 수 있다', async () => {
    await show('phone')
    expect([expanded('아델'), expanded('세나')]).toEqual(['false', 'false'])
    expect(container.querySelector('[data-row]')).toBeNull()

    await press(card('아델'))
    await press(card('세나'))
    expect([expanded('아델'), expanded('세나')]).toEqual(['true', 'true'])
    await press(card('아델'))
    expect([expanded('아델'), expanded('세나')]).toEqual(['false', 'true'])
  })

  // 펼침이 다른 기간으로 따라가면 보지 않던 줄이 펼쳐진 채 나온다.
  it('기간이나 탭을 옮기면 모두 접는다', async () => {
    await show('phone')
    await press(card('세나'))
    await press('이전 기간')
    expect(expanded('세나')).toBe('false')

    await press(card('세나'))
    await press('월간')
    expect(expanded('세나')).toBe('false')
  })

  it('금액을 말할 수 없는 카드는 펼 수 없고 금액 자리에 조회 불가가 선다', async () => {
    await show('phone')
    expect(buttons(card('청묘'))).toHaveLength(0)
    expect(container.textContent).toContain('조회 불가')
  })

  it('보스 관리는 펼친 카드의 첫 묶음 머리에 하나만 서고, 그 캐릭터의 관리 페이지를 연다. 닫으면 펼친 카드가 그대로다', async () => {
    await show('phone')
    expect(buttons('보스 관리')).toHaveLength(0)
    await press(card('세나'))
    expect(buttons('보스 관리')).toHaveLength(1)
    expect(button('보스 관리').parentElement!.parentElement!.textContent).toMatch(/^월간/)

    await press('보스 관리')
    expect(title()).toBe('관리 페이지 b')
    await press('관리 닫기')
    expect(expanded('세나')).toBe('true')
  })

  it('월간 탭에서 월간 보스가 없는 캐릭터는 주차별 합계 머리에 보스 관리가 선다', async () => {
    await show('phone')
    await press('월간')
    await press(card('아델'))
    expect(button('보스 관리').parentElement!.parentElement!.textContent).toMatch(/^주차별 합계/)
  })
})

describe('좁은 폭의 드롭 기록', () => {
  it('페이지가 아니라 창으로 열리고 방문 기록을 더하지 않는다', async () => {
    await show('phone')
    await press(card('아델'))
    await press('스우 하드 드롭 아이템 관리')
    expect(dialog()?.textContent).toContain('획득한 아이템을 선택하세요')
    expect(title()).toBe('보스 수입')
    expect(pageEntries()).toBe(0)
  })
})

describe('좁은 폭의 아이템 가격 입력', () => {
  it('목록은 본문 자리에 서는 페이지이고, 기록을 누르면 가격 단계만 그 위의 창으로 뜬다', async () => {
    await show('phone')
    await press(PRICE)
    expect(title()).toBe(PRICE)
    expect(dialog()).toBeNull()
    expect(container.querySelector('[role="radiogroup"]')).toBeNull()
    expect(pageEntries()).toBe(1)

    await press('첫 아이템 가격 입력')
    expect(dialog()?.textContent).toContain('기록 안함')
    expect(buttons('첫 아이템 가격 입력')).toHaveLength(1)
    expect(pageEntries()).toBe(2)
  })

  // 창은 화면 높이의 82% 를 넘지 않는다. 내용이 그보다 길 때 함께 줄지 않으면 확인 단추가 창 밖으로 나간다.
  it('낮은 화면에서 가격 단계는 금액과 분배만 스크롤되고, 아래 단추는 스크롤 밖에 남는다', async () => {
    await show('phone')
    await press(PRICE)
    await press('첫 아이템 가격 입력')

    const scroll = dialog()?.querySelector('.overflow-y-auto')
    expect(scroll?.className).toContain('min-h-0')
    expect(scroll?.textContent).toContain('분배 방식')
    expect(scroll?.textContent).toContain('받는 금액')
    expect(scroll?.textContent).not.toContain('기록 안함')
  })

  // 창과 목록이 함께 닫히면 넣던 가격과 보던 목록을 모두 잃는다.
  it('뒤로 가기는 가격 단계 창을 먼저 닫고, 그다음 목록을 닫는다', async () => {
    await show('phone')
    await press(PRICE)
    await press('첫 아이템 가격 입력')

    await goBack()
    expect(dialog()).toBeNull()
    expect(title()).toBe(PRICE)
    await goBack()
    expect(title()).toBe('보스 수입')
  })

  it('창의 닫기는 창만, 목록의 뒤로 단추는 목록을 더한 방문 기록과 함께 닫는다', async () => {
    await show('phone')
    await press(PRICE)
    await press('첫 아이템 가격 입력')

    await pressAndRelease('닫기')
    expect(dialog()).toBeNull()
    expect(title()).toBe(PRICE)
    await pressAndRelease('뒤로')
    expect(title()).toBe('보스 수입')
    expect(window.history.state).toEqual({ at: 'profit' })
  })

  it('이어서 입력은 다음 기록에서도 같은 창이고, 마지막까지 넣으면 창이 닫혀 목록이 남는다', async () => {
    await show('phone')
    await press(PRICE)
    await press('미입력 2건 이어서 입력')
    await press('기록 안함')
    expect(dialog()?.textContent).toContain('둘째 아이템')
    expect(pageEntries()).toBe(2)

    // 저장을 기다린 뒤 닫혀서, 그린 다음에야 방문 기록을 걷는다.
    const popped = nextPop()
    await press('기록 안함')
    await act(async () => popped)
    expect(dialog()).toBeNull()
    expect(title()).toBe(PRICE)
    expect(pageEntries()).toBe(1)
  })

  // 닫기 단추는 서버 답이 올 때까지 잠긴다. 브라우저의 뒤로 가기는 막을 수 없다. 그렇게 닫은 뒤에 저장이 끝나 다음 기록으로 넘어가면
  // 닫은 창이 다시 뜨고, 목록까지 닫았으면 다음에 열 때 가격 단계부터 뜬다.
  it('저장하는 동안 닫기 단추는 잠기고, 뒤로 가기로 닫으면 저장이 끝나도 닫힌 채로 있다', async () => {
    let finish = () => {}
    mockPriceStore.setState({ savePrice: () => new Promise<void>((resolve) => (finish = resolve)) })
    await show('phone')
    await press(PRICE)
    await press('미입력 2건 이어서 입력')
    await typeAmount('300')
    await act(async () => amountInput().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })))
    expect(button('닫기').disabled).toBe(true)

    await goBack()
    await act(async () => finish())

    expect(dialog()).toBeNull()
    expect(title()).toBe(PRICE)
  })

  it('목록은 맨 위에서 열리고, 가격 단계는 굴린 위치를 건드리지 않으며, 닫으면 열기 전에 보던 위치로 돌아간다', async () => {
    const nextFrame = () => act(async () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())))
    await show('phone')
    setScrollY(640)
    await press(PRICE)
    expect(window.scrollTo).toHaveBeenLastCalledWith(0, 0)

    setScrollY(120)
    jest.mocked(window.scrollTo).mockClear()
    await press('첫 아이템 가격 입력')
    await goBack()
    await nextFrame()
    expect(window.scrollTo).not.toHaveBeenCalled()

    await goBack()
    await nextFrame()
    expect(window.scrollTo).toHaveBeenLastCalledWith(0, 640)
  })

  // 더한 방문 기록을 걷는 뒤로 가기가 늦게 끝나고, 그때 브라우저가 스크롤을 맨 위로 되돌린다.
  it('뒤로 단추로 닫아도 방문 기록을 걷은 뒤에 열기 전에 보던 위치로 돌아간다', async () => {
    // jsdom 은 그리기를 16ms 마다 해서 뒤로 가기가 늘 먼저 끝난다. 크롬처럼 그리기가 먼저 오게 한다.
    jest.spyOn(window, 'requestAnimationFrame').mockImplementation((run) => window.setTimeout(run, 0))
    await show('phone')
    setScrollY(640)
    await press(PRICE)
    setScrollY(0)
    let atPop = 0
    window.addEventListener('popstate', () => (atPop = jest.mocked(window.scrollTo).mock.calls.length), { once: true })
    await pressAndRelease('뒤로')
    await act(async () => new Promise<void>((resolve) => setTimeout(resolve, 80)))

    expect(jest.mocked(window.scrollTo).mock.calls.slice(atPop)).toEqual([[0, 640]])
  })

  it('연 뒤 폭이 바뀌어도 넣던 금액이 남는다', async () => {
    await show('phone')
    await press(PRICE)
    await press('첫 아이템 가격 입력')
    await typeAmount('12')
    const typed = amountInput().value

    await show('mid')
    expect(typed).toContain('12')
    expect(amountInput().value).toBe(typed)
  })
})

describe('중간 폭', () => {
  it('왼쪽 목록에서 고른 캐릭터의 줄이 오른쪽 상세에 선다. 목록 카드에는 셰브런이 없다', async () => {
    await show('mid')
    const list = container.querySelector('ul[aria-label="캐릭터"]')!
    const detail = () => container.querySelector('section[aria-label$="보스 수입"]')!
    expect(list.querySelector('.lucide-chevron-right')).toBeNull()
    expect(detail().getAttribute('aria-label')).toBe(card('아델'))

    await press('세나 보스 수입 보기')
    expect(detail().getAttribute('aria-label')).toBe(card('세나'))
    expect(detail().textContent).toContain('검은 마법사')
  })

  it('아이템 가격 입력은 창이고, 가격 단계는 같은 창 안에서 바뀐다', async () => {
    await show('mid')
    await press(PRICE)
    expect(title()).toBe('보스 수입')
    await press('첫 아이템 가격 입력')
    expect(container.querySelectorAll('[role="dialog"]')).toHaveLength(1)
    expect(buttons('첫 아이템 가격 입력')).toHaveLength(0)
    expect(pageEntries()).toBe(0)
  })
})
