// 파티 시간 정하기 화면과 그 화면을 여는 버튼.
import { act, fireEvent, within } from '@testing-library/react-native'
import { Dimensions } from 'react-native'

import type { Party } from '@maple-routine/core/types/party'
import type { PartyAppointment } from '@maple-routine/core/types/party-appointment'

import { renderOverlay } from '../../../components/__tests__/render-atom'
import { useScreenNavigation } from '../../../hooks/useScreenNavigation'
import { FAB_DIAMETER_PX } from '../../../lib/fab-metrics'
import { flattenStyle } from '../../../components/__tests__/render-atom'
import { PartyTimeFab } from '../PartyTimeFab'
import { PartyTimeScreen } from '../PartyTimeScreen'

let mockParties: Party[] = []
let mockLoaded = true
let mockAppointments: PartyAppointment[] = []
jest.mock('@maple-routine/core/features/party-appointments/query', () => ({
  useParties: () => ({ parties: mockParties, storedParties: mockParties, loaded: mockLoaded }),
  usePartyAppointments: () => ({ appointments: mockAppointments, stored: mockAppointments, hidden: () => false, loaded: true }),
}))
jest.mock('@maple-routine/core/features/boss-scheduler/use-boss-schedule', () => ({
  useBossSchedule: () => ({
    characters: [
      { ocid: 'ocid-1', characterName: '낟낟', imageUrl: null },
      { ocid: 'ocid-2', characterName: '가가', imageUrl: null },
    ],
  }),
}))
// 시트 안은 `AppointmentSheet.test.tsx` 가 본다. 여기서는 누른 파티를 들고 열리는가만 본다.
const mockSheet = jest.fn<null, [unknown]>(() => null)
jest.mock('../AppointmentSheet', () => ({ AppointmentSheet: (props: unknown) => mockSheet(props) }))
jest.mock('../../../hooks/useScreenNavigation', () => ({ useScreenNavigation: jest.fn() }))
let mockParams: { weekStart: string; partyId?: string } | undefined
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useRoute: () => ({ name: 'PartyTime', params: mockParams }),
}))

const navigate = jest.fn()
const goBack = jest.fn()
/** 2026-10-02(금) 13:20 KST. 그 리셋 주는 10-01 부터다 */
const NOW = new Date('2026-10-02T04:20:00Z')
const WEEK = '2026-10-01'
const EMPTY_TITLE = '매주 시간을 정하는 파티가 없어요'
const LIMBO = { bossKey: 'limbo', difficulty: 'hard', ocid: 'ocid-1' }
const LUCID = { bossKey: 'lucid', difficulty: 'hard', ocid: 'ocid-2' }
const A: Party = { id: 'a', bosses: [LIMBO], leadMinutes: null }
const B: Party = { id: 'b', bosses: [LUCID], leadMinutes: null }
const A_TIME: PartyAppointment = {
  id: 'a-time',
  bosses: [LIMBO],
  timeKst: '18:00',
  durationMinutes: 30,
  leadMinutes: null,
  schedule: { type: 'once', dateKey: '2026-10-04' },
  exceptions: {},
  partyId: 'a',
}

beforeEach(() => {
  jest.useFakeTimers({ now: NOW })
  jest.clearAllMocks()
  mockParams = { weekStart: WEEK }
  mockParties = [A, B]
  mockLoaded = true
  mockAppointments = [A_TIME]
  jest.mocked(useScreenNavigation).mockReturnValue({ navigate, goBack } as unknown as ReturnType<typeof useScreenNavigation>)
})
afterEach(() => {
  jest.useRealTimers()
})

describe('파티 시간 정하기 버튼', () => {
  const 숨김포함 = { includeHiddenElements: true }

  // 파티를 등록하기 전에도 매주 시간을 따로 정할 수 있다는 것을 알게 한다.
  it('등록한 파티가 없어도 배지 없이 선다', async () => {
    mockParties = []
    const view = await renderOverlay(<PartyTimeFab weekStart={WEEK} />)

    expect(view.getByLabelText('파티 시간 정하기')).toBeTruthy()
    expect(view.queryByTestId('party-time-fab-badge', 숨김포함)).toBeNull()
  })

  it('보고 있는 주의 시간 미정 수를 배지로 달고, 0 이면 배지를 숨긴다', async () => {
    const view = await renderOverlay(<PartyTimeFab weekStart={WEEK} />)
    expect(within(view.getByTestId('party-time-fab-badge', 숨김포함)).getByText('1', 숨김포함)).toBeTruthy()
    expect(view.getByLabelText('파티 시간 정하기, 시간 미정 1개')).toBeTruthy()
    await view.unmount()

    mockParties = [A]
    const none = await renderOverlay(<PartyTimeFab weekStart={WEEK} />)
    expect(none.queryByTestId('party-time-fab-badge', 숨김포함)).toBeNull()
  })

  it('누르면 그 주를 들고 화면을 연다', async () => {
    const view = await renderOverlay(<PartyTimeFab weekStart="2026-10-08" />)
    await act(async () => {
      fireEvent.press(view.getByLabelText(/파티 시간 정하기/))
    })

    expect(navigate).toHaveBeenCalledWith('PartyTime', { weekStart: '2026-10-08' })
  })

  it('＋ 의 자리 위에 서서 둘이 겹치지 않는다', async () => {
    const view = await renderOverlay(<PartyTimeFab weekStart={WEEK} />)

    expect(flattenStyle(view.getByTestId('party-time-fab').props.style).bottom).toBeGreaterThan(FAB_DIAMETER_PX)
  })
})

describe('파티 시간 정하기 화면', () => {
  it('시간 미정이 위에, 정한 파티가 아래에 시각과 함께 선다', async () => {
    const view = await renderOverlay(<PartyTimeScreen />)
    const rows = view.getAllByTestId('party-time-row')

    expect(within(rows[0]!).getByText('가가')).toBeTruthy()
    expect(within(rows[0]!).getByText('시간 정하기')).toBeTruthy()
    expect(within(rows[1]!).getByText('낟낟')).toBeTruthy()
    expect(within(rows[1]!).getByText('일 18:00')).toBeTruthy()
  })

  it('이번 주보다 앞으로는 가지 못하고, 다음 주는 시간 미정이다', async () => {
    const view = await renderOverlay(<PartyTimeScreen />)
    expect(view.getByLabelText('이전 주').props.accessibilityState?.disabled).toBe(true)

    await act(async () => {
      fireEvent.press(view.getByLabelText('다음 주'))
    })

    expect(view.getAllByText('시간 정하기')).toHaveLength(2)
    expect(view.getByLabelText('이전 주').props.accessibilityState?.disabled).not.toBe(true)
  })

  it('지난 주를 들고 열려도 이번 주다', async () => {
    mockParams = { weekStart: '2026-09-24' }
    const view = await renderOverlay(<PartyTimeScreen />)

    expect(view.getByText('일 18:00')).toBeTruthy()
  })

  it('줄을 누르면 그 파티와 보고 있는 주로 시트를 연다', async () => {
    const view = await renderOverlay(<PartyTimeScreen />)
    await act(async () => {
      fireEvent.press(view.getAllByTestId('party-time-row')[1]!)
    })

    expect(mockSheet).toHaveBeenLastCalledWith(
      expect.objectContaining({
        party: expect.objectContaining({ party: A, weekStart: WEEK, occurrence: expect.objectContaining({ timeKst: '18:00' }) }),
      }),
    )
  })

  // today 위젯의 파티 줄이 넘긴다. 시트를 닫으면 이 화면에 남아 다른 파티를 이어서 정한다.
  it('파티를 들고 열리면 그 파티의 시트를 바로 띄우고, 닫으면 화면에 남는다', async () => {
    mockParams = { weekStart: WEEK, partyId: 'b' }
    const view = await renderOverlay(<PartyTimeScreen />)

    expect(mockSheet).toHaveBeenLastCalledWith(
      expect.objectContaining({ party: expect.objectContaining({ party: B, weekStart: WEEK, occurrence: null }) }),
    )
    const { onClose } = mockSheet.mock.lastCall![0] as { onClose: () => void }
    mockSheet.mockClear()
    await act(async () => {
      onClose()
    })

    expect(mockSheet).not.toHaveBeenCalled()
    expect(view.getAllByTestId('party-time-row')).toHaveLength(2)
    expect(goBack).not.toHaveBeenCalled()
  })

  it('마지막 파티가 사라져도 화면에 남아 빈 상태를 보인다', async () => {
    const view = await renderOverlay(<PartyTimeScreen />)
    expect(view.queryByText(EMPTY_TITLE)).toBeNull()

    mockParties = []
    await act(async () => {
      fireEvent.press(view.getByLabelText('다음 주'))
    })

    expect(view.getByText(EMPTY_TITLE)).toBeTruthy()
    expect(view.getByText('매주 반복에서 ‘매주 시간 정하기’를 켜 보세요')).toBeTruthy()
    expect(goBack).not.toHaveBeenCalled()
  })

  // 파티가 있는 사람에게 없다는 문구가 스치지 않게 한다.
  it('파티를 다 읽기 전에는 빈 상태를 그리지 않는다', async () => {
    mockParties = []
    mockLoaded = false
    const view = await renderOverlay(<PartyTimeScreen />)

    expect(view.getByText('파티 시간 정하기')).toBeTruthy()
    expect(view.queryByText(EMPTY_TITLE)).toBeNull()
  })
})

describe('파티 시간 정하기 화면: 태블릿', () => {
  afterEach(() => {
    jest.restoreAllMocks()
  })

  it('파티 줄은 두 열이고 읽는 차례는 폰과 같다', async () => {
    jest.spyOn(Dimensions, 'get').mockReturnValue({ width: 820, height: 1180, scale: 2, fontScale: 1 })
    const view = await renderOverlay(<PartyTimeScreen />)

    const rows = within(view.getByTestId('party-time-columns-row')).getAllByTestId('party-time-row')
    expect(rows).toHaveLength(2)
    expect(within(rows[0]!).getByText('시간 정하기')).toBeTruthy()
  })
})
