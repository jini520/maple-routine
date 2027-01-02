/**
 * @jest-environment jsdom
 */
// 좁음 · 중간 폭의 웹 파티 스케줄. 떠 있는 두 단추, 회차 카드의 캐릭터 칸, 손으로 넘기는 보드, 창 대신 본문 자리에 서는
// 페이지와 그 뒤로 가기 · 바닥 고정 영역을 본다. 넓은 폭은 `party-schedule.test.tsx` 와 `party-time.test.tsx` 가 본다.
import { occurrencesInWeek } from '@maple-routine/core/features/party-appointments/occurrences'
import { weekTimeline } from '@maple-routine/core/features/party-appointments/timeline'
import { usePartyScheduleViewStore } from '@maple-routine/core/features/party-appointments/view-preference'
import { resetWeekStartOf } from '@maple-routine/core/lib/calendar'
import { getCurrentKstDateKey } from '@maple-routine/core/lib/scheduler/reset-clock'
import type { Party } from '@maple-routine/core/types/party'
import type { PartyAppointment } from '@maple-routine/core/types/party-appointment'
import { act, type ReactElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { create } from 'zustand'

import { AppointmentsHost } from '../../../app/appointments/appointments-host'
import type { FrameKind } from '../../../frame/frame-boot'
import { FrameScope } from '../../../frame/use-frame'
import { AppointmentBoard } from '../AppointmentBoard'

jest.mock('next/navigation', () => ({ usePathname: () => '/appointments' }))
jest.mock('@maple-routine/core/features/faq/use-faq-sheet', () => ({ useFaqSheet: () => null }))
jest.mock('@maple-routine/core/features/boss-scheduler/use-boss-schedule', () => ({ useBossSchedule: () => ({ characters: mockCharacters }) }))
jest.mock('@maple-routine/core/features/party-appointments/picker-source', () => ({
  useBossPickerSource: () => ({ characters: [], initialOcid: 'a', sectionsOf: () => ({ party: [], scheduler: [], all: [] }) }),
}))
jest.mock('@maple-routine/core/features/party-appointments/query', () => ({
  loadPartyAppointments: async () => mockAppointments,
  usePartyAppointments: () => ({ appointments: mockAppointments, stored: mockAppointments, hidden: () => false, loaded: true }),
  useParties: () => {
    const parties = mockPartyStore((state) => state.parties)
    return { parties, storedParties: parties, loaded: true }
  },
  savePartySchedule: (book: { parties: Party[] }) => mockWriteParties(book),
  removePartySchedule: (book: { parties: Party[] }) => mockWriteParties(book),
}))
jest.mock('../../../app/web-shell', () => ({ useWebSession: () => ({ access: 'ready' }) }))

/** 서버가 곧바로 받는 가짜 저장 */
async function mockWriteParties(book: { parties: Party[] }): Promise<'saved'> {
  mockPartyStore.setState({ parties: [...book.parties] })
  return 'saved'
}

const mockCharacters = [
  { ocid: 'a', characterName: '아델', imageUrl: null, worldKey: null },
  { ocid: 'b', characterName: '세나', imageUrl: null, worldKey: null },
]
const THIS_WEEK = resetWeekStartOf(getCurrentKstDateKey(new Date()))
const mockAppointments: PartyAppointment[] = [
  {
    id: 'weekly',
    bosses: [
      { ocid: 'a', bossKey: 'kaling', difficulty: 'extreme' },
      { ocid: 'b', bossKey: 'kaling', difficulty: 'extreme' },
    ],
    timeKst: '20:00',
    durationMinutes: 60,
    leadMinutes: 10,
    schedule: { type: 'weekly', weekday: 6, fromWeek: THIS_WEEK, untilWeek: null },
    exceptions: {},
  },
]
/** 저장이 파티 목록을 바꾸면 배선이 새 목록으로 다시 그린다. 운영에서는 쿼리가 하는 일이다 */
const mockPartyStore = create<{ parties: Party[] }>(() => ({ parties: [] }))
const LIMBO: Party = { id: 'p-limbo', bosses: [{ bossKey: 'limbo', difficulty: 'hard', ocid: 'a' }], leadMinutes: null }

let container: HTMLDivElement
let root: Root
let frame: FrameKind

beforeAll(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  ;(globalThis as { ResizeObserver?: unknown }).ResizeObserver = class {
    observe() {}
    disconnect() {}
  }
})

beforeEach(() => {
  window.history.replaceState({ at: 'appointments' }, '', '/appointments')
  window.scrollTo = jest.fn()
  usePartyScheduleViewStore.setState({ view: 'list', loaded: true })
  mockPartyStore.setState({ parties: [LIMBO] })
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
  jest.restoreAllMocks()
})

async function show(next: FrameKind, element: ReactElement = <AppointmentsHost />): Promise<void> {
  frame = next
  await act(async () => root.render(<FrameScope value={frame}>{element}</FrameScope>))
}
/** 숨긴 본문을 뺀, 지금 보이는 요소 */
const seen = <T extends Element>(selector: string) => [...container.querySelectorAll<T>(selector)].filter((one) => one.closest('.hidden') === null)
const title = () => seen('h1')[0]?.textContent
const dialog = () => container.querySelector('[role="dialog"]')
function button(name: string): HTMLButtonElement {
  const found = seen<HTMLButtonElement>('button').find((one) => one.getAttribute('aria-label') === name || one.textContent === name)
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
/** 지금 방문 기록 칸까지 겹쳐 연 페이지 수 */
const pageEntries = () => (window.history.state as { mapleClosablePage?: number }).mapleClosablePage ?? 0
const DETAIL = '20:00 스케줄 상세'
const PARTY_TIME = '파티 시간 정하기, 시간 미정 1개'
const pressParty = () => act(async () => seen<HTMLButtonElement>('button').find((one) => one.textContent?.includes('시간 정하기'))!.click())

describe('목록과 보드', () => {
  it('두 폭 모두 제목 줄에는 `목록 · 보드` 만 있고, ＋ 와 파티 시간 정하기가 떠 있다. 파티 시간 정하기가 위다', async () => {
    for (const next of ['phone', 'mid'] as const) {
      await show(next)
      const line = seen('h1')[0]!.closest(':has([role="radiogroup"])')!
      expect([PARTY_TIME, '스케줄 추가'].map((name) => line.contains(button(name)))).toEqual([false, false])
      const floating = (name: string) => button(name).closest('[data-fab]')
      expect(floating(PARTY_TIME)?.getAttribute('data-fab')).toBe('upper')
      expect(floating(PARTY_TIME)?.textContent).toBe('1')
      expect(floating('스케줄 추가')?.getAttribute('data-fab')).toBe('')
    }
  })

  it('떠 있는 ＋ 를 누르면 `매주 반복` · `한 번만` 이 펴지고, 고르면 스케줄을 적는 곳이 열린다', async () => {
    await show('phone')
    await press('스케줄 추가')
    expect(seen('[role="menuitem"]').map((one) => one.textContent)).toEqual(['매주 반복고정 파티 등록', '한 번만일회성 파티 등록'])
    await press('매주 반복고정 파티 등록')
    expect(title()).toBe('반복 스케줄 추가')
  })

  it('회차 카드의 캐릭터 칸은 좁은 폭에서 반 폭에 드는 이웃끼리 둘씩 서고, 중간 폭은 240 열에 맞춘다', async () => {
    const cells = () => [...button(DETAIL).querySelectorAll<HTMLElement>('.rounded-2xl.bg-field')].map((cell) => cell.style)
    await show('phone')
    expect(cells()).toHaveLength(2)
    expect(cells().every((style) => style.minWidth === 'calc(50% - 3px)')).toBe(true)

    await show('mid')
    expect(cells().map((style) => style.width)).toEqual(['240px', '240px'])
  })

  // 화살표가 없는 폭에서 오늘 칸이 왼쪽 끝에 붙으면 그 앞에 칸이 더 있는지 알 수 없다.
  it('좁은 폭의 보드는 화살표가 없고, 오늘 칸을 앞 칸이 20 보이게 연다. 같은 주에서 다시 그려도 넘긴 위치를 둔다', async () => {
    jest.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(292)
    const week = '2026-11-26'
    const board = (nowMs: number) => (
      <AppointmentBoard
        days={weekTimeline(occurrencesInWeek(mockAppointments, week), week, nowMs, new Set())}
        todayKey="2026-11-28"
        nowMs={nowMs}
        characters={new Map()}
        onPressOccurrence={() => {}}
      />
    )
    await show('phone', board(0))
    expect(container.querySelector('[aria-label="뒤 날"]')).toBeNull()
    const track = container.querySelector('section')!.parentElement!
    expect(track.scrollLeft).toBe(2 * (292 + 8) - 20)

    track.scrollLeft = 900
    await show('phone', board(60_000))
    expect(track.scrollLeft).toBe(900)
  })
})

describe('스케줄 페이지', () => {
  it('좁은 폭은 창 대신 본문 자리에 페이지를 열고, 버튼은 바닥 고정 영역에 선다', async () => {
    await show('phone')
    await press(DETAIL)

    expect(dialog()).toBeNull()
    expect(title()).toBe('스케줄')
    expect(seen('[aria-label="시간표"], [data-fab]')).toHaveLength(0)
    // 가려진 떠 있는 단추의 높이만큼 문서 끝에 여백을 두면, 바닥 고정 영역의 여백과 달라진다.
    expect(container.querySelector('[data-fab]:not([data-page-covered] *)')).toBeNull()
    expect(button('수정').closest('[data-bottom-dock]')).not.toBeNull()
    expect(pageEntries()).toBe(1)
  })

  it('중간 폭은 창이고 방문 기록을 더하지 않는다', async () => {
    await show('mid')
    await press(DETAIL)

    expect(dialog()).not.toBeNull()
    expect(container.querySelector('[data-bottom-dock]')).toBeNull()
    expect(pageEntries()).toBe(0)
  })

  it('뒤로 단추는 앞 단계로 가고, 첫 단계에서는 더한 방문 기록과 함께 페이지를 닫는다', async () => {
    await show('phone')
    await press(DETAIL)
    await press('수정')
    await press('보스 추가')
    expect(title()).toBe('보스 추가')

    await press('뒤로')
    expect(title()).toBe('스케줄 수정')
    await press('뒤로')
    expect(title()).toBe('스케줄')
    await pressAndRelease('뒤로')
    expect(title()).toBe('파티 스케줄')
    expect(window.history.state).toEqual({ at: 'appointments' })
  })

  it('뒤로 가기는 뒤 단계에서도 페이지를 닫는다', async () => {
    await show('phone')
    await press(DETAIL)
    await press('수정')
    await press('보스 추가')

    await goBack()
    expect(title()).toBe('파티 스케줄')
  })

  // 단계가 바뀌면 문서의 내용이 통째로 바뀐다. 굴린 위치가 남으면 제목 줄이 화면 밖에 있다.
  it('페이지를 열 때와 단계를 바꿀 때 맨 위에서 보인다', async () => {
    await show('phone')
    await press(DETAIL)
    expect(window.scrollTo).toHaveBeenLastCalledWith(0, 0)
    jest.mocked(window.scrollTo).mockClear()
    await press('수정')
    expect(window.scrollTo).toHaveBeenLastCalledWith(0, 0)
  })

  it('닫으면 열기 전에 보던 위치로 돌아간다', async () => {
    await show('phone')
    Object.defineProperty(window, 'scrollY', { value: 640, configurable: true })
    await press(DETAIL)
    Object.defineProperty(window, 'scrollY', { value: 0, configurable: true })

    await goBack()
    await act(async () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())))
    expect(window.scrollTo).toHaveBeenLastCalledWith(0, 640)
  })

  it('연 뒤 중간 폭이 되면 같은 단계의 창으로 바뀌고 적던 것이 남으며, 뒤로 가기가 그 창을 닫는다', async () => {
    await show('phone')
    await press(DETAIL)
    await press('수정')
    const memo = () => container.querySelector('textarea')!
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(memo(), '2번 방')
      memo().dispatchEvent(new Event('input', { bubbles: true }))
    })

    await show('mid')
    expect(dialog()?.textContent).toContain('스케줄 수정')
    expect(memo().value).toBe('2번 방')

    await goBack()
    expect(dialog()).toBeNull()
  })
})

describe('파티 시간 정하기 페이지', () => {
  it('파티를 누르면 시간 정하기 페이지가 겹쳐 열리고, 뒤로 가기는 한 번에 한 페이지씩 닫는다', async () => {
    await show('phone')
    await press(PARTY_TIME)
    expect(dialog()).toBeNull()
    expect(title()).toBe('파티 시간 정하기')

    await pressParty()
    expect(title()).toBe('시간 정하기')
    expect(pageEntries()).toBe(2)

    await goBack()
    expect(title()).toBe('파티 시간 정하기')
    await goBack()
    expect(title()).toBe('파티 스케줄')
  })

  it('시간 정하기의 뒤로 단추는 파티 시간 정하기로, 거기의 뒤로 단추는 파티 스케줄로 돌아간다', async () => {
    await show('phone')
    await press(PARTY_TIME)
    await pressParty()

    await pressAndRelease('뒤로')
    expect(title()).toBe('파티 시간 정하기')
    await pressAndRelease('뒤로')
    expect(title()).toBe('파티 스케줄')
    expect(window.history.state).toEqual({ at: 'appointments' })
  })

  it('마지막 파티를 지우면 파티 시간 정하기에 남아 빈 상태를 보이고, 뒤로 단추로 닫으면 더한 방문 기록이 남지 않는다', async () => {
    await show('phone')
    await press(PARTY_TIME)
    await pressParty()
    await press('파티 수정')
    await press('삭제')
    await press('이번 주부터 삭제')
    await act(async () => new Promise<void>((resolve) => setTimeout(resolve, 50)))

    expect(title()).toBe('파티 시간 정하기')
    expect(container.textContent).toContain('매주 시간을 정하는 파티가 없어요')
    expect(pageEntries()).toBe(1)

    await pressAndRelease('뒤로')
    expect(title()).toBe('파티 스케줄')
    expect(window.history.state).toEqual({ at: 'appointments' })
  })

  it('등록한 파티가 없어도 버튼이 서고, 누르면 빈 상태의 창이 열린다', async () => {
    mockPartyStore.setState({ parties: [] })
    await show('mid')
    await press('파티 시간 정하기')

    expect(dialog()?.textContent).toContain('매주 시간을 정하는 파티가 없어요')
  })
})
