// 알림 탭이 공지 상세로 가는 길.
//
// **이 파일이 지키는 것은 타이밍 하나다.** 상세 화면은 `stage === 'ready'` 일 때만 루트 스택에
// 등록된다(`RootNavigator`). 그런데 죽어 있던 앱을 알림으로 열면 `getInitialNotification` 이
// 진입 단계 판정보다 먼저 답할 수 있고, 그러면 아직 없는 화면으로 이동을 걸어
// `The action 'NAVIGATE' ... was not handled by any navigator` 가 뜬다(실기기 관측, iOS).
//
// 그래서 이동을 **붙들었다가** 스택이 그 화면을 든 뒤에 민다.
//
// `act` 규칙은 `RootNavigator.test.tsx` 머리말과 같다. 렌더 전 준비는 그냥 `setState`,
// 렌더 뒤 갱신은 `await act(async …)`.
// 약속 시트는 바텀시트 라이브러리를 탄다. 여기서 보는 것은 열렸는가뿐이라 맨 뷰로 둔다.
jest.mock('../../app/party-appointments/AppointmentSheet', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native')
  const React = jest.requireActual<typeof import('react')>('react')
  return {
    __esModule: true,
    AppointmentSheet: (props: { target?: { occurrence: { dateKey: string } } }) =>
      React.createElement(View, { testID: `appointment-sheet-${props.target?.occurrence.dateKey ?? 'add'}` }),
  }
})

jest.mock('@maple-routine/core/server/notices', () => ({
  __esModule: true,
  fetchNotices: jest.fn(async () => []),
  fetchNotice: jest.fn(async () => null),
}))

import { act, render, screen } from '@testing-library/react-native'
import { PortalProvider } from '@gorhom/portal'
import { QueryClientProvider } from '@tanstack/react-query'
import { SafeAreaProvider, type Metrics } from 'react-native-safe-area-context'

import { useAppEntryStore } from '@maple-routine/core/features/app-entry/store'
import { usePartyAppointmentOpenStore } from '@maple-routine/core/features/party-appointments/open-request'
import { queryClient } from '@maple-routine/core/features/query/client'
import { currentScreenKind } from '@maple-routine/core/features/screen-kind/kind'
import { resetWaitingRoomForTest, useNoticeViewStore } from '@maple-routine/core/features/server-waiting-room/store'
import { usageTracker } from '@maple-routine/core/features/usage-log/record'
import { setPartyAppointments } from '@maple-routine/core/storage/party-appointments'
import { useTrackingModeStore } from '@maple-routine/core/features/tracking-mode/store'
import { installNoopNativePorts } from '@maple-routine/core/native/__tests__/fake-native-ports'
import { setPushPort } from '@maple-routine/core/native/ports'
import { ThemeProvider } from '../../theme/ThemeProvider'
import { AppNavigation } from '../AppNavigation'
import { installMemoryPreferences } from './memory-preferences'

const TEST_SAFE_AREA_METRICS: Metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 59, left: 0, right: 0, bottom: 34 },
}

/** 실제 트리와 같은 순서(`App.tsx`). `AppNavigation` 이 컨테이너를 자기가 만든다. */
function Harness(): React.JSX.Element {
  return (
    <SafeAreaProvider initialMetrics={TEST_SAFE_AREA_METRICS}>
      <ThemeProvider>
        <QueryClientProvider client={queryClient}>
          <PortalProvider shouldAddRootHost={false}>
            <AppNavigation />
          </PortalProvider>
        </QueryClientProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  )
}

const 공지푸시 = {
  noticeId: 'notice-20260907-214405',
  title: '9월 정기 점검 안내',
  body: '9월 10일 오전 2시부터 4시까지 서버 점검이 진행됩니다.',
  publishedAt: '2026-09-07T12:44:05.000Z',
}

/** 죽어 있던 앱을 이 푸시로 열었다고 둔다. 마운트당 한 번만 답하는 API 다. */
function 알림으로_열렸다(data: Record<string, string> | null): void {
  let answered = false
  setPushPort({
    subscribe: async () => {},
    unsubscribe: async () => {},
    addMessageListener: () => () => {},
    addOpenedListener: () => () => {},
    getInitialNotification: async () => {
      if (answered) return null
      answered = true
      return data
    },
  })
}

afterEach(() => {
  resetWaitingRoomForTest()
  queryClient.clear()
  jest.useRealTimers()
})

// 시계는 가짜다. 앱 트리의 초기화 카운트다운이 실제 시계로 1초마다 울리면, 부하로 케이스가 길어질 때 `act` 밖에서
// 화면을 바꾼다. 이 파일은 시간이 지나야 하는 것을 보지 않아서 시계를 넘기지 않는다.
beforeEach(() => {
  jest.useFakeTimers()
  installMemoryPreferences()
  installNoopNativePorts()
  useTrackingModeStore.setState({ mode: 'manual' })
  useAppEntryStore.setState({ stage: 'signIn', resolved: false })
  usePartyAppointmentOpenStore.setState({ request: null, create: null })
})

async function 단계를_옮긴다(stage: 'signIn' | 'characterSetup' | 'ready'): Promise<void> {
  await act(async () => {
    useAppEntryStore.setState({ stage })
  })
}

describe('알림 탭이 여는 공지 상세', () => {
  // 실기기에서 난 그 에러가 이 자리다. 로그인 화면만 서 있는 스택에 상세로 이동을 걸었다.
  it('스택이 아직 그 화면을 안 들었으면 이동을 붙든다', async () => {
    알림으로_열렸다(공지푸시)

    await render(<Harness />)

    expect(screen.getByTestId('screen-SignIn')).toBeTruthy()
    expect(screen.queryByTestId('screen-SettingsNoticeDetail')).toBeNull()
  })

  it('앱이 열리면 붙들었던 이동을 그때 민다', async () => {
    알림으로_열렸다(공지푸시)
    await render(<Harness />)

    await 단계를_옮긴다('ready')

    expect(screen.getByTestId('screen-SettingsNoticeDetail')).toBeTruthy()
  })

  it('이미 열려 있으면 그대로 민다', async () => {
    알림으로_열렸다(공지푸시)
    useAppEntryStore.setState({ stage: 'ready' })

    await render(<Harness />)
    // 컨테이너가 준비됐다고 알리는 것은 렌더 뒤라 한 박자를 흘려보낸다.
    await act(async () => {})

    expect(screen.getByTestId('screen-SettingsNoticeDetail')).toBeTruthy()
  })

  // 한 번 민 것을 안 지우면, 나중에 로그아웃했다 다시 열 때 그 상세가 또 튀어나온다.
  it('한 번 민 뒤에는 다시 안 민다', async () => {
    알림으로_열렸다(공지푸시)
    await render(<Harness />)
    await 단계를_옮긴다('ready')
    expect(screen.getByTestId('screen-SettingsNoticeDetail')).toBeTruthy()

    await 단계를_옮긴다('signIn')
    await 단계를_옮긴다('ready')

    expect(screen.queryByTestId('screen-SettingsNoticeDetail')).toBeNull()
  })

  it('알림으로 연 것이 아니면 아무 데도 안 민다', async () => {
    알림으로_열렸다(null)
    useAppEntryStore.setState({ stage: 'ready' })

    await render(<Harness />)
    await act(async () => {})

    expect(screen.queryByTestId('screen-SettingsNoticeDetail')).toBeNull()
    expect(screen.getByTestId('screen-Today')).toBeTruthy()
  })

  // 공지를 보는 동안 서버 호출이 멈춰 있다. 떠난 뒤에도 끝내지 않으면 앱 전체가 서버의 답을 받지 못한다.
  it('상세에 있는 동안은 공지 보기를 끝내지 않고, 떠나면 끝낸다', async () => {
    알림으로_열렸다(공지푸시)
    useAppEntryStore.setState({ stage: 'ready' })
    await render(<Harness />)
    await act(async () => {})
    const whileReading = useNoticeViewStore.getState().viewing

    await act(async () => {
      usePartyAppointmentOpenStore.getState().openCreate('weekly')
    })
    await act(async () => {})

    expect(screen.getByTestId('screen-Appointments')).toBeTruthy()
    expect([whileReading, useNoticeViewStore.getState().viewing]).toEqual([true, false])
  })

  // 진입점이 먼저 보기를 시작한다. 상세가 서기 전의 첫 화면을 떠난 것으로 세면 공지 위로 대기실이 선다.
  it('상세가 서기 전에는 진입점이 시작한 공지 보기를 끝내지 않는다', async () => {
    알림으로_열렸다(null)
    useNoticeViewStore.setState({ viewing: true })
    useAppEntryStore.setState({ stage: 'ready' })

    await render(<Harness />)
    await act(async () => {})

    expect(useNoticeViewStore.getState().viewing).toBe(true)
  })
})

// 파티 약속 알림을 누르면 약속 화면으로 가서 그 회차의 상세를 연다.
describe('알림 탭이 여는 약속 상세', () => {
  // id 는 uuid 꼴이어야 한다. 아니면 저장소가 읽을 때 새 uuid 로 바꿔 알림의 id 와 어긋난다.
  const 약속 = {
    id: '00000000-0000-4000-8000-000000000001',
    bosses: [{ bossKey: 'limbo', difficulty: 'hard', ocid: 'ocid-1' }],
    members: [],
    timeKst: '21:00',
    durationMinutes: 30,
    leadMinutes: 10,
    schedule: { type: 'once' as const, dateKey: '2099-01-01' },
    exceptions: {},
  }

  it('앱이 열리기 전에는 붙들었다가 열리면 약속 화면으로 가서 상세를 연다', async () => {
    await setPartyAppointments([약속])
    usePartyAppointmentOpenStore.getState().open({ appointmentId: 약속.id, dateKey: '2099-01-01' })
    await render(<Harness />)
    expect(screen.queryByTestId('screen-Appointments')).toBeNull()

    await 단계를_옮긴다('ready')
    // 화면이 들어오며 저장소를 읽는다.
    await act(async () => {})
    await act(async () => {})

    expect(screen.getByTestId('screen-Appointments')).toBeTruthy()
    expect(screen.getByTestId('appointment-sheet-2099-01-01')).toBeTruthy()
    expect(usePartyAppointmentOpenStore.getState().request).toBeNull()
  })
})

// today 의 다음 파티 스케줄 위젯이 회차가 없을 때 고른 종류로 새 스케줄을 연다.
describe('위젯이 여는 새 스케줄 시트', () => {
  it('약속 화면으로 가서 새 스케줄 시트를 열고 요청을 비운다', async () => {
    await setPartyAppointments([])
    usePartyAppointmentOpenStore.getState().openCreate('weekly')
    await render(<Harness />)

    await 단계를_옮긴다('ready')
    await act(async () => {})
    await act(async () => {})

    expect(screen.getByTestId('screen-Appointments')).toBeTruthy()
    expect(screen.getByTestId('appointment-sheet-add')).toBeTruthy()
    expect(usePartyAppointmentOpenStore.getState().create).toBeNull()
  })
})

// 진입 단계를 읽기 전에는 첫 값 `signIn` 때문에 로그인 화면이 서 있다. 이미 로그인한 사용자도 앱을 새로 열 때마다 그 화면을 지난다.
describe('사용 로그의 화면 사건', () => {
  const 적은_화면 = () => jest.mocked(usageTracker.screen).mock.calls.map(([name]) => name)

  beforeEach(() => {
    jest.spyOn(usageTracker, 'screen').mockResolvedValue()
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  it('단계를 읽기 전에 서 있던 로그인 화면은 적지 않는다', async () => {
    await render(<Harness />)
    await act(async () => {})

    await act(async () => {
      useAppEntryStore.setState({ stage: 'ready', resolved: true })
    })

    expect(적은_화면()).not.toContain('SignIn')
    expect(적은_화면()).toContain('Today')
  })

  it('읽은 단계가 로그인 전이면 그때 로그인 화면을 적는다', async () => {
    await render(<Harness />)
    await act(async () => {})
    expect(적은_화면()).toEqual([])

    // 저장소가 비어 있어 로그인 전으로 읽힌다.
    await act(async () => {
      await useAppEntryStore.getState().resolveFromStorage()
    })

    expect(적은_화면()).toEqual(['SignIn'])
  })
})

// 서버에서 받는 때가 화면 종류마다 다르다. 종류를 알리지 않으면 어느 화면에서든 종류 없는 화면의 규칙으로 받는다.
describe('화면 종류', () => {
  it('서 있는 화면의 종류를 알리고, 화면이 바뀌면 다시 알리고, 내비게이션이 내려가면 비운다', async () => {
    알림으로_열렸다(공지푸시)
    const view = await render(<Harness />)
    await act(async () => {})
    const beforeOpen = currentScreenKind()

    await 단계를_옮긴다('ready')
    const onNotice = currentScreenKind()
    await act(async () => {
      usePartyAppointmentOpenStore.getState().openCreate('weekly')
    })
    await act(async () => {})
    const onAppointments = currentScreenKind()
    await view.unmount()

    expect([beforeOpen, onNotice, onAppointments, currentScreenKind()]).toEqual(['entry', 'other', 'record', null])
  })
})
