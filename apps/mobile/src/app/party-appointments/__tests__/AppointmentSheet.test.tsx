// 약속 시트. 한 번 · 반복은 ＋ 의 항목에서 정해지고, 시트에는 그것을 바꾸는 칸이 없다.
import type { ReactNode } from 'react'
import { act, fireEvent, within } from '@testing-library/react-native'

// 시트 라이브러리를 맨 뷰로 바꾼다. 여기서 보는 것은 시트 안에 무엇이 서는가다.
jest.mock('@gorhom/bottom-sheet', () => {
  const ReactNative = jest.requireActual<typeof import('react-native')>('react-native')
  const React = jest.requireActual<typeof import('react')>('react')

  return {
    BottomSheetBackdrop: (props: Record<string, unknown>) => React.createElement(ReactNative.View, props),
    BottomSheetModal: React.forwardRef((props: Record<string, unknown>, ref: unknown) => {
      React.useImperativeHandle(ref as never, () => ({ present: jest.fn(), dismiss: jest.fn() }))
      return React.createElement(ReactNative.View, props)
    }),
    BottomSheetScrollView: (props: Record<string, unknown>) => React.createElement(ReactNative.View, props),
    useBottomSheetTimingConfigs: (config: unknown) => config,
    useBottomSheetInternal: () =>
      jest.requireActual<typeof import('../../../components/__tests__/bottom-sheet-internal-fake')>(
        '../../../components/__tests__/bottom-sheet-internal-fake',
      ).fakeBottomSheetInternal(),
    BottomSheetModalProvider: (props: { children: ReactNode }) => props.children,
  }
})

// 보스 추가 단계의 캐릭터는 쿼리 캐시에서 온다. 이 하네스에는 쿼리 클라이언트가 없고, 여기서 보는 것은
// 시트의 칸이라 추적 캐릭터가 없는 상태로 둔다.
jest.mock('@maple-routine/core/features/boss-scheduler/use-boss-schedule', () => ({
  useBossSchedule: () => ({
    status: 'idle',
    characters: [],
    error: null,
    trackedOcids: null,
    manualCompletedByOcid: {},
    refresh: jest.fn(),
  }),
}))

// 약속 목록은 쿼리 캐시에서 온다. 이 하네스에는 쿼리 클라이언트가 없어 훅과 저장을 세운다. 저장이 넘긴 값이 곧 다음
// 렌더의 목록이다.
let mockAppointments: PartyAppointment[] = []
let mockParties: Party[] = []
// 서버 답. 약속을 주면 테스트가 풀 때까지 저장이 기다린다.
let mockAnswer: () => Promise<'saved' | 'failed' | 'rejected'> = async () => 'saved'
// 화면의 목록은 숨은 캐릭터(`#`)의 보스를 뺀 것이고 저장은 기기에 저장된 그대로의 목록으로 한다.
jest.mock('@maple-routine/core/features/party-appointments/query', () => ({
  usePartyAppointments: () => {
    const { hiddenOcidOf, visibleAppointments } = jest.requireActual('@maple-routine/core/features/party-appointments/hidden-bosses')
    const hidden = hiddenOcidOf({ mapleIds: new Set(), ocids: new Map() })
    return { appointments: visibleAppointments(mockAppointments, hidden), stored: mockAppointments, hidden, loaded: true }
  },
  useParties: () => ({ parties: mockParties, storedParties: mockParties }),
  savePartySchedule: jest.fn((next: { parties: Party[]; appointments: PartyAppointment[] }) => mockWrite(next)),
  removePartySchedule: jest.fn((next: { parties: Party[]; appointments: PartyAppointment[] }) => mockWrite(next)),
}))

/** 서버가 받은 뒤에만 목록을 바꾸는 가짜 저장 */
async function mockWrite(next: { parties: Party[]; appointments: PartyAppointment[] }): Promise<'saved' | 'failed' | 'rejected'> {
  const outcome = await mockAnswer()
  if (outcome === 'saved') {
    mockParties = next.parties
    mockAppointments = next.appointments
  }
  return outcome
}

import { renderOverlay } from '../../../components/__tests__/render-atom'
import { usePartyAlarmSettingsStore } from '@maple-routine/core/features/party-appointments/alarm-settings'
import { __resetNativePortsForTest, setNotificationsPort } from '@maple-routine/core/native/ports'
import { installNoopNativePorts } from '@maple-routine/core/native/__tests__/fake-native-ports'
import { installFakePreferences } from '@maple-routine/core/storage/__tests__/fake-preferences'
import { setNotificationPermissionAsked } from '@maple-routine/core/storage/notice-settings'
import { occurrencesInWeek } from '@maple-routine/core/features/party-appointments/occurrences'
import type { Party } from '@maple-routine/core/types/party'
import type { PartyAppointment } from '@maple-routine/core/types/party-appointment'
import { AppointmentSheet } from '../AppointmentSheet'

const NAMES = new Map([['ocid-1', '낟낟']])

// 시트는 단계가 바뀌면 `StepVeil` 의 흐림을 300ms 동안 걷는다. 진짜 시계면 그 끝이 케이스가 끝나고
// 언마운트하기 전에 `act` 밖에서 와서 시트를 다시 그린다.
beforeEach(() => {
  jest.useFakeTimers()
  mockParties = []
  mockAppointments = []
  mockAnswer = async () => 'saved'
})

afterEach(() => {
  jest.useRealTimers()
})

function 그리기(props: Partial<React.ComponentProps<typeof AppointmentSheet>> = {}) {
  return renderOverlay(<AppointmentSheet names={NAMES} faces={new Map()} onClose={jest.fn()} {...props} />)
}

describe('추가 시트', () => {
  it('한 번 약속은 날짜를 고른다', async () => {
    const view = await 그리기({ repeats: false })

    expect(view.getByLabelText('날짜 고르기')).toBeTruthy()
  })

  it('반복 약속은 날짜 대신 요일을 고른다', async () => {
    const view = await 그리기({ repeats: true })

    expect(view.queryByLabelText('날짜 고르기')).toBeNull()
    expect(view.getByText(/^매주 .요일$/)).toBeTruthy()
  })
})

describe('수정 시트', () => {
  const weekly: PartyAppointment = {
    id: '3f2b6c1e-8d4a-4c2f-9b1e-5a7d0c9e2f41',
    bosses: [{ bossKey: 'limbo', difficulty: 'hard', ocid: 'ocid-1' }],
    timeKst: '21:00',
    durationMinutes: 30,
    leadMinutes: null,
    schedule: { type: 'weekly', weekday: 4, fromWeek: '2099-01-01', untilWeek: null },
    exceptions: {},
  }

  // 한 번 ↔ 반복은 수정에서 바꾸지 못한다. 바꾸려면 지우고 다시 추가한다.
  it('매주 반복 체크 상자가 없고, 제목은 스케줄 수정 그대로다', async () => {
    const [occurrence] = occurrencesInWeek([weekly], '2099-01-01')
    const view = await 그리기({ target: { occurrence: occurrence!, weekStart: '2099-01-01' } })

    await act(async () => {
      fireEvent.press(view.getByLabelText('수정'))
    })

    expect(view.getByText('스케줄 수정')).toBeTruthy()
    expect(view.queryByLabelText('매주 반복')).toBeNull()
    expect(view.getByLabelText('이 주만 적용하기')).toBeTruthy()
  })

  // 앞으로 모두는 그 주부터 모든 회차를 바꾸니 요일을, 이 주만은 그 회차 하나를 옮기니 날짜를 고른다.
  it('앞으로 모두는 요일, 이 주만 적용하기를 켜면 날짜다', async () => {
    const [occurrence] = occurrencesInWeek([weekly], '2099-01-01')
    const view = await 그리기({ target: { occurrence: occurrence!, weekStart: '2099-01-01' } })
    await act(async () => {
      fireEvent.press(view.getByLabelText('수정'))
    })

    expect(view.getByText('매주 목요일')).toBeTruthy()
    expect(view.queryByLabelText('날짜 고르기')).toBeNull()

    await act(async () => {
      fireEvent.press(view.getByLabelText('이 주만 적용하기'))
    })

    expect(view.getByLabelText('날짜 고르기')).toBeTruthy()
  })

  // 일요일 반복을 이 주만 월요일로 옮긴 회차를 다시 고치면 이 주만 적용하기가 켜진 채 고친 날짜로 열린다(사용자 결정).
  // 끄면 앞으로 모두가 되고 요일 타일은 옮긴 날이 아니라 반복 요일(일요일)이다(사용자 보고).
  it('이 주만 고친 회차를 다시 고치면 이 주만 적용하기가 켜진 채 고친 날짜로 열린다', async () => {
    const sunday: PartyAppointment = {
      ...weekly,
      schedule: { type: 'weekly', weekday: 0, fromWeek: '2099-01-01', untilWeek: null },
      exceptions: {
        '2099-01-01': {
          dateKey: '2099-01-05',
          timeKst: '21:00',
          durationMinutes: 30,
          bosses: weekly.bosses,
          leadMinutes: null,
        },
      },
    }
    const [occurrence] = occurrencesInWeek([sunday], '2099-01-01')
    expect(occurrence!.dateKey).toBe('2099-01-05')
    const view = await 그리기({ target: { occurrence: occurrence!, weekStart: '2099-01-01' } })
    await act(async () => {
      fireEvent.press(view.getByLabelText('수정'))
    })

    expect(view.getByLabelText('이 주만 적용하기').props.accessibilityState).toMatchObject({ checked: true })
    expect(within(view.getByLabelText('날짜 고르기')).getByText(/^1\/5/)).toBeTruthy()

    await act(async () => {
      fireEvent.press(view.getByLabelText('이 주만 적용하기'))
    })

    expect(view.getByText('매주 일요일')).toBeTruthy()
  })

  it('이 주만 고친 적이 없는 회차는 이 주만 적용하기가 꺼진 채 열린다', async () => {
    const [occurrence] = occurrencesInWeek([weekly], '2099-01-01')
    const view = await 그리기({ target: { occurrence: occurrence!, weekStart: '2099-01-01' } })
    await act(async () => {
      fireEvent.press(view.getByLabelText('수정'))
    })

    expect(view.getByLabelText('이 주만 적용하기').props.accessibilityState).toMatchObject({ checked: false })
  })
})

// 알림 체크 상자를 켤 때의 모달 둘. 기기 권한 → 파티 약속 알림 스위치 차례다.
describe('알림 체크 상자를 켤 때', () => {
  let granted = true

  beforeEach(async () => {
    installFakePreferences()
    granted = true
    setNotificationsPort({
      requestPermission: async () => granted,
      hasPermission: async () => granted,
      schedule: async () => {},
      cancel: async () => {},
      getPendingCount: async () => 0,
      addPressListener: () => () => {},
      getInitialPress: async () => null,
      getExactAlarmSetting: async () => 'enabled',
      openExactAlarmSettings: async () => {},
    })
    await setNotificationPermissionAsked()
    mockAppointments = []
    usePartyAlarmSettingsStore.setState({ enabled: true, loaded: true })
  })

  afterEach(() => {
    __resetNativePortsForTest()
    installNoopNativePorts()
  })

  async function 켜기(view: Awaited<ReturnType<typeof 그리기>>): Promise<void> {
    await act(async () => {
      fireEvent.press(view.getByLabelText('알림'))
    })
  }

  it('걸리는 것이 없으면 모달 없이 켜진다', async () => {
    const view = await 그리기({ repeats: false })
    await 켜기(view)

    expect(view.getByLabelText('알림').props.accessibilityState).toMatchObject({ checked: true })
    expect(view.queryByText('알림이 꺼져 있어요')).toBeNull()
  })

  it('기기 권한이 없으면 권한 모달이고, 닫기 X 로 닫아도 체크 상자는 켜져 있다', async () => {
    granted = false
    const view = await 그리기({ repeats: false })
    await 켜기(view)

    expect(view.getByText('알림이 꺼져 있어요')).toBeTruthy()
    expect(view.getByText('설정 열기')).toBeTruthy()
    expect(view.queryByText('나중에')).toBeNull()

    await act(async () => {
      fireEvent.press(view.getByTestId('appointment-alarm-permission-modal-close'))
    })

    expect(view.getByLabelText('알림').props.accessibilityState).toMatchObject({ checked: true })
  })

  it('권한은 있는데 파티 약속 알림 스위치가 꺼져 있으면 알림 켜기로 스위치를 켠다', async () => {
    usePartyAlarmSettingsStore.setState({ enabled: false, loaded: true })
    const view = await 그리기({ repeats: false })
    await 켜기(view)

    expect(view.getByText('스케줄 알림이 꺼져있어요')).toBeTruthy()

    await act(async () => {
      fireEvent.press(view.getByText('알림 켜기'))
    })

    expect(usePartyAlarmSettingsStore.getState().enabled).toBe(true)
    expect(view.getByLabelText('알림').props.accessibilityState).toMatchObject({ checked: true })
  })

  // 저장할 때 같은 차례를 저장할 값으로 한 번 더 본다.
  describe('저장할 때', () => {
    const weekly: PartyAppointment = {
      id: '3f2b6c1e-8d4a-4c2f-9b1e-5a7d0c9e2f41',
      bosses: [{ bossKey: 'limbo', difficulty: 'hard', ocid: 'ocid-1' }],
      timeKst: '21:00',
      durationMinutes: 30,
      leadMinutes: 10,
      schedule: { type: 'weekly', weekday: 4, fromWeek: '2099-01-01', untilWeek: null },
      exceptions: {},
    }

    async function 수정으로(appointment: PartyAppointment) {
      mockAppointments = [appointment]
      const [occurrence] = occurrencesInWeek([appointment], '2099-01-01')
      const onClose = jest.fn()
      const view = await 그리기({ target: { occurrence: occurrence!, weekStart: '2099-01-01' }, onClose })
      await act(async () => {
        fireEvent.press(view.getByLabelText('수정'))
      })
      return { view, onClose }
    }

    async function 저장(view: Awaited<ReturnType<typeof 그리기>>): Promise<void> {
      await act(async () => {
        fireEvent.press(view.getByLabelText('저장'))
      })
    }

    // 화면에 없는 보스를 저장이 빠뜨리면 서버와 키가 멀쩡한 다른 기기에서까지 그 보스가 지워진다.
    it('숨은 메이플 ID 의 캐릭터의 보스가 든 스케줄을 고쳐도 숨은 보스를 남긴다', async () => {
      const hiddenBoss = { bossKey: 'lucid', difficulty: 'hard', ocid: '#a1b2' }
      const mixed = { ...weekly, bosses: [...weekly.bosses, hiddenBoss] }
      mockAppointments = [mixed]
      const [occurrence] = occurrencesInWeek([{ ...mixed, bosses: weekly.bosses }], '2099-01-01')
      const view = await 그리기({ target: { occurrence: occurrence!, weekStart: '2099-01-01' } })
      await act(async () => {
        fireEvent.press(view.getByLabelText('수정'))
      })

      await 저장(view)

      expect(mockAppointments[0]!.bosses).toEqual(mixed.bosses)
    })

    // 설정 열기로 갔다가 켜지 않고 돌아와도 체크 상자는 켜져 있다(사용자 보고).
    it('권한이 여전히 없으면 권한 모달이고, 알림 없이 저장은 알림을 끄고 저장한다', async () => {
      granted = false
      const { view, onClose } = await 수정으로(weekly)

      await 저장(view)

      expect(view.getByText('알림이 꺼져 있어요')).toBeTruthy()
      expect(view.queryByText('나중에')).toBeNull()
      await act(async () => {
        fireEvent.press(view.getByText('알림 없이 저장'))
      })
      expect(onClose).toHaveBeenCalled()
      expect(mockAppointments[0]!.leadMinutes).toBeNull()
    })

    // 저장할 때의 X 는 아무것도 하지 않고 시트로 돌아간다. 알림을 끌지 정하는 것은 `알림 없이 저장` 이다.
    it('저장할 때 권한 모달을 닫기 X 로 닫으면 저장하지 않고 시트로 돌아간다', async () => {
      granted = false
      const { view, onClose } = await 수정으로(weekly)

      await 저장(view)
      await act(async () => {
        fireEvent.press(view.getByTestId('appointment-alarm-permission-modal-close'))
      })

      expect(view.queryByText('알림이 꺼져 있어요')).toBeNull()
      expect(onClose).not.toHaveBeenCalled()
      expect(mockAppointments[0]!.leadMinutes).toBe(10)
    })

    it('스위치가 꺼져 있으면 알림 켜기가 스위치를 켜고 알림을 단 채 저장한다', async () => {
      usePartyAlarmSettingsStore.setState({ enabled: false, loaded: true })
      const { view, onClose } = await 수정으로(weekly)

      await 저장(view)

      expect(view.getByText('스케줄 알림이 꺼져있어요')).toBeTruthy()
      expect(view.getByText('알림 없이 저장')).toBeTruthy()
      await act(async () => {
        fireEvent.press(view.getByText('알림 켜기'))
      })
      expect(usePartyAlarmSettingsStore.getState().enabled).toBe(true)
      expect(onClose).toHaveBeenCalled()
      expect(mockAppointments[0]!.leadMinutes).toBe(10)
    })

    it('걸리는 것이 없으면 그대로 저장한다', async () => {
      const { view, onClose } = await 수정으로(weekly)

      await 저장(view)

      expect(onClose).toHaveBeenCalled()
    })
  })
})

describe('메모', () => {
  const once: PartyAppointment = {
    id: '7a1d2e3f-4b5c-4d6e-8f70-1a2b3c4d5e6f',
    bosses: [{ bossKey: 'limbo', difficulty: 'hard', ocid: 'ocid-1' }],
    timeKst: '21:00',
    durationMinutes: 30,
    leadMinutes: null,
    schedule: { type: 'once', dateKey: '2099-01-02' },
    exceptions: {},
  }

  it('추가 시트는 메모 추가 칸으로 열리고, 입력 카드에 적은 메모를 본문 전체로 보여 준다', async () => {
    const view = await 그리기({ repeats: false })

    await act(async () => {
      fireEvent.press(view.getByLabelText('메모 추가'))
    })
    const card = view.getByTestId('input-card-value')
    expect(card.props.multiline).toBe(true)
    await act(async () => {
      fireEvent.changeText(card, '2번 방\n세렌 확인\n칼로스 신호')
    })
    await act(async () => {
      fireEvent.press(view.getByText('입력'))
    })

    expect(view.queryByLabelText('메모 추가')).toBeNull()
    const body = view.getByTestId('appointment-memo-body')
    expect(body.props.children).toBe('2번 방\n세렌 확인\n칼로스 신호')
    // 두 줄로 자르지 않는다. 시트에서는 본문을 다 읽는다.
    expect(body.props.numberOfLines).toBeUndefined()
  })

  it('상세 시트는 메모가 있으면 메모 타일을, 없으면 아무것도 두지 않는다', async () => {
    const [withMemo] = occurrencesInWeek([{ ...once, memo: '2번 방' }], '2099-01-01')
    const [withoutMemo] = occurrencesInWeek([once], '2099-01-01')

    const shown = await 그리기({ target: { occurrence: withMemo!, weekStart: '2099-01-01' } })
    expect(shown.getByTestId('appointment-memo-body').props.children).toBe('2번 방')
    await shown.unmount()

    const hidden = await 그리기({ target: { occurrence: withoutMemo!, weekStart: '2099-01-01' } })
    expect(hidden.queryByTestId('appointment-memo-body')).toBeNull()
    expect(hidden.queryByLabelText('메모 추가')).toBeNull()
  })
})

// 파티에는 요일과 시각이 없고, 정한 주마다 그 파티를 가리키는 한 번만 스케줄이 하나 있다.
describe('매주 시간 정하기', () => {
  const WEEK = '2099-01-01'
  const party: Party = {
    id: 'c2a9b1f0-3d4e-4f5a-8b6c-7d8e9f0a1b2c',
    bosses: [{ bossKey: 'limbo', difficulty: 'hard', ocid: 'ocid-1' }],
    leadMinutes: null,
    memo: '2번 방',
  }
  const decided: PartyAppointment = {
    id: '8e7d6c5b-4a39-4281-9706-f5e4d3c2b1a0',
    bosses: party.bosses,
    timeKst: '18:00',
    durationMinutes: 60,
    leadMinutes: null,
    schedule: { type: 'once', dateKey: '2099-01-04' },
    exceptions: {},
    memo: party.memo,
    partyId: party.id,
  }
  const weekly: PartyAppointment = {
    ...decided,
    id: '3f2b6c1e-8d4a-4c2f-9b1e-5a7d0c9e2f41',
    schedule: { type: 'weekly', weekday: 4, fromWeek: WEEK, untilWeek: null },
    partyId: undefined,
  }

  beforeEach(() => {
    installFakePreferences()
    mockParties = [party]
  })

  type View = Awaited<ReturnType<typeof 그리기>>
  async function 누르기(view: View, name: string): Promise<void> {
    await act(async () => {
      fireEvent.press(view.getByLabelText(name))
    })
  }
  function 막힘(view: View, name: string): boolean {
    return view.getByLabelText(name).props.accessibilityState?.disabled === true
  }

  it('매주 반복 추가에만 체크 상자가 있고, 켜면 요일 · 시작 · 종료를 남긴 채 막는다', async () => {
    const once = await 그리기({ repeats: false })
    expect(once.queryByLabelText('매주 시간 정하기')).toBeNull()
    await once.unmount()

    const view = await 그리기({ repeats: true })
    await 누르기(view, '매주 시간 정하기')

    expect(막힘(view, '시작 시각 고르기')).toBe(true)
    expect(막힘(view, '종료 시각 고르기')).toBe(true)
    expect(막힘(view, '목요일')).toBe(true)
  })

  it('시간 미정인 파티는 아무것도 고르지 않은 채 열리고, 시작을 고르기 전에는 종료를 누를 수 없다', async () => {
    const view = await 그리기({ party: { party, occurrence: null, weekStart: WEEK } })

    expect(view.getAllByText('미정')).toHaveLength(3)
    expect(막힘(view, '종료 시각 고르기')).toBe(true)
    expect(막힘(view, '저장')).toBe(true)
    expect(view.queryByLabelText('시간 미정으로')).toBeNull()

    await 누르기(view, '일요일')
    expect(view.getByText('1/4 (일)')).toBeTruthy()
    expect(막힘(view, '저장')).toBe(true)

    await 누르기(view, '시작 시각 고르기')
    await act(async () => {
      fireEvent.press(view.getByText('확인'))
    })
    expect(view.queryByText('미정')).toBeNull()
    expect(막힘(view, '종료 시각 고르기')).toBe(false)

    await 누르기(view, '저장')
    expect(mockAppointments).toHaveLength(1)
    expect(mockAppointments[0]).toMatchObject({
      partyId: party.id,
      memo: '2번 방',
      durationMinutes: 30,
      schedule: { type: 'once', dateKey: '2099-01-04' },
    })
  })

  // 한 번 정한 시간은 시간 미정으로 돌리지 않고 다시 정한다.
  it('시간을 정한 파티는 정한 값으로 열리고, 바닥은 저장과 파티 수정뿐이다', async () => {
    mockAppointments = [decided]
    const [occurrence] = occurrencesInWeek([decided], WEEK)
    const view = await 그리기({ party: { party, occurrence: occurrence!, weekStart: WEEK } })

    expect(view.getByText('1/4 (일)')).toBeTruthy()
    expect(view.getByText('18:00')).toBeTruthy()
    expect(view.getByLabelText('저장')).toBeTruthy()
    expect(view.getByLabelText('파티 수정')).toBeTruthy()
    expect(view.queryByLabelText('시간 미정으로')).toBeNull()
  })

  it('목록에서 열면 상세이고, 바닥은 시간 정하기를 여는 수정 하나다', async () => {
    mockAppointments = [decided]
    const [occurrence] = occurrencesInWeek([decided], WEEK)
    const view = await 그리기({ target: { occurrence: occurrence!, weekStart: WEEK } })

    expect(view.getByText('매주 시간 정하기')).toBeTruthy()
    expect(view.queryByLabelText('삭제')).toBeNull()
    expect(view.queryByLabelText('시간 미정으로')).toBeNull()

    await 누르기(view, '수정')
    expect(view.getByText('시간 정하기')).toBeTruthy()
    expect(view.getByLabelText('파티 수정')).toBeTruthy()
  })

  it('가리키는 파티가 없는 스케줄은 보통 한 번만 스케줄이다', async () => {
    mockParties = []
    mockAppointments = [decided]
    const [occurrence] = occurrencesInWeek([decided], WEEK)
    const view = await 그리기({ target: { occurrence: occurrence!, weekStart: WEEK } })

    expect(view.getByText('한 번만')).toBeTruthy()
    expect(view.getByLabelText('삭제')).toBeTruthy()
  })

  it('파티 수정은 체크가 켜진 채 열리고, 끄면 미정인 요일 · 시작을 골라야 저장된다', async () => {
    const view = await 그리기({ party: { party, occurrence: null, weekStart: WEEK } })
    await 누르기(view, '파티 수정')

    expect(view.getByText('스케줄 수정')).toBeTruthy()
    expect(view.getByLabelText('매주 시간 정하기').props.accessibilityState).toMatchObject({ checked: true })
    expect(막힘(view, '저장')).toBe(false)

    await 누르기(view, '매주 시간 정하기')
    expect(view.getAllByText('미정')).toHaveLength(3)
    expect(막힘(view, '저장')).toBe(true)
  })

  it('시간 정하기 맨 위의 켜진 체크를 끄면 체크가 꺼진 스케줄 수정이 열리고, 저장하면 매주 반복이 된다', async () => {
    const view = await 그리기({ party: { party, occurrence: null, weekStart: WEEK } })
    expect(view.getByLabelText('매주 시간 정하기').props.accessibilityState).toMatchObject({ checked: true })

    await 누르기(view, '매주 시간 정하기')
    expect(view.getByText('스케줄 수정')).toBeTruthy()
    expect(view.getByLabelText('매주 시간 정하기').props.accessibilityState).toMatchObject({ checked: false })
    expect(view.getAllByText('미정')).toHaveLength(3)

    await 누르기(view, '일요일')
    await 누르기(view, '시작 시각 고르기')
    await act(async () => {
      fireEvent.press(view.getByText('확인'))
    })
    await 누르기(view, '저장')
    expect(mockParties).toEqual([])
    expect(mockAppointments).toEqual([
      expect.objectContaining({ memo: '2번 방', schedule: expect.objectContaining({ type: 'weekly', weekday: 0 }) }),
    ])
  })

  it('맨 위 체크를 끈 스케줄 수정에서 뒤로 가면 켜진 체크의 시간 정하기로 돌아온다', async () => {
    const view = await 그리기({ party: { party, occurrence: null, weekStart: WEEK } })
    await 누르기(view, '매주 시간 정하기')
    await 누르기(view, '시간 정하기로 돌아가기')

    expect(view.getByText('시간 정하기')).toBeTruthy()
    expect(view.getByLabelText('매주 시간 정하기').props.accessibilityState).toMatchObject({ checked: true })
    expect(view.getByLabelText('파티 수정')).toBeTruthy()
  })

  it('파티 삭제는 확인을 받고 파티와 이번 주부터의 스케줄을 지운다', async () => {
    mockAppointments = [decided]
    const view = await 그리기({ party: { party, occurrence: null, weekStart: WEEK } })
    await 누르기(view, '파티 수정')
    await 누르기(view, '삭제')

    expect(view.getByText('이번 주부터 이 파티의 스케줄이 사라져요. 지난 주 스케줄은 그대로 남아요.')).toBeTruthy()
    await act(async () => {
      fireEvent.press(view.getByText('이번 주부터 삭제'))
    })
    expect(mockParties).toEqual([])
    expect(mockAppointments).toEqual([])
  })

  // 앞의 것은 한 회차만, 뒤의 것은 앞으로의 모든 주를 바꾼다.
  it('이 주만 적용하기와 매주 시간 정하기는 함께 켤 수 없다', async () => {
    mockParties = []
    mockAppointments = [weekly]
    const [occurrence] = occurrencesInWeek([weekly], WEEK)
    const view = await 그리기({ target: { occurrence: occurrence!, weekStart: WEEK } })
    await 누르기(view, '수정')

    await 누르기(view, '이 주만 적용하기')
    expect(막힘(view, '매주 시간 정하기')).toBe(true)

    await 누르기(view, '이 주만 적용하기')
    await 누르기(view, '매주 시간 정하기')
    expect(막힘(view, '이 주만 적용하기')).toBe(true)

    await 누르기(view, '저장')
    expect(mockParties).toHaveLength(1)
  })
})

describe('서버 답을 기다리는 저장과 삭제', () => {
  const WEEK = '2099-01-01'
  const weekly: PartyAppointment = {
    id: '3f2b6c1e-8d4a-4c2f-9b1e-5a7d0c9e2f41',
    bosses: [{ bossKey: 'limbo', difficulty: 'hard', ocid: 'ocid-1' }],
    timeKst: '21:00',
    durationMinutes: 30,
    leadMinutes: null,
    schedule: { type: 'weekly', weekday: 4, fromWeek: WEEK, untilWeek: null },
    exceptions: {},
  }
  const party: Party = { id: 'c2a9b1f0-3d4e-4f5a-8b6c-7d8e9f0a1b2c', bosses: weekly.bosses, leadMinutes: null }
  const { savePartySchedule, removePartySchedule } = jest.requireMock('@maple-routine/core/features/party-appointments/query') as Record<
    string,
    jest.Mock
  >
  type View = Awaited<ReturnType<typeof 그리기>>

  beforeEach(() => {
    installFakePreferences()
    jest.clearAllMocks()
  })

  /** 풀 때까지 답하지 않는 서버 */
  function hold(): (outcome: 'saved' | 'failed' | 'rejected') => Promise<void> {
    let release: (outcome: 'saved' | 'failed' | 'rejected') => void = () => undefined
    mockAnswer = () => new Promise((resolve) => (release = resolve))
    return (outcome) => act(async () => release(outcome))
  }
  async function 누르기(view: View, name: string): Promise<void> {
    await act(async () => {
      fireEvent.press(view.getByLabelText(name))
    })
  }
  const 상태 = (view: View, name: string) => view.getByLabelText(name).props.accessibilityState ?? {}

  async function 수정으로() {
    mockAppointments = [weekly]
    const [occurrence] = occurrencesInWeek([weekly], WEEK)
    const onClose = jest.fn()
    const view = await 그리기({ target: { occurrence: occurrence!, weekStart: WEEK }, onClose })
    return { view, onClose }
  }

  // 먼저 닫으면 실패했을 때 고친 값이 사라지고, 실패 문구가 무엇에 대한 것인지 알 수 없다.
  it('저장은 답이 올 때까지 스피너를 그리고, 서버가 받은 뒤에 시트를 닫는다', async () => {
    const answer = hold()
    const { view, onClose } = await 수정으로()
    await 누르기(view, '수정')

    await 누르기(view, '저장')

    expect(상태(view, '저장')).toMatchObject({ busy: true, disabled: true })
    expect(onClose).not.toHaveBeenCalled()

    await answer('saved')

    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('서버가 받지 않으면 시트를 연 채로 두고, 저장을 다시 누를 수 있다', async () => {
    const answer = hold()
    const { view, onClose } = await 수정으로()
    await 누르기(view, '수정')
    await 누르기(view, '저장')

    await answer('failed')

    expect(onClose).not.toHaveBeenCalled()
    expect(상태(view, '저장')).toMatchObject({ busy: false, disabled: false })
  })

  // 다시 눌러도 같은 답이다. 열어 두어도 저장할 수 없다.
  it('다른 기기 때문에 거절되면 시트를 닫는다', async () => {
    mockAnswer = async () => 'rejected'
    const { view, onClose } = await 수정으로()
    await 누르기(view, '수정')

    await 누르기(view, '저장')

    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('저장을 기다리는 동안 같은 시트의 삭제를 누를 수 없다', async () => {
    mockParties = [party]
    hold()
    const view = await 그리기({ party: { party, occurrence: null, weekStart: WEEK } })
    await 누르기(view, '파티 수정')

    await 누르기(view, '저장')

    expect(상태(view, '삭제')).toMatchObject({ disabled: true })
  })

  it('삭제는 답이 올 때까지 확인 창을 연 채 누른 글자에 스피너를 그리고, 서버가 받은 뒤에 창과 시트를 닫는다', async () => {
    const answer = hold()
    const { view, onClose } = await 수정으로()
    await 누르기(view, '삭제')

    await act(async () => {
      fireEvent.press(view.getByTestId('appointment-delete-modal-secondary'))
    })

    expect(removePartySchedule).toHaveBeenCalledTimes(1)
    expect(savePartySchedule).not.toHaveBeenCalled()
    expect(view.getByTestId('appointment-delete-modal-secondary').props.accessibilityState).toMatchObject({ busy: true })
    expect(view.getByTestId('appointment-delete-modal-primary').props.accessibilityState).toMatchObject({ disabled: true })
    expect(onClose).not.toHaveBeenCalled()

    await answer('saved')

    expect(view.queryByTestId('appointment-delete-modal')).toBeNull()
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('삭제를 서버가 받지 않으면 확인 창과 시트를 연 채로 둔다', async () => {
    const answer = hold()
    const { view, onClose } = await 수정으로()
    await 누르기(view, '삭제')
    await act(async () => {
      fireEvent.press(view.getByTestId('appointment-delete-modal-secondary'))
    })

    await answer('failed')

    expect(view.getByTestId('appointment-delete-modal')).toBeTruthy()
    expect(view.getByTestId('appointment-delete-modal-secondary').props.accessibilityState).toMatchObject({ busy: false })
    expect(onClose).not.toHaveBeenCalled()
  })
})
