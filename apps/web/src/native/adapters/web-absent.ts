import type {
  AdsPort,
  BackGesturePort,
  BackgroundTaskPort,
  HapticsPort,
  KeyboardPort,
  LiveUpdatePort,
  NotificationsPort,
  PushPort,
  ScreenCornersPort,
  SplashScreenPort,
  StatusBarPort,
  StoreReviewPort,
  SystemBarsPort,
} from '@maple-routine/core/native/ports'

/**
 * 브라우저에 없는 기능의 포트. 부르면 아무 일도 하지 않는다.
 *
 * 포트를 비워 두면 core 가 그 기능을 부를 때 던진다. 웹에 그 기능이 없다는 것을 core 가 묻는 자리(`isSupported` · 권한)는 없다고
 * 답한다.
 */
const nothing = async (): Promise<void> => {}
const noUnsubscribe = (): void => {}

export const webAdsPort: AdsPort = {
  initialize: nothing,
  prepareInterstitial: async () => false,
  showInterstitial: async () => false,
}

export const webBackGesturePort: BackGesturePort = {
  setEnabled: nothing,
  moveToBackground: nothing,
  addListeners: async () => noUnsubscribe,
}

export const webBackgroundTaskPort: BackgroundTaskPort = {
  register: nothing,
  unregister: nothing,
}

export const webHapticsPort: HapticsPort = {
  tap: nothing,
  select: nothing,
}

export const webKeyboardPort: KeyboardPort = {
  addVisibilityListener: async () => noUnsubscribe,
  addHeightListener: async () => noUnsubscribe,
}

/** 웹은 늘 서버의 최신 파일을 받아 받을 업데이트가 없다 */
export const webLiveUpdatePort: LiveUpdatePort = {
  isSupported: () => false,
  notifyAppReady: nothing,
  getCurrentVersion: async () => null,
  getChannel: () => 'web',
  check: async () => ({ kind: 'unsupported' }),
  download: async () => {
    throw new Error('웹은 업데이트를 받지 않습니다')
  },
  apply: async () => {
    throw new Error('웹은 업데이트를 적용하지 않습니다')
  },
  getNetworkType: async () => 'unknown',
  openStore: noUnsubscribe,
}

/** 웹 푸시를 정할 때까지 알림 권한이 없는 것으로 답한다. 권한이 없으면 core 는 예약하지 않는다 */
export const webNotificationsPort: NotificationsPort = {
  requestPermission: async () => false,
  hasPermission: async () => false,
  schedule: nothing,
  cancel: nothing,
  getPendingCount: async () => 0,
  addPressListener: () => noUnsubscribe,
  getInitialPress: async () => null,
  getExactAlarmSetting: async () => 'unsupported',
  openExactAlarmSettings: nothing,
}

export const webPushPort: PushPort = {
  subscribe: nothing,
  unsubscribe: nothing,
  addMessageListener: () => noUnsubscribe,
  addOpenedListener: () => noUnsubscribe,
  getInitialNotification: async () => null,
}

/** 브라우저는 화면 모서리를 알려 주지 않는다 */
export const webScreenCornersPort: ScreenCornersPort = {
  radius: () => null,
}

export const webSplashScreenPort: SplashScreenPort = {
  hide: nothing,
  show: nothing,
}

export const webStatusBarPort: StatusBarPort = {
  setStyle: nothing,
}

export const webStoreReviewPort: StoreReviewPort = {
  request: nothing,
}

export const webSystemBarsPort: SystemBarsPort = {
  setNavigationBarStyle: nothing,
  refreshSafeAreaInsets: nothing,
  isButtonNavigation: () => false,
  addButtonNavigationListener: () => noUnsubscribe,
}
