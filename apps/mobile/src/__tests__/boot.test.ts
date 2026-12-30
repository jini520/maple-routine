// 부팅 배선. 이 파일이 지키는 것은 셋이다.
//
// 1. **`installPorts` 가 포트를 하나도 빠뜨리지 않는가.** 하나가 빠지면 그 기능만 던지고 나머지는
//    멀쩡히 돌아 발견이 늦다. 그래서 기대 목록을 손으로 적지 않고 **core 가 내보내는 `get*Port`
//    전부**와 대조한다. core 에 포트가 하나 늘면 배선을 고칠 때까지 여기가 빨개진다.
// 2. **주입된 것이 진짜 그 어댑터인가.** `toBe` 로 참조를 본다(어느 세터에 어느 어댑터를 넣었는지가
//    뒤바뀌어도 "던지지 않는다"는 통과한다).
// 3. **아직 매핑되지 않은 것이 조용한 no-op 이 아니라 던지는가**, 그리고 그 메시지가 *왜* 없는지를
//    말하는가. 나중에 업데이트가 안 올 때 원인이 첫 호출에서 드러나야 한다.
//
// 목으로 바꾸는 것은 **네이티브 SDK 진입점뿐**이다. 넷 다 import 시점에 네이티브 모듈을 잡아
// jest 에서는 그냥 던지므로(로컬 Expo 모듈의 `requireNativeModule`, notifee 의 `NotifeeNativeModule`
// 등) 배선을 검사하려면 그 자리를 비켜 줘야 한다. 어댑터 **동작**은 여기서 검사하지 않는다.
// 그건 각 어댑터의 테스트 몫이고, 이 파일이 보는 것은 "어느 슬롯에 무엇이 들어갔는가" 뿐이다.

jest.mock('../../modules/capacitor-storage', () => ({ __esModule: true, default: {} }))

jest.mock('../../modules/app-background', () => ({ __esModule: true, default: {} }))

jest.mock('../../modules/app-system-bars', () => ({ __esModule: true, default: {} }))

jest.mock('@op-engineering/op-sqlite', () => ({
  __esModule: true,
  ANDROID_DATABASE_PATH: '/data/user/0/com.mapleroutine.app/databases/',
  IOS_DOCUMENT_PATH: '/var/mobile/Containers/Data/Application/ABC/Documents',
  open: () => ({}),
}))

// 열거형은 손으로 베끼지 않고 부작용 없는 하위 모듈에서 진짜 값을 끌어온다(`notification-request`
// 가 모듈 평가 시점에 `AndroidImportance`·`TriggerType` 을 읽는다).
jest.mock('@notifee/react-native', () => ({
  __esModule: true,
  default: {},
  ...jest.requireActual('@notifee/react-native/dist/types/NotificationAndroid'),
  ...jest.requireActual('@notifee/react-native/dist/types/Trigger'),
}))

jest.mock('@react-native-firebase/messaging', () => ({
  __esModule: true,
  getMessaging: () => ({}),
  subscribeToTopic: async () => {},
  unsubscribeFromTopic: async () => {},
}))

jest.mock('react-native-google-mobile-ads', () => ({
  __esModule: true,
  default: () => ({ initialize: async () => {} }),
  AdEventType: { LOADED: 'loaded', ERROR: 'error' },
  InterstitialAd: { createForAdRequest: () => ({}) },
}))

// 게임 데이터 표 덮기는 네트워크와 저장소를 만지는 곁가지다. 여기서 보는 것은 배선뿐이라 몸통을 비운다.
jest.mock('@maple-routine/core/features/game-data/sync', () => ({
  __esModule: true,
  startGameData: jest.fn(async () => {}),
}))

const mockCheckOnBoot = jest.fn(async () => {})
jest.mock('@maple-routine/core/features/live-update/store', () => ({
  __esModule: true,
  useLiveUpdateStore: { getState: () => ({ checkOnBoot: mockCheckOnBoot }) },
}))

import * as nativePorts from '@maple-routine/core/native/ports'
import * as storagePorts from '@maple-routine/core/storage/ports'

import { installPorts, loadGameData } from '../boot'
import { manualSaveSync, setManualSaveSync } from '@maple-routine/core/features/manual-save/sync-slot'
import { serverSyncForManualSave } from '@maple-routine/core/features/server-sync/manual-save-sync'
import { startGameData } from '@maple-routine/core/features/game-data/sync'
import { rnBrowserPort } from '../native/adapters/rn-browser'
import { rnUuidPort } from '../native/adapters/rn-uuid'
import { rnLiveUpdatePort } from '../native/adapters/rn-live-update'
import { rnAdsPort } from '../native/adapters/rn-ads'
import { rnBackgroundTaskPort } from '../native/adapters/rn-background-task'
import { rnBackGesturePort } from '../native/adapters/rn-back-gesture'
import { rnClipboardPort } from '../native/adapters/rn-clipboard'
import { rnColorSchemePort } from '../native/adapters/rn-color-scheme'
import { rnHapticsPort } from '../native/adapters/rn-haptics'
import { rnScreenCornersPort } from '../native/adapters/rn-screen-corners'
import { rnKeyboardPort } from '../native/adapters/rn-keyboard'
import { rnNotificationsPort } from '../native/adapters/rn-notifications'
import { rnSplashScreenPort } from '../native/adapters/rn-splash-screen'
import { rnStoreReviewPort } from '../native/adapters/rn-store-review'
import { rnStatusBarPort } from '../native/adapters/rn-status-bar'
import { rnSystemBarsPort } from '../native/adapters/rn-system-bars'
import { rnPushPort } from '../native/adapters/rn-push'
import { rnThemeAppearancePort } from '../native/adapters/rn-theme-appearance'
import { rnAppInfoPort } from '../native/adapters/rn-app-info'
import { rnAppStatePort } from '../native/adapters/rn-app-state'
import { rnModalGatePort } from '../native/adapters/rn-modal-gate'
import { rnStreamingFetchPort } from '../native/adapters/rn-streaming-fetch'
import * as themeAppearancePorts from '../native/theme-appearance-port'
import { rnPreferencesPort } from '../storage/adapters/rn-preferences'
import { rnSqlitePort } from '../storage/adapters/rn-sqlite'
import { rnAssetFilesPort } from '../storage/adapters/rn-asset-files'

/** 배선표. `[core 의 게터 이름, 게터, 들어가야 할 어댑터]`. */
const WIRED: [string, () => unknown, unknown][] = [
  ['getPreferencesPort', storagePorts.getPreferencesPort, rnPreferencesPort],
  ['getSqlitePort', storagePorts.getSqlitePort, rnSqlitePort],
  ['getAssetFilesPort', storagePorts.getAssetFilesPort, rnAssetFilesPort],
  ['getAdsPort', nativePorts.getAdsPort, rnAdsPort],
  ['getColorSchemePort', nativePorts.getColorSchemePort, rnColorSchemePort],
  ['getHapticsPort', nativePorts.getHapticsPort, rnHapticsPort],
  ['getScreenCornersPort', nativePorts.getScreenCornersPort, rnScreenCornersPort],
  ['getKeyboardPort', nativePorts.getKeyboardPort, rnKeyboardPort],
  ['getNotificationsPort', nativePorts.getNotificationsPort, rnNotificationsPort],
  ['getPushPort', nativePorts.getPushPort, rnPushPort],
  ['getSplashScreenPort', nativePorts.getSplashScreenPort, rnSplashScreenPort],
  ['getStatusBarPort', nativePorts.getStatusBarPort, rnStatusBarPort],
  ['getSystemBarsPort', nativePorts.getSystemBarsPort, rnSystemBarsPort],
  ['getThemeAppearancePort', themeAppearancePorts.getThemeAppearancePort, rnThemeAppearancePort],
  ['getBackGesturePort', nativePorts.getBackGesturePort, rnBackGesturePort],
  ['getLiveUpdatePort', nativePorts.getLiveUpdatePort, rnLiveUpdatePort],
  ['getBrowserPort', nativePorts.getBrowserPort, rnBrowserPort],
  ['getUuidPort', nativePorts.getUuidPort, rnUuidPort],
  ['getStoreReviewPort', nativePorts.getStoreReviewPort, rnStoreReviewPort],
  ['getClipboardPort', nativePorts.getClipboardPort, rnClipboardPort],
  ['getBackgroundTaskPort', nativePorts.getBackgroundTaskPort, rnBackgroundTaskPort],
  ['getAppInfoPort', nativePorts.getAppInfoPort, rnAppInfoPort],
  ['getAppStatePort', nativePorts.getAppStatePort, rnAppStatePort],
  ['getModalGatePort', nativePorts.getModalGatePort, rnModalGatePort],
  ['getStreamingFetchPort', nativePorts.getStreamingFetchPort, rnStreamingFetchPort],
]

function resetPorts(): void {
  nativePorts.__resetNativePortsForTest()
  storagePorts.__resetStoragePortsForTest()
  themeAppearancePorts.__resetThemeAppearancePortForTest()
}

beforeEach(resetPorts)
afterEach(resetPorts)

describe('installPorts()', () => {
  // 손으로 적은 목록과 대조하면 core 에 포트가 늘었을 때 이 파일도 같이 잊는다. core 의 export 와 앱에 있는 테마 표면 포트를
  // 진실 원천으로 삼아야 "배선이 전부인가"를 실제로 묻게 된다.
  it('core 와 앱이 내보내는 get*Port 전부가 배선표에 있다', () => {
    const declared = [
      ...Object.keys(nativePorts),
      ...Object.keys(storagePorts),
      ...Object.keys(themeAppearancePorts),
    ].filter((key) => /^get[A-Za-z]+Port$/.test(key))

    expect(declared.length).toBe(25)
    expect([...declared].sort()).toEqual(WIRED.map(([name]) => name).sort())
  })

  it.each(WIRED)('주입 전에는 %s 가 던진다', (_name, getPort) => {
    expect(() => getPort()).toThrow()
  })

  it.each(WIRED)('주입 후 %s 는 던지지 않고 그 어댑터를 준다', (_name, getPort, adapter) => {
    installPorts()

    expect(getPort()).toBe(adapter)
  })

  it('두 번 불러도 같은 결과다(부팅 경로가 여러 번 타도 안전하다)', () => {
    installPorts()
    installPorts()

    for (const [, getPort, adapter] of WIRED) {
      expect(getPort()).toBe(adapter)
    }
  })

  it('리셋하면 다시 던진다(테스트 격리가 실제로 되돌린다)', () => {
    installPorts()
    resetPorts()

    for (const [, getPort] of WIRED) {
      expect(() => getPort()).toThrow()
    }
  })

})

// 이 목록을 떠난 것이 셋이다. `ThemeAppearancePort`·`BackGesturePort`·`SystemBarsPort` 셋 다 이제 실구현이
// 배선되므로 위 `WIRED` 가 그 자리를 본다. 셋 다 **절반씩 갈렸고**(한쪽은 실구현, 다른 쪽은 던지거나
// 의도적 no-op) 그 갈림은 이 파일이 아니라 각 어댑터의 테스트가 본다. 사유가 *"아직 안 했다"* 가
// 아니라서(`rn-back-gesture.test.ts`· `rn-system-bars.test.ts`) 메시지 규약도 다르다.
//
// 그래서 *"3단계 몫"* 으로 남은 포트는 **하나도 없다.** 이 자리에 있던 describe 블록은 지웠다.
// 빈 목록을 돌리는 테스트는 언제나 초록이라 아무것도 지키지 않는다.

// **이 자리에 있던 두 describe 블록을 지웠다**.
//
// `LiveUpdatePort` 가 실구현으로 채워지면서(`rn-live-update.ts`) `not-implemented.ts` 가 비었고,
// 파일째 사라졌다. 그 블록들이 지키던 계약(*"왜 없는지를 말하며 던진다"*)은 **지킬 대상이 없어져서**
// 폐기된 것이지 완화된 것이 아니다. 위 `WIRED` 가 이제 그 자리에 실어댑터가 있음을 본다.
//
// 같은가 이미 적어 둔 판단을 그대로 적용한 것이다: *"빈 목록을 돌리는 테스트는 언제나
// 초록이라 아무것도 지키지 않는다."*

// 포트가 아니라 **부팅 곁가지**다. 게임 데이터 표를 기기 사본과 서버 응답으로 덮는 흐름을 띄우기만 하고
// 결과를 안 기다린다. 기다리면 첫 화면이 네트워크를 기다린다.
// 포트는 아니지만 방향을 뒤집는 것은 같다. 저장 실행기가 동기화를 직접 가져오면 import 가 한 바퀴 돈다.
describe('손으로 적는 저장의 동기화', () => {
  afterEach(() => setManualSaveSync(null))

  it('주입 전에는 던지고, 주입 후에는 동기화의 함수 셋을 준다', () => {
    // 앞 테스트의 `installPorts` 가 꽂은 것을 걷는다.
    setManualSaveSync(null)
    expect(() => manualSaveSync()).toThrow()

    installPorts()

    expect(manualSaveSync()).toBe(serverSyncForManualSave)
  })
})

describe('loadGameData()', () => {
  it('게임 데이터 표 덮기를 띄우고 기다리지 않는다', () => {
    expect(loadGameData()).toBeUndefined()

    expect(startGameData).toHaveBeenCalledTimes(1)
  })

  // 처음 실행인지와 잠근 채인지는 게임 데이터가 사본을 읽어야 안다. 그 값이 OTA 부팅 확인으로 그대로 건너가야 한다.
  it('게임 데이터가 알린 부팅 상황을 OTA 부팅 확인에 넘긴다', async () => {
    loadGameData()
    const onBoot = jest.mocked(startGameData).mock.calls.at(-1)?.[0]
    await onBoot?.({ locked: true, firstRun: true })

    expect(mockCheckOnBoot).toHaveBeenCalledWith({ locked: true, firstRun: true })
  })
})
