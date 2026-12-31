/**
 * @jest-environment jsdom
 */
// 좁음 · 중간 폭의 웹 컨텐츠 스케줄러. 좁은 폭에서 판 대신 앱 화면의 짜임(제목 줄 아래 줄 · 초상화 레일 · 고른 캐릭터의 두 열 타일)이 서는지,
// `관리` 가 창 대신 연 관리 페이지와 그 뒤로 가기 · 확인 창, 중간 폭 판 머리의 자리와 타일 폭, 자리가 바뀐 판이 그대로
// 남는 것, 지하 수로 · 무릉도장이 끝난 모양을 본다. 넓은 폭은 `content-scheduler.test.tsx` 가 본다.
import { characterContentList } from '@maple-routine/core/features/content-scheduler/content-lists'
import { useContentSchedulerStore } from '@maple-routine/core/features/content-scheduler/store'
import type { ContentCharacterView } from '@maple-routine/core/features/content-scheduler/views'
import type { MapleIdOwners } from '@maple-routine/core/features/maple-id/owners'
import { nexonMaintenanceReporter, resetNexonMaintenanceForTest } from '@maple-routine/core/features/nexon-maintenance/store'
import { useTrackingModeStore } from '@maple-routine/core/features/tracking-mode/store'
import { useCharacterSelectionStore } from '@maple-routine/core/features/character-selection/store'
import { GUILD_UNDERGROUND_WATERWAY_KEY, MU_LUNG_DOJO_KEY } from '@maple-routine/core/lib/scheduler/content-kinds'
import type { DailyContent, WeeklyContent } from '@maple-routine/core/types'
import { act, type ReactElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'

import { ContentHost } from '../../../app/content/content-host'
import type { FrameKind } from '../../../frame/frame-boot'
import { FrameScope } from '../../../frame/use-frame'
import { ContentSchedulerBody, type ContentCardView } from '../../templates/ContentSchedulerBody'
import { ContentGroups } from '../ContentScheduleCard'

jest.mock('next/navigation', () => ({ usePathname: () => '/content', useRouter: () => ({ push: () => {} }) }))
jest.mock('@maple-routine/core/features/faq/use-faq-sheet', () => ({ useFaqSheet: () => null }))
jest.mock('@maple-routine/core/features/game-data/sync', () => ({ useGameTable: () => undefined }))
jest.mock('@maple-routine/core/features/refresh/freshness', () => ({ useRealtimeFetchedAt: () => null }))
jest.mock('@maple-routine/core/features/schedule-sync/use-sync-error-toast', () => ({ useScheduleSyncErrorToast: () => undefined }))
jest.mock('@maple-routine/core/features/query/reset-timer', () => ({ useResetBoundaryTick: () => undefined }))
jest.mock('@maple-routine/core/features/content-scheduler/use-content-schedule', () => ({
  useContentSchedule: () => ({ status: 'success', characters: mockCharacters, error: null, trackedOcids: ['a', 'b'], refresh: async () => {} }),
}))
jest.mock('@maple-routine/core/features/maple-id/use-maple-id-owners', () => ({ useMapleIdOwners: () => mockOwners }))
jest.mock('../../../app/web-shell', () => ({ useWebSession: () => ({ access: 'ready' }) }))

const CERNIUM = 'daily_quest_cernium'
const ARCS = 'daily_quest_arcs'
const ODIUM = 'daily_quest_odium'

function quest(contentKey: string, questState: 0 | 1 | 2): DailyContent {
  return { contentKey, apiName: contentKey, kind: 'quest', isRegistered: true, nowCount: 0, maxCount: 0, questState }
}

function scored(contentKey: string, nowCount: number): WeeklyContent {
  return { contentKey, apiName: '점수 컨텐츠', kind: 'contents', isRegistered: true, nowCount, maxCount: 0, questState: null }
}

function character(ocid: string, characterName: string, level: number, dailyContents: DailyContent[], weeklyContents: WeeklyContent[] = []): ContentCharacterView {
  return { ocid, characterName, level, imageUrl: null, worldKey: null, guildName: '단풍', dailyContents, weeklyContents, isStale: false, syncedAt: null, error: null }
}

const mockCharacters: ContentCharacterView[] = [
  character('a', '아델', 298, [quest(CERNIUM, 2), quest(ARCS, 0)]),
  character('b', '청묘', 287, [quest(ODIUM, 0)]),
]
const mockOwners: MapleIdOwners = { ofOcid: { a: 'm1', b: 'm1' }, order: ['m1'] }

describe('좁음 · 중간 폭의 컨텐츠 스케줄러', () => {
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
    window.history.replaceState({ at: 'content' }, '', '/content')
    window.scrollTo = jest.fn()
    saved.length = 0
    useTrackingModeStore.setState({ mode: 'manual' })
    useContentSchedulerStore.setState({
      manualTrackedByOcid: {
        a: [
          { kind: 'daily', contentKey: CERNIUM },
          { kind: 'daily', contentKey: ARCS },
        ],
        b: [{ kind: 'daily', contentKey: ODIUM }],
      },
      saveManualContentDraft: async (ocid) => {
        saved.push(ocid)
      },
    })
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
    jest.restoreAllMocks()
  })

  const show = (frame: FrameKind, element: ReactElement) => act(() => root.render(<FrameScope value={frame}>{element}</FrameScope>))
  const rail = (label = '캐릭터') => container.querySelector(`ul[aria-label="${label}"]`)
  const slots = (label = '캐릭터') => [...(rail(label)?.querySelectorAll<HTMLButtonElement>('button[aria-pressed]') ?? [])]
  /** 한 줄에 둘씩 놓인 타일 */
  const tiles = () => [...container.querySelectorAll('section > .grid-cols-2 > *')]
  const button = (label: string) => container.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)
  const buttonByText = (text: string) => [...container.querySelectorAll<HTMLButtonElement>('button')].find((candidate) => candidate.textContent === text)
  const dialogButton = (text: string) =>
    [...(container.querySelector('[role="dialog"]')?.querySelectorAll<HTMLButtonElement>('button') ?? [])].find((candidate) => candidate.textContent === text)
  const nextPop = () => new Promise<void>((resolve) => window.addEventListener('popstate', () => resolve(), { once: true }))

  it('좁은 폭은 판 대신 제목 줄 아래 줄의 관리 · 세그먼트, 초상화 레일, 고른 캐릭터 하나의 두 열 타일이다', () => {
    show('phone', <ContentHost />)

    expect(container.querySelector('article')).toBeNull()
    const below = button('컨텐츠 관리')?.parentElement
    expect(button('컨텐츠 관리')?.textContent).toBe('관리')
    expect(below?.querySelector('[role="radiogroup"]')).not.toBeNull()
    expect(below?.contains(container.querySelector('h1'))).toBe(false)
    expect(slots().map((slot) => slot.getAttribute('aria-pressed'))).toEqual(['true', 'false'])
    expect(tiles()).toHaveLength(2)

    act(() => slots()[1].click())
    expect(slots().map((slot) => slot.getAttribute('aria-pressed'))).toEqual(['false', 'true'])
    expect(tiles()).toHaveLength(1)
  })

  it('레일 칸의 링은 왼쪽 일일 · 오른쪽 주간이고, 공유 탭 레일은 링과 레벨이 없는 메이플 ID 칸이다', () => {
    show('phone', <ContentHost />)
    expect(slots()[0].getAttribute('aria-label')).toBe('Lv.298 아델, 일일 1/2 · 주간 0/0')

    act(() => buttonByText('공유')?.click())
    expect(rail()).toBeNull()
    const mapleIds = slots('메이플 ID')
    expect(mapleIds).toHaveLength(1)
    expect(mapleIds[0].getAttribute('aria-label')).not.toMatch(/^Lv\./)
    expect(rail('메이플 ID')?.querySelectorAll('[data-ring="empty"]')).toHaveLength(1)
  })

  it('끝난 타일은 글자를 흐리고 `CLEAR` 를 단다', () => {
    show('phone', <ContentHost />)
    const [done, open] = tiles()

    expect(done.querySelector('[aria-label="완료"]')?.textContent).toBe('CLEAR')
    expect(done.innerHTML).toContain('opacity-45')
    expect(open.querySelector('[aria-label="완료"]')).toBeNull()
    expect(open.innerHTML).not.toContain('opacity-45')
  })

  // 앱에서도 컨텐츠 관리에는 띠가 없고, 관리를 누르기 전 페이지에 이미 서 있다.
  it('점검 띠는 스케줄러의 제목 위에 서고, 관리 페이지에는 없다', () => {
    nexonMaintenanceReporter.maintenance('game', '/character/basic')
    show('phone', <ContentHost />)
    const strip = button('점검 안내 닫기')
    expect(strip).not.toBeNull()
    expect(strip!.compareDocumentPosition(container.querySelector('h1')!)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)

    act(() => button('컨텐츠 관리')?.click())
    expect(container.querySelector('h1')?.textContent).toBe('컨텐츠 관리')
    expect(button('점검 안내 닫기')).toBeNull()
  })

  // 앱처럼 화면 하나다. 휴대폰의 뒤로 가기가 스케줄러를 떠나지 않게 방문 기록을 하나 더한다.
  it('관리는 창 대신 관리 페이지를 열고, 제목 줄의 뒤로 단추와 휴대폰의 뒤로 가기가 닫는다', async () => {
    show('phone', <ContentHost />)
    const visits = window.history.length
    act(() => button('컨텐츠 관리')?.click())

    expect(container.querySelector('[role="dialog"]')).toBeNull()
    expect(container.querySelector('h1')?.textContent).toBe('컨텐츠 관리')
    expect(window.history.length).toBe(visits + 1)

    let popped = nextPop()
    await act(async () => {
      button('뒤로')?.click()
      await popped
    })
    expect(container.querySelector('h1')?.textContent).toBe('컨텐츠 스케줄러')

    act(() => button('컨텐츠 관리')?.click())
    popped = nextPop()
    await act(async () => {
      window.history.back()
      await popped
    })
    expect(container.querySelector('h1')?.textContent).toBe('컨텐츠 스케줄러')
  })

  it('관리 페이지는 링 없는 레일 · 한 판의 한 열 목록 · 바닥 저장이고, 바꾼 것이 있는 채로 캐릭터를 바꾸면 묻는다', async () => {
    show('phone', <ContentHost />)
    act(() => button('컨텐츠 관리')?.click())

    expect(rail()?.querySelectorAll('[data-ring="empty"]')).toHaveLength(2)
    expect(rail()?.querySelectorAll('[data-ring="track"]')).toHaveLength(0)
    const save = container.querySelector('[data-bottom-dock] button')
    expect(save?.textContent).toBe('저장')
    expect(save?.hasAttribute('disabled')).toBe(true)

    act(() => container.querySelector<HTMLButtonElement>('button[role="checkbox"][aria-checked="false"]:not([disabled])')?.click())
    expect(container.querySelector('[data-bottom-dock] button')?.hasAttribute('disabled')).toBe(false)

    act(() => slots()[1].click())
    expect(container.querySelector('[role="dialog"]')?.textContent).toContain('저장하지 않은 변경이 있어요')
    expect(slots()[0].getAttribute('aria-pressed')).toBe('true')

    await act(async () => {
      dialogButton('저장')?.click()
    })
    expect(saved).toEqual(['a'])
    expect(container.querySelector('[role="dialog"]')).toBeNull()
    expect(slots()[1].getAttribute('aria-pressed')).toBe('true')
    // 저장해도 페이지에 남고, 관리 페이지에서 고른 캐릭터는 스케줄러로 돌아와도 이어진다.
    expect(container.querySelector('h1')?.textContent).toBe('컨텐츠 관리')
    const popped = nextPop()
    await act(async () => {
      button('뒤로')?.click()
      await popped
    })
    expect(slots().map((slot) => slot.getAttribute('aria-pressed'))).toEqual(['false', 'true'])
  })

  it('중간 폭의 판 머리는 판 폭 752(창 폭 800)부터 왼쪽이고, 그보다 좁으면 판 위 한 줄이다. 넓은 폭은 판이 넓어도 위다', () => {
    const cards: ContentCardView[] = [
      { key: 'a', head: { kind: 'character', name: '아델', level: 298, imageUrl: null, worldKey: null, unavailable: false }, body: { kind: 'pending' } },
    ]
    const page = () => <ContentSchedulerBody faq={null} caption="" tab="daily" onSelectTab={() => {}} state={{ kind: 'cards', cards }} onManage={() => {}} />
    const boardAt = (frame: FrameKind, width: number) => {
      jest.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ width } as DOMRect)
      act(() => root.render(null))
      show(frame, page())
      return (container.querySelector('article')?.getAttribute('class') ?? '').split(' ')
    }

    expect(boardAt('mid', 752)).not.toContain('flex-col')
    expect(boardAt('mid', 751)).toContain('flex-col')
    expect(boardAt('wide', 1200)).toContain('flex-col')
  })

  it('중간 폭의 타일은 136 이고, 한 줄에 다 들지 않으면 고르게 나눈다', () => {
    jest.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ width: 772 } as DOMRect)
    const list = characterContentList(
      character('a', '아델', 298, ['cernium', 'arcs', 'odium', 'dowonkyung', 'arteria'].map((region) => quest(`daily_quest_${region}`, 0))),
      'daily',
      { manualItems: [], mode: 'auto', weeklyPeriodKey: '2026-12-17' },
    )
    const cards: ContentCardView[] = [
      { key: 'a', head: { kind: 'character', name: '아델', level: 298, imageUrl: null, worldKey: null, unavailable: false }, body: { kind: 'list', list } },
    ]
    show('mid', <ContentSchedulerBody faq={null} caption="" tab="daily" onSelectTab={() => {}} state={{ kind: 'cards', cards: [...cards, { ...cards[0], key: 'b' }] }} />)

    // 넓은 폭의 줄 나누기는 중간 폭에 걸리지 않는다. 판을 하나씩 쌓는다
    for (const board of container.querySelectorAll<HTMLElement>('article')) expect(board.parentElement?.style.gridRow).toBe('')
    const grid = container.querySelector<HTMLElement>('article section > .grid')
    expect(grid?.children).toHaveLength(5)
    expect(grid?.style.gridTemplateColumns).toBe('repeat(3, 136px)')
  })

  // 판이 새로 만들어지면 닫힌 관리 창이 초점을 돌려줄 버튼이 사라진다
  it('탭이나 창 폭이 바뀌어 판의 자리가 달라져도 판은 그대로 남는다', () => {
    const cardsOf = (counts: readonly number[]): ContentCardView[] =>
      counts.map((count, index) => ({
        key: `c${index}`,
        head: { kind: 'character', name: `캐릭터 ${index}`, level: 298, imageUrl: null, worldKey: null, unavailable: false },
        body: {
          kind: 'list',
          list: characterContentList(character(`c${index}`, `캐릭터 ${index}`, 298, Array.from({ length: count }, (_, item) => quest(`item_${item}`, 0))), 'daily', {
            manualItems: [],
            mode: 'auto',
            weeklyPeriodKey: '2026-12-17',
          }),
        },
      }))
    const page = (counts: readonly number[]) => (
      <ContentSchedulerBody faq={null} caption="" tab="daily" onSelectTab={() => {}} state={{ kind: 'cards', cards: cardsOf(counts) }} onManage={() => {}} />
    )
    const boards = () => [...container.querySelectorAll('article')]
    const rows = () => boards().map((board) => board.parentElement?.style.gridRow)

    show('wide', page([2, 4, 1]))
    const before = boards()
    expect(rows()).toEqual(['1 / span 1', '1 / span 1', '1 / span 1'])
    show('wide', page([18, 2, 1]))
    expect(rows()).toEqual(['1 / span 2', '1 / span 1', '2 / span 1'])
    expect(boards().map((board) => before.indexOf(board))).toEqual([0, 1, 2])
    show('mid', page([18, 2, 1]))
    expect(boards().map((board) => before.indexOf(board))).toEqual([0, 1, 2])
  })

  // 점수와 층수는 상한이 없어 다 했다는 뜻의 흐림과 `CLEAR` 가 맞지 않는다. 그 주에 참여했으면 완료로 센다.
  it.each([
    ['지하 수로', GUILD_UNDERGROUND_WATERWAY_KEY, 2400],
    ['무릉도장', MU_LUNG_DOJO_KEY, 61],
  ])('%s은(는) 끝나도 어느 폭에서나 흐리지 않고 `CLEAR` 가 없으며, 묶음 완료 수에는 든다', (_, contentKey, value) => {
    const list = characterContentList(character('a', '아델', 298, [], [scored(contentKey, value)]), 'weekly', { manualItems: [], mode: 'auto', weeklyPeriodKey: '2026-12-17' })
    const group = list.groups.find((candidate) => candidate.items.some((item) => item.content.contentKey === contentKey))
    expect(group?.count?.completed).toBe(1)

    for (const frame of ['wide', 'phone'] as const) {
      act(() => root.render(null))
      show(frame, <ContentGroups list={list} />)
      expect(container.innerHTML).not.toMatch(/opacity-(45|20|\[)/)
      expect(container.querySelector('[aria-label="완료"]')).toBeNull()
      expect(container.textContent).toContain(String(value))
    }
  })

  afterAll(() => {
    useCharacterSelectionStore.getState().clearSelection('content')
  })
})
