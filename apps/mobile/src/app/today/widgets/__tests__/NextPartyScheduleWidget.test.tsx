// 위젯 10 다음 파티 스케줄. 회차마다 D-day 줄 · 시각 줄 · 캐릭터 칸 · 메모를 그리고, 오늘 남은 회차는 모두 그린다.
import { act, fireEvent, within } from '@testing-library/react-native'

import { renderAtom } from '../../../../components/__tests__/render-atom'
import { useOpenTab } from '../../../../hooks/useOpenTab'
import { useScreenNavigation } from '../../../../hooks/useScreenNavigation'
import { usePartyAppointmentOpenStore } from '@maple-routine/core/features/party-appointments/open-request'
import { getCurrentKstDateKey } from '@maple-routine/core/lib/scheduler/reset-clock'
import type { NextPartyView, UndecidedPartyView } from '@maple-routine/core/features/today/view-model'
import { NextPartyScheduleWidget } from '../NextPartyScheduleWidget'
import { 뷰모델 } from './widget-fixture'

jest.mock('../../../../hooks/useOpenTab', () => ({ useOpenTab: jest.fn() }))
jest.mock('../../../../hooks/useScreenNavigation', () => ({ useScreenNavigation: jest.fn() }))

const MINUTE_MS = 60_000
const openTab = jest.fn()
const navigate = jest.fn()
const WEEK = '2026-10-22'
const 시간미정: UndecidedPartyView[] = [
  {
    party: {
      id: 'limbo',
      bosses: [
        { bossKey: 'limbo', difficulty: 'hard', ocid: 'a' },
        { bossKey: 'lucid', difficulty: 'hard', ocid: 'a' },
      ],
      leadMinutes: null,
    },
    characterNames: '낟낟',
    weekStart: WEEK,
  },
  { party: { id: 'lucid', bosses: [{ bossKey: 'lucid', difficulty: 'hard', ocid: 'b' }], leadMinutes: null }, characterNames: '낟넘', weekStart: WEEK },
]

function 회차(startsInMs: number, overrides: Partial<NextPartyView> = {}): NextPartyView {
  const startsAtMs = Date.now() + startsInMs
  return {
    appointmentId: 'p1',
    dateKey: getCurrentKstDateKey(new Date(startsAtMs)),
    timeKst: '21:00',
    endClock: '22:00',
    startsAtMs,
    endsAtMs: startsAtMs + 60 * MINUTE_MS,
    groups: [
      {
        ocid: 'a',
        name: '낟낟',
        imageUrl: null,
        worldKey: 'scania',
        bosses: [
          { bossKey: 'limbo', difficulty: 'hard', ocid: 'a' },
          { bossKey: 'bardrix', difficulty: 'hard', ocid: 'a' },
        ],
      },
      { ocid: 'b', name: '낟넘', imageUrl: null, worldKey: 'scania', bosses: [{ bossKey: 'jupiter', difficulty: 'normal', ocid: 'b' }] },
    ],
    leadMinutes: 30,
    repeats: true,
    ...overrides,
  }
}

async function 위젯(nextParty: NextPartyView[], undecidedParties: UndecidedPartyView[] = []) {
  return renderAtom(<NextPartyScheduleWidget data={뷰모델({ nextParty, undecidedParties })} />)
}

// 시계를 낮(KST 12:00)에 고정한다. 실제 시각을 쓰면 밤에는 몇 시간 뒤 회차가 내일로 넘어가 오늘을 묻는 케이스가 깨진다.
beforeEach(() => {
  jest.useFakeTimers({ now: new Date('2026-10-23T03:00:00.000Z') })
  usePartyAppointmentOpenStore.setState({ request: null, create: null })
  openTab.mockClear()
  navigate.mockClear()
  jest.mocked(useOpenTab).mockReturnValue(openTab)
  jest.mocked(useScreenNavigation).mockReturnValue({ navigate } as unknown as ReturnType<typeof useScreenNavigation>)
})

afterEach(() => {
  jest.useRealTimers()
})

describe('NextPartyScheduleWidget', () => {
  it('제목 · D-day 줄 · 시각 줄 · 캐릭터 칸 · 메모를 그린다', async () => {
    const view = await 위젯([회차(3 * 60 * MINUTE_MS + 25 * MINUTE_MS + 30_000, { memo: '세렌 연습' })])

    expect(view.getByText('다음 파티 스케줄')).toBeTruthy()
    expect(view.getByText('D-0')).toBeTruthy()
    expect(view.getByText('3시간 25분 뒤')).toBeTruthy()
    const timeRow = within(view.getByTestId('next-party-time-row'))
    expect(timeRow.getByText('21:00')).toBeTruthy()
    expect(timeRow.getByText('30분 전')).toBeTruthy()
    expect(timeRow.getByText('매주')).toBeTruthy()
    expect(view.getAllByTestId('occurrence-character-cell')).toHaveLength(2)
    expect(view.getByText('세렌 연습')).toBeTruthy()
  })

  // 남은 시간은 D-day 줄에 있어서 시각 줄에 다시 붙이지 않는다.
  it('남은 시간을 한 번만 적는다', async () => {
    const view = await 위젯([회차(90 * MINUTE_MS + 30_000)])

    expect(view.getAllByText(/뒤$/)).toHaveLength(1)
  })

  it('오늘이 아니면 날 수와 요일 · 날짜를 적는다', async () => {
    // 2026-10-23 은 금요일이다. 사흘 뒤는 월요일이다.
    const view = await 위젯([회차(3 * 24 * 60 * MINUTE_MS, { dateKey: '2026-10-26' })])

    expect(view.getByText('D-3')).toBeTruthy()
    expect(view.getByText('월 10/26')).toBeTruthy()
  })

  // 오늘 파티가 여럿이면 한 번에 보여야 한다(사용자 지정).
  it('진행 중인 회차와 오늘 시작할 회차를 모두 시작 순으로 그린다', async () => {
    const view = await 위젯([
      회차(-10 * MINUTE_MS, { appointmentId: 'running', timeKst: '11:50' }),
      회차(2 * 60 * MINUTE_MS, { appointmentId: 'today', timeKst: '14:00' }),
      회차(24 * 60 * MINUTE_MS, { appointmentId: 'tomorrow', timeKst: '12:00' }),
    ])

    expect(view.getAllByTestId('next-party-occurrence')).toHaveLength(2)
    expect(view.getByText('11:50')).toBeTruthy()
    expect(view.getByText('진행 중')).toBeTruthy()
    expect(view.getByText('14:00')).toBeTruthy()
    expect(view.queryByText('12:00')).toBeNull()
  })

  it('오늘 끝난 회차는 건너뛰고, 오늘 남은 회차가 없으면 다음 회차 하나를 그린다', async () => {
    const view = await 위젯([
      회차(-2 * 60 * MINUTE_MS, { appointmentId: 'gone', timeKst: '10:00' }),
      회차(24 * 60 * MINUTE_MS, { appointmentId: 'next', timeKst: '12:00' }),
      회차(48 * 60 * MINUTE_MS, { appointmentId: 'later', timeKst: '13:00' }),
    ])

    expect(view.queryByText('10:00')).toBeNull()
    expect(view.getAllByTestId('next-party-occurrence')).toHaveLength(1)
    expect(view.getByText('D-1')).toBeTruthy()
  })

  it('띄워 둔 사이 진행 중인 회차가 끝나면 그 회차를 뺀다', async () => {
    const view = await 위젯([
      회차(-59 * MINUTE_MS, { timeKst: '11:01' }),
      회차(30 * MINUTE_MS + 30_000, { appointmentId: 'next', timeKst: '12:30' }),
    ])

    await act(async () => {
      jest.advanceTimersByTime(2 * MINUTE_MS)
    })

    expect(view.queryByText('11:01')).toBeNull()
    expect(view.getByText('12:30')).toBeTruthy()
    expect(view.getByText('28분 뒤')).toBeTruthy()
  })

  // 회차가 여럿이어도 누른 회차를 열어야 한다.
  it('회차를 누르면 그 회차를 열 약속으로 남긴다', async () => {
    const first = 회차(60 * MINUTE_MS, { appointmentId: 'first', timeKst: '13:00' })
    const second = 회차(2 * 60 * MINUTE_MS, { appointmentId: 'second', timeKst: '14:00' })
    const view = await 위젯([first, second])

    await act(async () => {
      fireEvent.press(view.getByLabelText('14:00 파티 스케줄 상세'))
    })

    expect(usePartyAppointmentOpenStore.getState().request).toEqual({ appointmentId: 'second', dateKey: second.dateKey })
  })

  it('제목 줄의 `파티 스케줄` 은 상세 없이 탭만 연다', async () => {
    const view = await 위젯([회차(60 * MINUTE_MS)])

    await act(async () => {
      fireEvent.press(view.getByLabelText('파티 스케줄 열기'))
    })

    expect(openTab).toHaveBeenCalledWith('Appointments')
    expect(usePartyAppointmentOpenStore.getState().request).toBeNull()
  })
})

// 회차가 없으면 격자가 맨 아래 줄로 내리고, 위젯은 새 스케줄을 등록하는 칸 둘을 그린다.
describe('회차가 없을 때', () => {
  it('`매주 반복` · `한 번만` 칸 둘을 그린다', async () => {
    const view = await 위젯([])

    expect(view.getByText('예정된 파티가 없습니다')).toBeTruthy()
    expect(view.getByLabelText('매주 반복 파티 스케줄 등록')).toBeTruthy()
    expect(view.getByLabelText('한 번만 파티 스케줄 등록')).toBeTruthy()
  })

  it.each([
    ['매주 반복', 'weekly'],
    ['한 번만', 'once'],
  ] as const)('%s 칸을 누르면 그 종류의 새 스케줄을 열 요청을 남긴다', async (label, kind) => {
    const view = await 위젯([])

    await act(async () => {
      fireEvent.press(view.getByLabelText(`${label} 파티 스케줄 등록`))
    })

    expect(usePartyAppointmentOpenStore.getState().create).toBe(kind)
  })

  // 띄워 둔 사이 마지막 회차가 끝나도 빈 타일로 남지 않는다.
  it('끝난 회차뿐이면 등록 칸을 그린다', async () => {
    const view = await 위젯([회차(-2 * 60 * MINUTE_MS)])

    expect(view.getByText('예정된 파티가 없습니다')).toBeTruthy()
  })
})

// 파티는 요일과 시각이 없어 회차로 서지 않으므로, 이번 주 정할 파티는 이 줄로만 보인다.
describe('이번 주 시간 미정인 파티', () => {
  it('회차 아래에 `시간 미정` 과 파티 줄을 그리고, 줄마다 첫 보스의 난이도 · 이름과 `외 n마리`, 캐릭터 이름, `시간 정하기` 를 적는다', async () => {
    const view = await 위젯([회차(60 * MINUTE_MS)], 시간미정)
    const rows = view.getAllByTestId('party-time-row')

    expect(view.getByText('시간 미정')).toBeTruthy()
    expect(rows).toHaveLength(2)
    expect(within(rows[0]!).getByText('하드 림보 외 1마리')).toBeTruthy()
    expect(within(rows[0]!).getByText('낟낟')).toBeTruthy()
    expect(within(rows[0]!).getByText('시간 정하기')).toBeTruthy()
    expect(within(rows[1]!).getByText('하드 루시드')).toBeTruthy()
    expect(within(rows[1]!).getByText('낟넘')).toBeTruthy()
  })

  it('회차가 없으면 등록 칸 둘 아래에 파티 줄을 그린다', async () => {
    const view = await 위젯([], 시간미정)

    expect(view.getByText('예정된 파티가 없습니다')).toBeTruthy()
    expect(view.getByLabelText('매주 반복 파티 스케줄 등록')).toBeTruthy()
    expect(view.getAllByTestId('party-time-row')).toHaveLength(2)
  })

  // 시트를 닫으면 그 화면에 남아 남은 파티를 이어서 정한다.
  it('줄을 누르면 파티 시간 정하기를 그 주와 그 파티로 연다', async () => {
    const view = await 위젯([회차(60 * MINUTE_MS)], 시간미정)

    await act(async () => {
      fireEvent.press(view.getAllByTestId('party-time-row')[1]!)
    })

    expect(navigate).toHaveBeenCalledWith('PartyTime', { weekStart: WEEK, partyId: 'lucid' })
  })

  it('시간 미정인 파티가 없으면 제목도 줄도 없다', async () => {
    const view = await 위젯([회차(60 * MINUTE_MS)])

    expect(view.queryByText('시간 미정')).toBeNull()
    expect(view.queryByTestId('party-time-row')).toBeNull()
  })
})
