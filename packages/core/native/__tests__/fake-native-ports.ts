import {
  setAdsPort,
  setAppInfoPort,
  setAppStatePort,
  setBackgroundTaskPort,
  setBrowserPort,
  setBackGesturePort,
  setClipboardPort,
  setColorSchemePort,
  setHapticsPort,
  setKeyboardPort,
  setLiveUpdatePort,
  setModalGatePort,
  setNotificationsPort,
  setPushPort,
  setScreenCornersPort,
  setSplashScreenPort,
  setStoreReviewPort,
  setStatusBarPort,
  setStreamingFetchPort,
  setSystemBarsPort,
  setUuidPort,
} from '../ports'
import type { SystemBarsPort } from '../ports'

/** 시스템 바 포트의 테스트 기본값. 3버튼 내비게이션 바가 없는 기기다(제스처 내비게이션 · iOS). */
export const noopSystemBarsPort: SystemBarsPort = {
  setNavigationBarStyle: async () => {},
  refreshSafeAreaInsets: async () => {},
  isButtonNavigation: () => false,
  addButtonNavigationListener: () => () => {},
}

/** 3버튼 내비게이션 바가 있는 안드로이드 기기. 되돌릴 때는 `noopSystemBarsPort` 를 다시 꽂는다. */
export const buttonNavigationSystemBarsPort: SystemBarsPort = {
  ...noopSystemBarsPort,
  isButtonNavigation: () => true,
}

/**
 * 네이티브 포트의 테스트 기본값.
 *
 * 포트 역전 전에는 `@capacitor/*` 모듈이 어느 테스트에서나 그냥 import 돼 동작했다. 테스트 환경의
 * 플랫폼이 `web` 이라 모든 어댑터가 no-op 이었기 때문이다. 여기 있는 것이 정확히 그 자리를 메운다:
 * no-op 포트다(광고 없음· 라이브 업데이트 미지원·
 * 네트워크 종류 모름· 리스너 해제는 안전한 빈 함수).
 *
 * 이것이 없으면 앱을 렌더하기만 하는 테스트(부팅 시 스플래시 해제·안전영역 인셋·시스템 뒤로가기)가
 * "포트 미주입" 에러를 던진다. 네이티브 어댑터 자체를 검사하는 테스트는 자기 파일에서 진짜
 * 구현을 다시 주입해 이 기본값을 덮는다.
 */
export function installNoopNativePorts(): void {
  // 테스트에서 링크를 눌러도 아무 창도 안 연다. 실제로 무엇으로 불렸는지는 화면 테스트가
  // 이 모듈을 목으로 바꿔 본다.
  setBrowserPort({ open: async () => {}, openAuthSession: async () => null })

  // 테스트 환경은 node 라 표준 함수로 진짜 uuid 를 만든다. 고정값이면 기록 둘이 같은 id 를 갖는다.
  setUuidPort({ random: () => globalThis.crypto.randomUUID() })

  // 화면 반경을 모른다. 바텀시트는 동심원이 아니라 안전영역 위에 뜨는 기본 모양으로 그려진다.
  setScreenCornersPort({ radius: () => null })

  // `matchMedia` 없는 환경의 폴백과 같다. 테스트 기본 환경은 `node` 라 문서도 미디어 쿼리도 없다.
  setColorSchemePort({ get: () => 'light' })

  // 앱 신원 · 앱 상태 · 모달 닫기의 기본값. 앱의 jest 설정은 이것을 RN 어댑터로 덮어 옮기기 전과 같은 값을 쓴다.
  setAppInfoPort({ platform: () => 'ios', version: () => '0.0.0' })
  setAppStatePort({ current: () => 'active', subscribe: () => () => {} })
  setModalGatePort({ close: async () => {}, reopen: () => {} })

  // 테스트가 서버에 닿지 않게 한다. 스트림을 읽는 테스트는 자기 fetch 를 꽂는다(`friends-stream.spec.ts`).
  setStreamingFetchPort({
    fetch: async () => {
      throw new Error('테스트에서 스트림 fetch 를 꽂지 않았습니다')
    },
  })

  setAdsPort({
    initialize: async () => {},
    prepareInterstitial: async () => false,
    showInterstitial: async () => false,
  })

  setSplashScreenPort({
    hide: async () => {},
    show: async () => {},
  })

  setStatusBarPort({ setStyle: async () => {} })

  setSystemBarsPort(noopSystemBarsPort)

  setKeyboardPort({ addVisibilityListener: async () => () => {}, addHeightListener: async () => () => {} })

  // 두드림은 눈에 안 보이므로 no-op 으로 둔다. 실제로 부르는지는 배선 테스트가 자기 목을
  // 꽂아서 본다(`bar-in-layer-stack.test.tsx`).
  setHapticsPort({ tap: async () => {}, select: async () => {} })

  // 리뷰 팝업은 눈에 안 보이는 OS 창이라 no-op 으로 둔다. 언제 부르는지는 `app-review/request.spec.ts` 가 자기 목으로 본다.
  setStoreReviewPort({ request: async () => {} })

  // 클립보드는 눈에 안 보이므로 넣은 글자를 버린다. 무엇을 넣는지는 화면 테스트가 자기 포트를 꽂아 본다(`ItemSplitScreen.test.tsx`).
  setClipboardPort({ setText: async () => {}, announcesCopy: () => false })

  setNotificationsPort({
    requestPermission: async () => false,
    hasPermission: async () => false,
    schedule: async () => {},
    cancel: async () => {},
    getPendingCount: async () => 0,
    addPressListener: () => () => {},
    getInitialPress: async () => null,
    getExactAlarmSetting: async () => 'enabled',
    openExactAlarmSettings: async () => {},
  })

  // 테스트 환경에는 OS 스케줄러가 없다. 등록 · 해제를 부르는지는 `schedule-alert/__tests__` 가 자기 목으로 본다.
  setBackgroundTaskPort({ register: async () => {}, unregister: async () => {} })

  setPushPort({
    subscribe: async () => {},
    unsubscribe: async () => {},
    addMessageListener: () => () => {},
    addOpenedListener: () => () => {},
    getInitialNotification: async () => null,
  })

  setBackGesturePort({
    setEnabled: async () => {},
    moveToBackground: async () => {},
    addListeners: async () => () => {},
  })

  setLiveUpdatePort({
// 런타임이 없으므로 아래 조회들은 호출부의 가드에 막혀 도달하지 않는다.
    isSupported: () => false,
    notifyAppReady: async () => {},
    getCurrentVersion: async () => '0.0.0',
    getChannel: () => 'production',
    check: async () => ({ kind: 'unsupported' }),
    download: async () => {},
    apply: async () => {},
    getNetworkType: async () => 'unknown',
    openStore: () => {},
  })
}
