/**
 * @jest-environment jsdom
 */
// 좁음 · 중간 폭의 웹 보스 스케줄러와 보스 관리 페이지. 좁은 폭에서 판 대신 앱 화면의 짜임(제목 줄 아래 줄 · 주간 링 레일 · 고른 캐릭터의
// 두 열 타일)이 서는지, 타일을 누르면 파티 인원 창이 열리는지, `관리` 가 창 대신 연 관리 페이지와 그 뒤로 가기, 보스 수입의 `보스 관리` 가 연
// 같은 페이지, `/boss/manage` 의 좁음 · 중간 폭 배치를 본다. 넓은 폭은 `boss-scheduler.test.tsx` 가 본다.
import { useBossProfitStore } from '@maple-routine/core/features/boss-profit/store'
import { useBossSchedulerStore } from '@maple-routine/core/features/boss-scheduler/store'
import type { BossCharacterView } from '@maple-routine/core/features/boss-scheduler/views'
import { useCharacterSelectionStore } from '@maple-routine/core/features/character-selection/store'
import { nexonMaintenanceReporter, resetNexonMaintenanceForTest } from '@maple-routine/core/features/nexon-maintenance/store'
import { useTrackingModeStore } from '@maple-routine/core/features/tracking-mode/store'
import { matchBossContent } from '@maple-routine/core/lib/boss/boss-matching'
import type { ManualTrackedItem } from '@maple-routine/core/types/scheduler'
import { act, type ReactElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'

import { BossHost } from '../../../app/boss/boss-host'
import { BossManagePageHost } from '../../../app/boss/manage/boss-manage-page-host'
import { ProfitHost } from '../../../app/profit/profit-host'
import type { FrameKind } from '../../../frame/frame-boot'
import { FrameScope } from '../../../frame/use-frame'

jest.mock('next/navigation', () => ({ usePathname: () => '/boss', useRouter: () => ({ push: () => {} }) }))
jest.mock('@maple-routine/core/features/faq/use-faq-sheet', () => ({ useFaqSheet: () => null }))
jest.mock('@maple-routine/core/features/game-data/sync', () => ({ useGameTable: () => undefined }))
jest.mock('@maple-routine/core/features/refresh/freshness', () => ({ useRealtimeFetchedAt: () => null }))
jest.mock('@maple-routine/core/features/schedule-sync/use-sync-error-toast', () => ({
  useScheduleSyncErrorToast: () => undefined,
  useStaleCharactersToast: () => undefined,
}))
jest.mock('@maple-routine/core/features/query/reset-timer', () => ({ useResetBoundaryTick: () => undefined }))
jest.mock('@maple-routine/core/features/mvp-grade/store', () => ({
  ...jest.requireActual('@maple-routine/core/features/mvp-grade/store'),
  useMvpGradeContext: () => null,
}))
jest.mock('@maple-routine/core/features/boss-scheduler/use-boss-schedule', () => ({
  useBossSchedule: () => ({
    status: 'success',
    characters: mockCharacters,
    error: null,
    trackedOcids: ['a', 'b'],
    manualCompletedByOcid: null,
    refresh: async () => {},
  }),
}))
jest.mock('../../../app/web-shell', () => ({ useWebSession: () => ({ access: 'ready' }) }))
// 보스 수입 페이지는 이 기간에 기록 없이 조회만 실패한 아델 카드 하나를 그린다. 상세 카드의 `보스 관리` 를 누르기 위한 최소 값이다.
jest.mock('@maple-routine/core/features/boss-profit/period-query', () => ({
  ...jest.requireActual('@maple-routine/core/features/boss-profit/period-query'),
  useBossProfitPeriod: () => ({
    snapshot: {
      rows: [],
      dropsByRowKey: {},
      weeklySubtotals: [],
      unqueryableCards: [{ ocid: 'a', characterName: '아델', imageUrl: null }],
      periodState: 'confirmedEmpty',
      periodPendingAggregation: false,
    },
    loadedTab: 'weekly',
    loadedPeriodKey: '',
    isWindowSyncing: false,
  }),
}))
jest.mock('@maple-routine/core/features/boss-profit/round-view', () => ({
  useBossProfitRound: () => ({ error: null, staleCharacterNames: [], hasNetworkFailure: false, characterIssues: {}, status: 'success' }),
}))
jest.mock('@maple-routine/core/features/schedule-sync/use-schedule-queries', () => ({
  ...jest.requireActual('@maple-routine/core/features/schedule-sync/use-schedule-queries'),
  useTrackedOcids: () => ['a', 'b'],
  useCharacterProfiles: () => ({}),
}))
jest.mock('@maple-routine/core/features/boss-profit/monthly-crystals', () => ({ useMonthlyCrystalsUpToWeek: () => null }))
jest.mock('@maple-routine/core/features/maple-id/use-maple-id-owners', () => ({ useMapleIdOwners: () => null }))
jest.mock('@maple-routine/core/features/boss-profit/use-unpriced-drop-count', () => ({ useUnpricedDropCount: () => 0 }))
jest.mock('@maple-routine/core/features/boss-profit/use-period-error-toast', () => ({ usePeriodLoadErrorToast: () => undefined }))
jest.mock('@maple-routine/core/features/server-sync/record-summary', () => ({ useRecordSummaryPrefetch: () => undefined }))

function character(ocid: string, characterName: string, level: number, cleared: boolean): BossCharacterView {
  const lotus = matchBossContent({
    bossKey: 'lotus',
    apiName: '스우',
    difficulty: 'hard',
    cycle: 'weekly',
    isRegistered: true,
    isComplete: cleared,
    ownComplete: cleared,
  })
  return {
    ocid,
    characterName,
    worldKey: null,
    level,
    imageUrl: null,
    weeklyBosses: [lotus],
    monthlyBosses: [],
    weeklyBossClearCount: cleared ? 1 : 0,
    weeklyBossClearLimitCount: 12,
    isStale: false,
    syncedAt: null,
    error: null,
  }
}

const mockCharacters: BossCharacterView[] = [character('a', '아델', 298, true), character('b', '청묘', 287, false)]
const tracked = (...keys: string[]): ManualTrackedItem[] => keys.map((bossKey) => ({ kind: 'boss', bossKey, difficulty: 'hard' }))

describe('좁음 · 중간 폭의 보스 스케줄러', () => {
  let container: HTMLDivElement
  let root: Root
  const saved: string[] = []

  beforeAll(() => {
    ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
    ;(globalThis as { ResizeObserver?: unknown }).ResizeObserver = class {
      observe() {}
      disconnect() {}
    }
  })

  beforeEach(() => {
    resetNexonMaintenanceForTest()
    window.history.replaceState({ at: 'boss' }, '', '/boss')
    window.scrollTo = jest.fn()
    saved.length = 0
    useTrackingModeStore.setState({ mode: 'manual' })
    useBossProfitStore.setState({ loadPartyPlans: async () => {} })
    useBossSchedulerStore.setState({
      manualTrackedByOcid: { a: tracked('lotus', 'lucid'), b: tracked('lotus') },
      partySizes: {},
      partyShares: {},
      saveBossManageDraft: async (ocid) => {
        saved.push(ocid)
        return { status: 'saved' }
      },
    })
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
    useCharacterSelectionStore.getState().clearSelection('boss')
  })

  const show = (frame: FrameKind, element: ReactElement) => act(() => root.render(<FrameScope value={frame}>{element}</FrameScope>))
  const rail = () => container.querySelector('ul[aria-label="캐릭터"]')
  const slots = () => [...(rail()?.querySelectorAll<HTMLButtonElement>('button[aria-pressed]') ?? [])]
  /** 한 줄에 둘씩 놓인 타일 */
  const tiles = () => [...container.querySelectorAll('section > .grid-cols-2 > *')]
  const button = (label: string) => container.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)
  const dialogButton = (text: string) =>
    [...(container.querySelector('[role="dialog"]')?.querySelectorAll<HTMLButtonElement>('button') ?? [])].find((candidate) => candidate.textContent === text)
  const nextPop = () => new Promise<void>((resolve) => window.addEventListener('popstate', () => resolve(), { once: true }))

  it('좁은 폭은 판 대신 제목 줄 아래 줄의 관리 · 필터, 주간 링 하나의 레일, 고른 캐릭터의 두 열 타일이다', () => {
    show('phone', <BossHost />)

    expect(container.querySelector('article')).toBeNull()
    const below = button('보스 관리')?.parentElement
    expect(button('보스 관리')?.textContent).toBe('관리')
    expect(below?.querySelector('[role="radiogroup"]')).not.toBeNull()
    expect(below?.contains(container.querySelector('h1'))).toBe(false)
    expect(slots().map((slot) => slot.getAttribute('aria-pressed'))).toEqual(['true', 'false'])
    expect(slots()[0].getAttribute('aria-label')).toBe('Lv.298 아델, 주간 1/2')
    expect(rail()?.querySelectorAll('[data-ring="track"]')).toHaveLength(2)
    expect(tiles()).toHaveLength(2)

    act(() => slots()[1].click())
    expect(slots().map((slot) => slot.getAttribute('aria-pressed'))).toEqual(['false', 'true'])
    expect(tiles()).toHaveLength(1)
  })

  it('끝난 타일은 흐리고 `CLEAR` 를 달며, 타일을 누르면 파티 인원 창이 열린다', () => {
    show('phone', <BossHost />)
    const done = tiles().find((tile) => tile.querySelector('[aria-label="완료"]') !== null)
    const open = tiles().find((tile) => tile !== done)

    expect(done?.querySelector('[aria-label="완료"]')?.textContent).toBe('CLEAR')
    expect(done?.innerHTML).toContain('opacity-45')
    expect(open?.innerHTML).not.toContain('opacity-45')

    act(() => (open as HTMLButtonElement).click())
    expect(container.querySelector('[role="dialog"]')).not.toBeNull()
  })

  it('관리는 창 대신 보스 관리 페이지를 열고, 제목 줄의 뒤로 단추와 휴대폰의 뒤로 가기가 닫는다', async () => {
    show('phone', <BossHost />)
    const visits = window.history.length
    act(() => button('보스 관리')?.click())

    expect(container.querySelector('[role="dialog"]')).toBeNull()
    expect(container.querySelector('h1')?.textContent).toBe('보스 관리')
    expect(window.history.length).toBe(visits + 1)

    let popped = nextPop()
    await act(async () => {
      button('뒤로')?.click()
      await popped
    })
    expect(container.querySelector('h1')?.textContent).toBe('보스 스케줄러')

    act(() => button('보스 관리')?.click())
    popped = nextPop()
    await act(async () => {
      window.history.back()
      await popped
    })
    expect(container.querySelector('h1')?.textContent).toBe('보스 스케줄러')
  })

  // 앱에서도 보스 관리에는 띠가 없고, 관리를 누르기 전 페이지에 이미 서 있다.
  it('점검 띠는 스케줄러의 제목 위에 서고, 관리 페이지에는 없다', () => {
    nexonMaintenanceReporter.maintenance('game', '/character/basic')
    show('phone', <BossHost />)
    const strip = button('점검 안내 닫기')
    expect(strip).not.toBeNull()
    expect(strip!.compareDocumentPosition(container.querySelector('h1')!)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)

    act(() => button('보스 관리')?.click())
    expect(container.querySelector('h1')?.textContent).toBe('보스 관리')
    expect(button('점검 안내 닫기')).toBeNull()
  })

  it('보스 수입의 보스 관리도 좁은 폭에서는 창 대신 그 캐릭터로 연 보스 관리 페이지이고, 뒤로 단추가 보스 수입으로 닫는다', async () => {
    const manage = () => [...container.querySelectorAll<HTMLButtonElement>('button')].find((candidate) => candidate.textContent === '보스 관리')
    show('mid', <ProfitHost />)
    act(() => manage()?.click())
    expect(container.querySelector('[role="dialog"]')).not.toBeNull()

    act(() => root.render(null))
    show('phone', <ProfitHost />)
    act(() => button('아델 보스 수입')?.click())
    act(() => manage()?.click())
    expect(container.querySelector('[role="dialog"]')).toBeNull()
    expect(container.querySelector('h1')?.textContent).toBe('보스 관리')
    expect(slots().map((slot) => slot.getAttribute('aria-pressed'))).toEqual(['true', 'false'])

    const popped = nextPop()
    await act(async () => {
      button('뒤로')?.click()
      await popped
    })
    expect(container.querySelector('h1')?.textContent).toBe('보스 수입')
  })

  it('관리 페이지는 스케줄러에서 고른 캐릭터로 시작하고, 바꾼 것이 있는 채로 캐릭터를 바꾸면 묻는다', async () => {
    show('phone', <BossHost />)
    act(() => slots()[1].click())
    act(() => button('보스 관리')?.click())

    expect(slots().map((slot) => slot.getAttribute('aria-pressed'))).toEqual(['false', 'true'])
    act(() => container.querySelector<HTMLButtonElement>('button[role="checkbox"][aria-checked="false"]')?.click())
    act(() => slots()[0].click())
    expect(container.querySelector('[role="dialog"]')?.textContent).toContain('저장하지 않은 변경이 있어요')

    await act(async () => {
      dialogButton('저장')?.click()
    })
    expect(saved).toEqual(['b'])
    expect(slots().map((slot) => slot.getAttribute('aria-pressed'))).toEqual(['true', 'false'])
    expect(container.querySelector('h1')?.textContent).toBe('보스 관리')
  })

  it('보스 관리 페이지는 좁은 폭에서 링 없는 레일 · 한 열 목록 · 바닥 저장이고, 중간 폭에서 위 레일 · 두 열 목록 · 판 안 저장이다', () => {
    show('phone', <BossManagePageHost />)
    expect(rail()?.querySelectorAll('[data-ring="empty"]')).toHaveLength(2)
    expect(rail()?.querySelectorAll('[data-ring="track"]')).toHaveLength(0)
    expect(container.querySelector('.grid-cols-1')).not.toBeNull()
    expect(container.querySelector('.grid-cols-2')).toBeNull()
    expect(container.querySelector('[data-bottom-dock] button')?.textContent).toBe('저장')

    act(() => root.render(null))
    show('mid', <BossManagePageHost />)
    expect(rail()?.querySelectorAll('[data-ring="empty"]')).toHaveLength(2)
    expect(container.querySelector('.grid-cols-2')).not.toBeNull()
    expect(container.querySelector('[data-bottom-dock]')).toBeNull()
    expect(container.querySelector('section')?.textContent).toContain('저장')
  })
})
