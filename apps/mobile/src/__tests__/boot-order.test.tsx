// 부팅 **순서**. 이 step 의 실질이 화면이 아니라 순서라서 있는 파일이다.
//
// 부팅 단계 중 **틀려도 조용히 넘어가는 것**만 코드로 붙든다. 순서가
// 어긋났을 때 드러나는 모습이 *"흰 화면"*· *"스플래시가 안 걷힘"* 이라 어느 것도 스택 트레이스를
// 남기지 않는다.
//
// 셋으로 나뉜다.
//
// ① **셸이 무엇을 언제 하는가**. 렌더해서 실제 호출 순서를 본다.
// ② **진입점이 무엇을 먼저 하는가**. 포트 주입과 스플래시 붙들기는 React 트리 **밖**이라 렌더로는
//    못 본다. `index.ts` 를 소스로 읽어 순서만 본다.
// ③ **OTA 가 이어져 있는가**. live-update 스토어가 `import.meta` 를 쓰면 RN 은 그 모듈을 **import
//    하는 것만으로** 죽는다. 그건 호출 관측으로는 못 지켜서 소스를 읽어 본다. 업데이트 모달이 마운트된
//    자리도 소스로 본다.
import { readFileSync, readdirSync, statSync } from 'node:fs'
import path from 'node:path'

import { focusManager } from '@tanstack/react-query'
import { act, fireEvent } from '@testing-library/react-native'
import { AppState, type AppStateStatus } from 'react-native'

/** 관측한 호출을 부른 순서대로 쌓는 목록. 무엇을 했는지가 아니라 **언제** 했는지가 계약이다. */
const mockCalls: string[] = []

/** 진입 단계만 케이스마다 갈아 끼운다(선하이드레이션 게이트가 이 값 하나로 갈린다). */
const mockEntry = { stage: 'ready', resolved: true }

/** 참조가 렌더마다 같아야 한다. 셸이 이 함수를 포그라운드 복귀 리스너의 의존으로 쓴다. */
const mockResubscribe = jest.fn(async () => {
  mockCalls.push('resubscribe:notice')
})

jest.mock('@maple-routine/core/features/app-entry/store', () => ({
  __esModule: true,
  useAppEntryStore: (selector: (state: unknown) => unknown) =>
    selector({
      stage: mockEntry.stage,
      resolved: mockEntry.resolved,
      resolveFromStorage: async () => {
        mockCalls.push('resolve:entry')
      },
    }),
}))

/** `ApiKeyNoticeModal` 이 읽는 알림. 평소에는 꺼 둔다. */
const mockAuthNotice = { current: null as { kind: string; apiKey: null } | null }

// 인증과 진입 단계가 **각각** 저장소를 읽는다. 둘 다 apiKey 를 보지만 묻는 것이 달라서
// (로그인했는가 · 어느 화면이 서는가) 한쪽이 다른 쪽에서 파생되지 않는다.
jest.mock('@maple-routine/core/features/auth/store', () => ({
  __esModule: true,
  useAuthStore: (selector: (state: unknown) => unknown) =>
    selector({
      restoreFromStorage: async () => {
        mockCalls.push('restore:auth')
      },
      apiKeyNotice: mockAuthNotice.current,
      confirmApiKeyNotice: async () => {},
    }),
}))

jest.mock('../features/theme/store', () => ({
  __esModule: true,
  useThemeStore: (selector: (state: unknown) => unknown) =>
    selector({
      restoreFromStorage: async () => {
        mockCalls.push('restore:theme')
      },
    }),
}))

jest.mock('@maple-routine/core/features/tracking-mode/store', () => ({
  __esModule: true,
  useTrackingModeStore: (selector: (state: unknown) => unknown) =>
    selector({
      restoreFromStorage: async () => {
        mockCalls.push('restore:trackingMode')
      },
    }),
}))

jest.mock('@maple-routine/core/features/drop-effect/store', () => ({
  __esModule: true,
  useDropEffectStore: (selector: (state: unknown) => unknown) =>
    selector({
      restoreFromStorage: async () => {
        mockCalls.push('restore:dropEffect')
      },
    }),
}))

jest.mock('@maple-routine/core/features/over-frame/store', () => ({
  __esModule: true,
  useOverFrameStore: (selector: (state: unknown) => unknown) =>
    selector({
      restoreFromStorage: async () => {
        mockCalls.push('restore:overFrame')
      },
    }),
}))

// 공지 구독. 복원이 **끝난 뒤에** 재구독이 도는지를 본다. 복원을 한 틱 늦게 끝내서, 복원을 기다리지
// 않고 부르는 배선이면 재구독이 복원 끝보다 앞에 찍힌다.
jest.mock('@maple-routine/core/features/notice/store', () => ({
  __esModule: true,
  useNoticeStore: (selector: (state: unknown) => unknown) =>
    selector({
      restore: async () => {
        mockCalls.push('restore:notice')
        await Promise.resolve()
        mockCalls.push('restored:notice')
      },
      resubscribe: mockResubscribe,
    }),
}))

// 동적 `import` 를 가둔 셸 옆 모듈(`app/prehydrate.ts`)을 대체한다. jest 에서 그 import 는
// **동기적으로 던져** 마운트를 통째로 죽인다. 그 파일이 경계로 있는 이유가 이것이다.
jest.mock('../app/prehydrate', () => ({
  __esModule: true,
  prehydrateTabStores: async () => {
    mockCalls.push('prehydrate')
  },
}))

// OTA 부팅 확인은 셸이 아니라 `boot.ts` 가 부른다. 셸이 쓰는 것은 스플래시 붙들기, 잠금 위 모달의 상태, 복귀 확인이다.
// 확인이 실제로 무엇을 하는지는 어댑터·스토어 테스트의 몫이다.
const mockLiveUpdate = {
  status: 'idle',
  justUpdated: false,
  holdingSplash: false,
  availableVersion: '1.0.4',
  availableSize: 1_000_000,
  availableHighlights: null,
  currentVersion: '1.0.3',
  minNativeVersion: null,
  downloadProgress: 0,
  channel: 'production',
  checkOnReturn: async () => {
    mockCalls.push('check:liveUpdate')
  },
}
jest.mock('@maple-routine/core/features/live-update/store', () => {
  const useLiveUpdateStore = (selector?: (value: typeof mockLiveUpdate) => unknown) =>
    selector ? selector(mockLiveUpdate) : mockLiveUpdate
  useLiveUpdateStore.getState = () => mockLiveUpdate
  return { __esModule: true, FIRST_RUN_HOLD_MS: 20_000, useLiveUpdateStore }
})

// 키보드 구독은 포트를 거친다(`hooks/useKeyboardVisible.ts`). 주입 없이 렌더하면 슬롯이 던지고,
// 그 던짐이 이 파일에서는 배선 문제가 아니라 **관측 대상이 아닌 것**이다(어댑터는 자기 테스트가 있다).
jest.mock('@maple-routine/core/native/keyboard', () => ({
  __esModule: true,
  addKeyboardVisibilityListener: async () => () => {},
  addKeyboardHeightListener: async () => () => {},
}))

jest.mock('@maple-routine/core/native/splash-screen', () => ({
  __esModule: true,
  hideSplashScreen: async () => {
    mockCalls.push('hideSplash')
  },
  showSplashScreen: async () => {},
}))

// 내비게이터는 이 파일의 관심사가 아니다(자기 테스트가 따로 있다). 진짜로 띄우면 순서 관측에
// react-navigation 의 마운트 이펙트가 섞인다.
const mockNavigationRenders = { count: 0 }
jest.mock('../navigation/AppNavigation', () => {
  const { Text } = jest.requireActual('react-native') as typeof import('react-native')
  return {
    __esModule: true,
    AppNavigation: () => {
      mockNavigationRenders.count += 1
      return <Text>navigation</Text>
    },
  }
})

// MVP 등급 모달과 이어서 하는 작업은 앱이 열린 뒤 저장소를 읽는다. 순서 관측 대상이 아니다(자기 테스트가 따로 있다).
jest.mock('../app/mvp-grade/MvpGradeHost', () => ({ __esModule: true, MvpGradeHost: () => null }))
jest.mock('../app/resumable-task/TaskHost', () => ({ __esModule: true, TaskHost: () => null }))

// 게임 데이터 받기는 자기 테스트가 따로 있다. 여기서는 준비 상태와 진행만 바꿔 끼운다.
const NO_PROGRESS = { dataBytes: null as number | null, imageBytes: 0, imageTotal: 0 }
const mockGameData = { phase: 'ready', progress: NO_PROGRESS }
jest.mock('@maple-routine/core/features/game-data/sync', () => ({
  __esModule: true,
  useGameDataStatus: () => ({ phase: mockGameData.phase, progress: mockGameData.progress }),
  refreshGameData: jest.fn(async () => {
    mockCalls.push('refresh:gameData')
  }),
  retryGameData: jest.fn(async () => {}),
}))

// 기기 변환은 자기 테스트가 따로 있다. 여기서는 단계만 바꿔 끼운다.
const mockConversion = { phase: 'done' }
jest.mock('@maple-routine/core/features/device-conversion/run', () => ({
  __esModule: true,
  useDeviceConversionStatus: () => mockConversion.phase,
  retryDeviceConversion: jest.fn(async () => {
    mockCalls.push('retry:conversion')
  }),
}))

// 점검 잠금은 자기 테스트가 따로 있다. 여기서는 잠겼는지만 바꿔 끼운다.
const mockMaintenance = { locked: false, until: null, checkedAt: 0 }
jest.mock('@maple-routine/core/features/server-maintenance/store', () => ({
  __esModule: true,
  useServerMaintenanceStore: (selector: (state: typeof mockMaintenance) => unknown) => selector(mockMaintenance),
  shownMaintenanceUntil: () => null,
  watchServerMaintenance: () => () => {},
  checkServerMaintenance: async () => {
    mockCalls.push('check:maintenance')
  },
}))

// 서버 대기실은 자기 테스트가 따로 있다. 여기서는 묻지 않는 진짜 스토어에 상태만 넣고, 돌아올 때 부르는지 본다.
const mockReturnToWaitingRoom = jest.fn()
const mockEndNoticeView = jest.fn()
jest.mock('@maple-routine/core/features/server-waiting-room/store', () => {
  const { create } = jest.requireActual('zustand') as typeof import('zustand')
  return {
    __esModule: true,
    useWaitingRoomStore: create(() => ({ waiting: false })),
    useNoticeViewStore: create(() => ({ viewing: false })),
    returnToWaitingRoom: (awayMs: number) => mockReturnToWaitingRoom(awayMs),
    endNoticeView: () => mockEndNoticeView(),
  }
})

// 처음 동기화 잠금은 자기 테스트가 따로 있다. 여기서는 잠겼는지만 바꿔 끼운다.
const mockFirstSync = { phase: 'idle', step: 'pull', pulled: null, sent: 0, total: null, retryAt: null, dismissed: false }
const mockRestoreFirstSync = jest.fn(async () => {})
jest.mock('@maple-routine/core/features/server-sync/first-sync-lock', () => ({
  __esModule: true,
  ...jest.requireActual('@maple-routine/core/features/server-sync/first-sync-lock'),
  useFirstSyncLockStore: (selector?: (state: typeof mockFirstSync) => unknown) => selector?.(mockFirstSync) ?? mockFirstSync,
  restoreFirstSyncLock: () => mockRestoreFirstSync(),
}))

// 묻는 타이머의 동작은 자기 테스트가 따로 있다. 여기서는 셸이 언제 걸고 멈추는지만 본다.
const mockStopChangedPoll = jest.fn()
const mockStartChangedPoll = jest.fn(() => mockStopChangedPoll)
jest.mock('@maple-routine/core/features/server-sync/changed-poll', () => ({
  __esModule: true,
  startChangedPoll: () => mockStartChangedPoll(),
}))

import { useFillBeforeWriteStore } from '@maple-routine/core/features/server-sync/fill-before-write'
import { useSignInPullStore } from '@maple-routine/core/features/server-sync/sign-in-pull-progress'
import { useNoticeViewStore, useWaitingRoomStore } from '@maple-routine/core/features/server-waiting-room/store'
import { AppShell } from '../app/AppShell'
import { BOOT_SPLASH_HOLD_MS } from '../app/BootSplash'
import { renderOverlay } from '../components/__tests__/render-atom'
import { NATIVE_MODAL_CLOSE_CAP_MS } from '../lib/native-modal-gate'
import { installAppStateFocus } from '@maple-routine/core/features/query/app-focus'

const RN_ROOT = path.resolve(__dirname, '../..')

describe('① 셸이 무엇을 언제 하는가', () => {
  beforeEach(() => {
    mockCalls.length = 0
    mockEntry.stage = 'ready'
    mockEntry.resolved = true
    mockGameData.phase = 'ready'
    mockGameData.progress = NO_PROGRESS
    mockConversion.phase = 'done'
    mockMaintenance.locked = false
    useWaitingRoomStore.setState({ waiting: false }, true)
    mockReturnToWaitingRoom.mockClear()
    useNoticeViewStore.setState({ viewing: false })
    mockEndNoticeView.mockClear()
    mockFirstSync.phase = 'idle'
    mockAuthNotice.current = null
    mockRestoreFirstSync.mockClear()
    mockStartChangedPoll.mockClear()
    mockStopChangedPoll.mockClear()
    jest.useFakeTimers()
  })

  afterEach(() => {
    jest.useRealTimers()
  })

  /** 2겹이 그려지고 최소 표시 시간이 지난 때로 보낸다. 붙들지 않으면 이때 걷힌다. */
  async function passBootSplashHold(view: Awaited<ReturnType<typeof renderOverlay>>): Promise<void> {
    await fireEvent(view.getByTestId('boot-splash'), 'layout', {
      nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 844 } },
    })
    await act(async () => {
      await jest.advanceTimersByTimeAsync(BOOT_SPLASH_HOLD_MS * 2)
    })
  }

  async function mountShell(): Promise<void> {
    await renderOverlay(<AppShell />)
    // 복원 여섯·예열은 마이크로태스크(그리고 예열은 동적 import)라 이펙트 뒤 한 번 흘려보내야 관측된다.
    await act(async () => {})
  }

  it('복원 여섯이 첫 렌더에 전부 시작된다', async () => {
    await mountShell()

    // 여섯 사이에는 순서가 없다. 서로 독립이고, 각자 자기 이펙트를 갖는다(하나가 던져도
    // 나머지가 돈다). 그래서 "전부 있었다"까지만 본다.
    expect(mockCalls).toEqual(
      expect.arrayContaining([
        'restore:auth',
        'resolve:entry',
        'restore:theme',
        'restore:trackingMode',
        'restore:dropEffect',
        'restore:overFrame',
      ]),
    )
  })

  // **앱이 열린 뒤에만** 도는 것이 계약이다. `syncSchedules` 는 API 키·계정이
  // 없으면 던지므로, 로그인·캐릭터 설정 중에 돌리면 스토어가 error 로 시작하고 토스트까지 울린다.
  it('탭 스토어 선하이드레이션은 앱이 열렸을 때만 돈다', async () => {
    await mountShell()
    expect(mockCalls).toContain('prehydrate')

    mockCalls.length = 0
    mockEntry.stage = 'signIn'
    await mountShell()

    expect(mockCalls).not.toContain('prehydrate')
  })

  // 로그인 전에는 받은 번호가 없어 물을 것이 없다. 셸이 내려갈 때 멈추지 않으면 잠금 화면이 선 동안에도 묻는 요청이 나간다.
  it('다른 기기의 기록을 묻는 타이머는 앱이 열렸을 때만 걸고, 셸이 내려가면 멈춘다', async () => {
    const view = await renderOverlay(<AppShell />)
    await act(async () => {})
    expect(mockStartChangedPoll).toHaveBeenCalledTimes(1)
    expect(mockStopChangedPoll).not.toHaveBeenCalled()

    await view.unmount()
    expect(mockStopChangedPoll).toHaveBeenCalledTimes(1)

    mockStartChangedPoll.mockClear()
    mockEntry.stage = 'signIn'
    await mountShell()
    expect(mockStartChangedPoll).not.toHaveBeenCalled()
  })

  // **셸은 이제 스플래시를 안 내린다.** 시계로 내리면 화면에 무엇이 그려졌는지 모르는 채로 걷게
  // 되고 그 사이가 빈다. 내리는 것은 `BootSplash` 가 자기가 그려졌을 때 한다.
  //
  // 여기서 보는 것은 그 자리가 셸로 되돌아오지 않는 것이다. 되돌아오면 시간이 흐르는 것만으로
  // 스플래시가 걷혀 두 겹의 계약이 깨진다.
  it('셸은 시간이 흘러도 스플래시를 내리지 않는다', async () => {
    await mountShell()
    expect(mockCalls).not.toContain('hideSplash')

    await act(async () => {
      jest.advanceTimersByTime(10_000)
    })

    expect(mockCalls).not.toContain('hideSplash')
  })

  // 빈 표를 읽은 이펙트가 엉뚱한 일을 하지 않게, 게임 데이터가 준비되기 전에는 앱의 나머지를 마운트하지 않는다.
  // 테마 복원은 기다리지 않는다. 잠금 화면이 테마로 그려진다. OTA 확인은 셸이 아니라 `boot.ts` 가 부른다.
  it('게임 데이터가 준비되기 전에는 잠금 화면만 서고, 테마 복원만 돈다', async () => {
    mockGameData.phase = 'downloading'
    const view = await renderOverlay(<AppShell />)
    await act(async () => {})

    expect(view.getByTestId('game-data-lock')).toBeTruthy()
    expect(view.queryByText('navigation')).toBeNull()
    expect(mockCalls.sort()).toEqual(['restore:theme'])
  })

  // 새 앱 코드는 옛 모양의 기록 표를 읽지 못한다. 변환이 끝나기 전에 화면이 서면 읽는 곳마다 던진다.
  it('기기 변환이 끝나기 전에는 앱의 나머지를 마운트하지 않고, 게임 데이터를 받은 실행이면 다 받은 잠금 화면을 그대로 둔다', async () => {
    mockConversion.phase = 'running'
    mockGameData.progress = { dataBytes: 2_000_000, imageBytes: 5_000_000, imageTotal: 5_000_000 }
    const view = await renderOverlay(<AppShell />)
    await act(async () => {})

    expect(view.getByTestId('game-data-lock')).toBeTruthy()
    expect(view.getByText('100%')).toBeTruthy()
    expect(view.queryByText('navigation')).toBeNull()
    expect(mockCalls.sort()).toEqual(['restore:theme'])
  })

  // 받을 것이 없던 실행은 잠금 화면이 선 적이 없다. 0% 패널을 띄우면 받지도 않는 것을 받는 것처럼 보인다.
  it('받을 것이 없던 실행이면 기기 변환 동안 잠금 화면을 띄우지 않는다', async () => {
    mockConversion.phase = 'running'
    const view = await renderOverlay(<AppShell />)
    await act(async () => {})

    expect(view.queryByTestId('game-data-lock')).toBeNull()
    expect(view.queryByText('navigation')).toBeNull()
  })

  // 시작 화면은 셸의 맨 위에 그려진다. 변환이 점검이 풀리기를 기다리는 동안 붙들면 상한(20초)까지 점검 잠금 화면을 덮는다.
  it('받을 것이 없던 실행이면 기기 변환 동안 시작 화면을 붙들고, 변환이 점검을 기다리는 동안은 붙들지 않는다', async () => {
    mockConversion.phase = 'running'
    const converting = await renderOverlay(<AppShell />)
    await passBootSplashHold(converting)

    expect(converting.queryByTestId('boot-splash')).not.toBeNull()
    await converting.unmount()

    mockMaintenance.locked = true
    const waiting = await renderOverlay(<AppShell />)
    await passBootSplashHold(waiting)

    expect(waiting.queryByTestId('boot-splash')).toBeNull()
    expect(waiting.getByTestId('server-maintenance-lock')).toBeTruthy()
  })

  // 변환 코드의 잘못을 OTA 로 고칠 수 있어야 한다. 실패 패널 위에 모달이 없으면 고친 번들을 받을 길이 없다.
  it('기기 변환이 실패하면 실패 패널과 업데이트 모달이 서고, `다시 시도` 가 변환을 다시 돌린다', async () => {
    mockConversion.phase = 'failed'
    mockLiveUpdate.status = 'ready-to-apply'
    const view = await renderOverlay(<AppShell />)

    expect(view.getByText('기록을 옮기지 못했습니다')).toBeTruthy()
    expect(view.getByText('기기에 저장된 기록은 그대로입니다. 다시 시도해주세요.')).toBeTruthy()
    expect(view.getByText('업데이트 준비 완료')).toBeTruthy()
    expect(view.queryByText('navigation')).toBeNull()
    mockLiveUpdate.status = 'idle'

    await act(async () => {
      fireEvent.press(view.getByText('다시 시도'))
    })
    expect(mockCalls).toContain('retry:conversion')
  })

  // 잠금이 안 풀리는 결함도 OTA 로 고칠 수 있어야 한다. 잠긴 동안 모달이 없으면 받을 길이 없다.
  it('잠긴 동안에도 잠금 화면 위에 업데이트 모달이 선다', async () => {
    mockGameData.phase = 'failed'
    mockLiveUpdate.status = 'ready-to-apply'
    const view = await renderOverlay(<AppShell />)

    expect(view.getByTestId('game-data-lock')).toBeTruthy()
    expect(view.getByText('업데이트 준비 완료')).toBeTruthy()
    mockLiveUpdate.status = 'idle'
  })

  // 점검 중에는 화면의 조회와 쓰기가 멈춰야 한다. 화면을 덮기만 하면 아래에서 요청이 계속 나간다.
  // 게임 데이터 잠금과 겹치면 점검 잠금이 이긴다. 점검 중에는 게임 데이터를 받을 수 없다.
  it('서버가 점검 중이면 점검 잠금만 서고, 앱의 나머지는 마운트하지 않는다', async () => {
    mockMaintenance.locked = true
    const view = await renderOverlay(<AppShell />)
    await act(async () => {})

    expect(view.getByTestId('server-maintenance-lock')).toBeTruthy()
    expect(view.queryByText('navigation')).toBeNull()
    expect(mockCalls.sort()).toEqual(['restore:theme'])

    mockGameData.phase = 'downloading'
    const locked = await renderOverlay(<AppShell />)
    expect(locked.getByTestId('server-maintenance-lock')).toBeTruthy()
    expect(locked.queryByTestId('game-data-lock')).toBeNull()
  })

  // 잠근 동안 화면과 모달이 있으면 그 아래에서 기록을 고쳐 처음 올리기와 섞인다. 동기화를 깨우는 셸은 남아야 잠금이 풀린다.
  // 동기화가 깨운 뒤에야 잠그면 게임 데이터 잠금 화면이 끝난 자리에서 앱이 잠깐 열린다.
  it('처음 동기화를 마치지 않았으면 앱이 열린 자리에 동기화 잠금과 업데이트 모달만 서고, 잠글지는 게임 데이터를 기다리지 않고 읽는다', async () => {
    mockGameData.phase = 'downloading'
    await renderOverlay(<AppShell />)
    await act(async () => {})
    expect(mockRestoreFirstSync).toHaveBeenCalledTimes(1)

    mockGameData.phase = 'ready'
    mockFirstSync.phase = 'running'
    mockLiveUpdate.status = 'ready-to-apply'
    const view = await renderOverlay(<AppShell />)
    await act(async () => {})

    expect(view.getByTestId('first-sync-lock')).toBeTruthy()
    expect(view.getByText('업데이트 준비 완료')).toBeTruthy()
    expect(view.queryByText('navigation')).toBeNull()
    expect(mockCalls).toEqual(expect.arrayContaining(['restore:auth', 'resolve:entry', 'prehydrate']))
    mockLiveUpdate.status = 'idle'
  })

  // 로그인 · 캐릭터 설정 화면을 가리면 신원을 세울 수 없어 처음 동기화가 시작하지 못한다.
  // 세션이 거절되면 처음 동기화가 끝나지 않는다. 잠금 뒤에 두면 다시 로그인할 길이 없다.
  it('처음 동기화 잠금 위에도 로그인 만료 모달이 혼자 선다', async () => {
    mockFirstSync.phase = 'running'
    mockLiveUpdate.status = 'ready-to-apply'
    mockAuthNotice.current = { kind: 'signInRequired', apiKey: null }
    const view = await renderOverlay(<AppShell />)
    await act(async () => {
      await jest.advanceTimersByTimeAsync(NATIVE_MODAL_CLOSE_CAP_MS)
    })

    expect(view.getByTestId('first-sync-lock')).toBeTruthy()
    expect(view.getByText('넥슨 로그인이 만료됐습니다')).toBeTruthy()
    expect(view.queryByText('업데이트 준비 완료')).toBeNull()
    mockLiveUpdate.status = 'idle'
  })

  it('앱이 열리기 전의 진입 화면은 처음 동기화 잠금이 가리지 않는다', async () => {
    mockFirstSync.phase = 'running'
    mockEntry.stage = 'signIn'
    const view = await renderOverlay(<AppShell />)
    await act(async () => {})

    expect(view.queryByTestId('first-sync-lock')).toBeNull()
    expect(view.getByText('navigation')).toBeTruthy()
  })

  // 점검 잠금이 안 풀리는 결함도 OTA 로 고칠 수 있어야 한다. 스토어 업데이트가 필요하다는 모달도 이 위에 선다.
  it('점검 잠금 위에도 업데이트 모달이 선다', async () => {
    mockMaintenance.locked = true
    mockLiveUpdate.status = 'ready-to-apply'
    const view = await renderOverlay(<AppShell />)

    expect(view.getByTestId('server-maintenance-lock')).toBeTruthy()
    expect(view.getByText('업데이트 준비 완료')).toBeTruthy()
    mockLiveUpdate.status = 'idle'
  })

  // 차례가 오면 쓰던 화면과 적던 입력이 그대로 있어야 한다. 아래 화면의 요청은 대기실 뒤에서 멈춘다.
  // 게임 데이터 · 처음 동기화 잠금이 기다리는 요청도 대기실 뒤에서 멈춰 있어, 그 위에 서서 까닭을 보인다.
  it('기다리게 하면 앱을 내리지 않고 그 위에 대기실을 덮고, 잠금 화면들 위에도 선다', async () => {
    useWaitingRoomStore.setState({ waiting: true, ahead: 12, etaSeconds: 20 }, true)
    const open = await renderOverlay(<AppShell />)
    await act(async () => {})
    expect([open.queryByTestId('waiting-room-lock') !== null, open.queryByText('navigation') !== null]).toEqual([true, true])

    mockGameData.phase = 'downloading'
    const downloading = await renderOverlay(<AppShell />)
    mockGameData.phase = 'ready'
    mockFirstSync.phase = 'running'
    const firstSync = await renderOverlay(<AppShell />)
    await act(async () => {})

    expect(['game-data-lock', 'waiting-room-lock'].map((id) => downloading.queryByTestId(id) !== null)).toEqual([true, true])
    expect(['first-sync-lock', 'waiting-room-lock'].map((id) => firstSync.queryByTestId(id) !== null)).toEqual([true, true])
  })

  // 기다리는 동안 앞 기기 수는 몇 초마다 바뀐다. 셸이 그 수를 구독하면 바뀔 때마다 아래 앱 전체가 다시 그려진다.
  it('기다리는 동안 앞 기기 수가 바뀌면 대기실만 다시 그리고 아래 화면은 다시 그리지 않는다', async () => {
    useWaitingRoomStore.setState({ waiting: true, ahead: 12, etaSeconds: 20 }, true)
    const view = await renderOverlay(<AppShell />)
    await act(async () => {})
    const before = mockNavigationRenders.count

    await act(async () => useWaitingRoomStore.setState({ waiting: true, ahead: 9, etaSeconds: 10 }, true))

    expect([view.queryByText('9') !== null, mockNavigationRenders.count - before]).toEqual([true, 0])
  })

  // 점검 중에는 대기실이 묻는 경로도 503 이다. 점검 잠금이 앱을 막는다.
  it('점검 중이면 대기실을 그리지 않는다', async () => {
    useWaitingRoomStore.setState({ waiting: true, ahead: 12, etaSeconds: 20 }, true)
    mockMaintenance.locked = true
    const view = await renderOverlay(<AppShell />)

    expect(['server-maintenance-lock', 'waiting-room-lock'].map((id) => view.queryByTestId(id) !== null)).toEqual([true, false])
  })

  // 대기실이 안 풀리는 결함도 OTA 로 고칠 수 있어야 한다.
  it('대기실 위에도 업데이트 모달이 선다', async () => {
    useWaitingRoomStore.setState({ waiting: true, ahead: 12, etaSeconds: 20 }, true)
    mockLiveUpdate.status = 'ready-to-apply'
    mockGameData.phase = 'downloading'
    const view = await renderOverlay(<AppShell />)

    expect(view.getByTestId('waiting-room-lock')).toBeTruthy()
    expect(view.getByText('업데이트 준비 완료')).toBeTruthy()
    mockLiveUpdate.status = 'idle'
  })

  // 공지를 보는 동안 서버 호출이 멈춰 있다. 아래 화면들은 서버의 답이 있어야 넘어가서, 멈춰 두면 풀리지 않는다.
  it.each<[string, () => void]>([
    ['로그인 전', () => (mockEntry.stage = 'signIn')],
    ['캐릭터 설정 전', () => (mockEntry.stage = 'characterSetup')],
    ['처음 동기화 잠금', () => (mockFirstSync.phase = 'running')],
    ['게임 데이터 잠금', () => (mockGameData.phase = 'downloading')],
    ['기기 변환 실패', () => (mockConversion.phase = 'failed')],
    ['점검 잠금', () => (mockMaintenance.locked = true)],
    ['로그인 뒤 받기 창', () => useSignInPullStore.setState({ phase: 'pulling' })],
    ['기록을 불러오는 창', () => useFillBeforeWriteStore.setState({ progress: { done: 0, total: 3 } })],
  ])('공지로 열었는데 %s이면 공지 보기를 끝낸다', async (_name, arrange) => {
    arrange()
    useNoticeViewStore.setState({ viewing: true })
    await mountShell()

    expect(mockEndNoticeView).toHaveBeenCalledTimes(1)
    await act(async () => {
      useSignInPullStore.setState({ phase: 'idle' })
      useFillBeforeWriteStore.setState({ progress: null })
    })
  })

  it.each<[string, () => void]>([
    ['앱이 열렸으면', () => undefined],
    ['진입 단계를 읽기 전이면', () => Object.assign(mockEntry, { stage: 'signIn', resolved: false })],
    ['게임 데이터 사본을 읽는 중이면', () => (mockGameData.phase = 'checking')],
    ['기기 변환 중이면', () => (mockConversion.phase = 'running')],
  ])('공지로 열고 %s 공지 보기를 끝내지 않는다', async (_name, arrange) => {
    arrange()
    useNoticeViewStore.setState({ viewing: true })
    await mountShell()

    expect(mockEndNoticeView).not.toHaveBeenCalled()
  })

  // 2겹이 트리에 없으면 내릴 주체가 사라져 실패 안전 타이머(8초)까지 스플래시가 남는다.
  it('2겹이 셸의 트리에 있다', async () => {
    const view = await renderOverlay(<AppShell />)

    expect(view.getByTestId('boot-splash')).toBeTruthy()
  })

  // 토픽 구독은 FCM 등록 토큰에 묶여 토큰이 바뀌면 사라진다. 무엇이 켜짐인지는 복원이 끝나야 안다.
  it('공지 구독 복원이 끝난 뒤에 켜 둔 토픽을 다시 구독한다', async () => {
    await mountShell()

    expect(mockCalls.filter((call) => call === 'resubscribe:notice')).toHaveLength(1)
    expect(mockCalls.indexOf('restored:notice')).toBeLessThan(mockCalls.indexOf('resubscribe:notice'))
  })

  // OS 설정에서 알림 권한을 켜고 돌아오면 그때 구독이 맞춰져야 한다. 아이폰은 앱을 새로 켜지 않고 이어서 돌리므로
  // 게임 데이터와 OTA 도 돌아올 때 다시 확인해야 늦지 않는다. 점검도 돌아올 때 묻는다. 주기만 믿으면 최대 5분이 늦는다.
  // 대기실은 나가 있던 시간을 받아 30분을 넘겼을 때만 묻는다.
  it('백그라운드에서 돌아오면 다시 구독하고, 게임 데이터 · 업데이트 · 점검 · 대기실을 다시 확인한다', async () => {
    const currentState = Object.getOwnPropertyDescriptor(AppState, 'currentState')
    Object.defineProperty(AppState, 'currentState', { value: 'active', configurable: true, writable: true })
    const listeners: ((next: AppStateStatus) => void)[] = []
    const spy = jest.spyOn(AppState, 'addEventListener').mockImplementation(((
      _event: string,
      callback: (next: AppStateStatus) => void,
    ) => {
      listeners.push(callback)
      return { remove: jest.fn() }
    }) as unknown as typeof AppState.addEventListener)
    // 복귀 신호는 앱이 `index.ts` 에서 세운다. 여기서는 셸만 띄우므로 직접 세운다.
    const stopFocus = installAppStateFocus()

    try {
      await mountShell()
      mockCalls.length = 0

      await act(async () => {
        for (const next of ['inactive', 'background', 'active'] as const) {
          listeners.forEach((listener) => listener(next))
        }
      })

      expect(mockCalls.sort()).toEqual(['check:liveUpdate', 'check:maintenance', 'refresh:gameData', 'resubscribe:notice'])
      expect(mockReturnToWaitingRoom).toHaveBeenCalledTimes(1)
    } finally {
      stopFocus()
      focusManager.setFocused(undefined)
      spy.mockRestore()
      if (currentState !== undefined) Object.defineProperty(AppState, 'currentState', currentState)
    }
  })

})

describe('② 진입점이 무엇을 먼저 하는가', () => {
  // 포트 주입은 저장소·네이티브를 만지는 **어떤 코드보다** 먼저다. 스플래시
  // 붙들기가 그다음인 것은 취향이 아니라 의존이다. 실패 안전 타이머가 `SplashScreenPort` 를 거친다
  //
  it('installPorts() → holdSplashUntilAppReady() → registerRootComponent 순이다', () => {
    const entry = readFileSync(path.join(RN_ROOT, 'index.ts'), 'utf8')
    const order = ['installPorts()', 'holdSplashUntilAppReady()', 'registerRootComponent(App)'].map(
      (call) => entry.indexOf(`\n${call}`),
    )

    expect(order.every((index) => index > 0)).toBe(true)
    expect(order).toEqual([...order].sort((a, b) => a - b))
  })

  // 켜자마자 나가는 결산 · 게임 데이터 요청도 서버가 들일 때까지 기다려야 몰림이 펴진다. 묻기 전에 나간 요청은 대기실이 멈추지 못한다.
  // 서버에 묻는 것이라 포트 주입 뒤다. OS 가 백그라운드에서 띄운 실행은 묻지 않게 지금 앱 상태를 넘긴다.
  it('포트 주입 뒤, 결산 · 게임 데이터보다 먼저 서버 대기실에 묻는다', () => {
    const entry = readFileSync(path.join(RN_ROOT, 'index.ts'), 'utf8')
    const order = [
      'installPorts()',
      "startWaitingRoom(currentAppState() !== 'background', async () => (await readOpeningNotice()) !== null)",
      'startSettlementRecheck()',
      'loadGameData()',
    ].map((call) => entry.indexOf(`\n${call}`))

    expect(order.every((index) => index > 0)).toBe(true)
    expect(order).toEqual([...order].sort((a, b) => a - b))
  })

  // 기록과 상관없는 화면에서 돌아오면 대기실 묻기와 스케줄 회차를 미룬다. 미룬 일을 하는 규칙을 걸지 않으면 끝내 하지 않는다.
  it('화면 종류에 따라 미룬 일을 하는 규칙을 건다', () => {
    const entry = readFileSync(path.join(RN_ROOT, 'index.ts'), 'utf8')

    expect(entry).toContain('\nstartScreenKindRules()\n')
  })
})

describe('③ OTA 배선. live-update 스토어를 import 할 수 있고 업데이트 모달이 마운트돼 있다', () => {
  /** 앱의 **제품 소스** 전부(테스트·스냅샷 제외). */
  const sources = ((): string[] => {
    const walk = (dir: string): string[] =>
      readdirSync(dir).flatMap((entry) => {
        const full = path.join(dir, entry)
        if (statSync(full).isDirectory()) {
          return entry === '__tests__' || entry === '__snapshots__' ? [] : walk(full)
        }
        return /\.tsx?$/.test(entry) ? [full] : []
      })

    return [
      path.join(RN_ROOT, 'App.tsx'),
      path.join(RN_ROOT, 'index.ts'),
      ...walk(path.join(RN_ROOT, 'src')),
    ]
  })()

  const relative = (file: string): string => path.relative(RN_ROOT, file)

  // 스토어가 **Vite 전용 API**(`import.meta`)를 쓰면 RN 은 **import 하는 것만으로 죽는다**. 그때 실패해야 하는
  // 자리는 이 모듈을 쓰는 화면 하나가 아니라 여기다.
  it('live-update 스토어에 `import.meta` 가 없다', () => {
    const store = readFileSync(
      path.join(RN_ROOT, '..', '..', 'packages', 'core', 'features', 'live-update', 'store.ts'),
      'utf8',
    )

    // 주석에서 그 이름을 **설명**하는 것은 막지 않는다(이 저장소는 왜 없앴는지를 코드 옆에 적는다).
    const codeLines = store.split('\n').filter((line) => !line.trimStart().startsWith('//'))

    expect(codeLines.filter((line) => line.includes('import.meta'))).toEqual([])
  })

  // 배선이 실제로 있는가. 없으면 모달은 **그릴 줄은 알지만 아무것도 안 뜨는** 상태로 조용히
  // 되돌아간다(그 상태가 정상처럼 보이는 것이 원래 이 describe 가 걱정하던 것이다).
  // 두 자리다. 잠금이 풀린 뒤는 내비게이션 안, 잠긴 동안은 셸의 잠금 화면 위다.
  it('`UpdatePromptModal` 이 마운트돼 있다', () => {
    const importers = sources.filter((file) =>
      /from '[^']*UpdatePromptModal'/.test(readFileSync(file, 'utf8')),
    )

    expect(importers.map(relative).sort()).toEqual(['src/app/AppShell.tsx', 'src/navigation/AppNavigation.tsx'])
  })

})
