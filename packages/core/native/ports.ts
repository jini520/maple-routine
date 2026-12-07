/**
 * 네이티브 포트. `native/*` 가 플랫폼 플러그인 대신 이 인터페이스에만 의존한다.
 *
 * 어댑터가 플랫폼 플러그인을 직접 import 하면 어댑터를 프레임워크 없는 패키지로 옮길 수 없다.
 * 여기서 뒤집는 것이 그 방향 하나뿐이고, 밖으로 나가는 `native/*` 함수 시그니처는 안 바뀐다.
 *
 * 포트는 플랫폼을 모른다. 어댑터가 그 판정을 든다. 이 인터페이스를 부르는 쪽이 아는 것은
 * 부르면 알아서 된다 뿐이고, 그래서 `isSupported()`·`prepareInterstitial(): boolean` 처럼
 * 결과로 능력을 말하는 자리는 있어도 지금 어느 플랫폼인가로 동작을 가르는 자리는 없다. 플랫폼 이름은
 * 서버에 보내는 앱 신원(`AppInfoPort`)에만 있다.
 *
 * 포트 구현은 앱이 부팅 시 주입한다. 주입 전에 네이티브를 건드리면 조용히 넘어가지 않고
 * 던진다. no-op 으로 두면 이 플랫폼엔 그 기능이 없다 와 포트가 없다 가 구분되지 않아, 스플래시가
 * 안 걷히거나 광고가 안 뜨는 것이 정상 동작처럼 보인다.
 */

import type { Platform } from '../types/auth'

/**
 * OS 라이트/다크 설정 (2026-07-14).
 *
 * 저장된 테마가 없을 때의 **1회성 판정**에만 쓴다. 실행 중 OS 설정 변경을 실시간으로 따라가지
 * 않는다(범위 밖). 그래서 구독 API를 두지 않았다: 부를 곳이 없는 인터페이스는 구현마다 죽은
 * 코드가 된다. 필요해지는 날 추가하면 된다.
 */
export interface ColorSchemePort {
  get(): 'light' | 'dark'
}

/**
 * 전면광고.
 *
 * 광고 단위 ID·테스트 광고 판정은 `native/ads.ts` 의 순수 함수가 갖고 있고 어댑터가 그것을 쓴다.
 * 이 프로젝트에서 가장 비싼 실수(실 ID로 자기 광고 클릭)를 막는 것이 그 게이트뿐이라 플랫폼
 * 구현마다 다시 쓰이면 안 된다.
 */
export interface AdsPort {
  /** SDK 초기화. 광고를 쓸 수 없는 환경이면 아무것도 하지 않는다. */
  initialize(): Promise<void>
  /**
   * 다음 전면광고를 미리 받아두는 예열. **준비됐으면 `true`**. 광고를 쓸 수 없는 환경이면 던지지 않고
   * `false` 다. 플러그인이 "로드됐는지" 묻는 API를 주지 않아 그 상태는 호출부가 들고 있는다.
   */
  prepareInterstitial(): Promise<boolean>
  /** 준비된 광고 표시. **실제로 떴으면 `true`**(안 떴는데 기록하면 30분간 광고가 죽는다). */
  showInterstitial(): Promise<boolean>
}

/**
 * 스플래시.
 *
 * 이 포트가 다루는 것은 화면을 덮는다·되돌린다 이지 플러그인 호출이 아니다.
 */
export interface SplashScreenPort {
  /** 덮개를 전부 걷는 해제. 리로드가 실패해 남은 커버까지 포함해서다. */
  hide(): Promise<void>
  /** 리로드 직전에 화면을 덮는 덮개. 덮을 것이 없는 환경이면 아무것도 하지 않는다. */
  show(): Promise<void>
}

/** 상태바 글리프 명암. */
export interface StatusBarPort {
  setStyle(isDarkTheme: boolean): Promise<void>
}

/** 하단 시스템 내비게이션 바와 안전영역 인셋. */
export interface SystemBarsPort {
  setNavigationBarStyle(isDarkTheme: boolean): Promise<void>
  refreshSafeAreaInsets(): Promise<void>
  /** 아래에 3버튼 내비게이션 바가 있는가. 제스처 내비게이션과 iOS 는 거짓. 인셋 크기로는 둘을 못 가른다 */
  isButtonNavigation(): boolean
  /** 위 값이 바뀌면 부를 함수. 돌려준 함수로 뗀다 */
  addButtonNavigationListener(listener: () => void): () => void
}

/**
 * 손끝에 내는 짧은 두드림.
 *
 * 부르는 쪽이 아는 것은 **무슨 일이 일어났는가**이고, 그것을 어느 API 로 내는지는 어댑터가
 * 든다. 두 플랫폼이 서로 다른 자리를 쓰는데(안드로이드의 `impactAsync`·`selectionAsync` 는
 * `Vibrator` 로 흉내 낸 것이라 시스템 촉각 설정을 무시한다) 그 갈림이 호출부로 새어 나오면
 * 화면마다 다시 갈린다.
 *
 * **세기를 고르는 인자가 없다.** 고를 수 있게 두면 자리마다 다른 세기가 붙어 앱 전체의 촉감이
 * 갈린다. 메서드가 둘인 것은 세기가 둘이어서가 아니라 **일어난 일이 둘**이어서다.
 */
export interface HapticsPort {
  /** 눌러서 어딘가로 갔다. 진동 장치가 없거나 시스템이 껐으면 거절한다(호출부가 삼킨다). */
  tap(): Promise<void>
  /** 고른 값이 바뀌었다. 세그먼트 셋만 부른다. 거절하는 조건은 `tap` 과 같다. */
  select(): Promise<void>
}

/**
 * OS 의 앱 안 리뷰 팝업.
 *
 * 띄웠는지는 돌려받지 못한다. OS 가 할당량에 따라 조용히 무시하고, 리뷰를 썼는지도 알려 주지 않는다.
 */
export interface StoreReviewPort {
  /** 이 기기에서 쓸 수 없으면 아무것도 하지 않는다. */
  request(): Promise<void>
}

/**
 * 클립보드.
 *
 * 복사를 OS 가 스스로 알리는 기기인지는 능력으로 답한다. 그런 기기에서 앱이 또 알리면 한 번 누른 것이 두 번 알려진다.
 */
export interface ClipboardPort {
  /** OS 가 거절하면 던진다. */
  setText(text: string): Promise<void>
  /** 값이 들어가면 OS 가 스스로 복사 알림을 띄우는 기기인지. */
  announcesCopy(): boolean
}

export interface KeyboardPort {
  /** 키보드 표시 여부 구독. 해제 함수를 돌려준다. 키보드가 없는 환경이면 no-op 해제 함수. */
  addVisibilityListener(onChange: (visible: boolean) => void): Promise<() => void>
  /** 키보드가 뜰 때마다 그 높이(dp · pt) 구독. 해제 함수를 돌려준다. */
  addHeightListener(onHeight: (heightPx: number) => void): Promise<() => void>
}

export interface LocalNotificationRequest {
  id: number
  title: string
  body: string
  scheduleAt: Date
  /** 안드로이드 채널. 없으면 옛 채널 `default` */
  channel?: 'party' | 'schedule'
  /** 탭했을 때 돌려받는 값. 어느 알림인지 다시 찾는 열쇠 */
  data?: NotificationData
  /** 안드로이드에서 정확한 알람으로 예약하는가. 권한 없이 참이면 notifee 가 에러 없이 예약을 건너뛴다 */
  exact: boolean
}

/** 안드로이드 정확한 알람 권한(`알람 및 리마인더`). `unsupported` 는 권한 없이 정한 시각에 울리는 기기(iOS · 안드로이드 12 미만) */
export type ExactAlarmSetting = 'enabled' | 'disabled' | 'unsupported'

/** 로컬 알림이 실어 나르는 값. 문자열만 싣는다 */
export type NotificationData = Record<string, string>

export interface NotificationsPort {
  requestPermission(): Promise<boolean>
  hasPermission(): Promise<boolean>
  schedule(request: LocalNotificationRequest): Promise<void>
  cancel(id: number): Promise<void>
  getPendingCount(): Promise<number>
  /** 로컬 알림을 눌렀을 때(앱이 앞 · 배경). 해제 함수를 돌려준다 */
  addPressListener(handler: (data: NotificationData) => void): () => void
  /** 죽어 있던 앱을 로컬 알림 탭으로 열었으면 그 `data`. 아니면 `null` */
  getInitialPress(): Promise<NotificationData | null>
  getExactAlarmSetting(): Promise<ExactAlarmSetting>
  /** 이 앱의 `알람 및 리마인더` 권한 화면을 연다 */
  openExactAlarmSettings(): Promise<void>
}

/**
 * 원격 푸시의 토픽 구독. **여기 있는 것이 둘뿐인 것이 이 포트의 설계다.**
 *
 * 무엇을 언제 왜 보낼지는 서버가 정하고 앱은 어느 토픽을 듣는지만 안다. 등록 토큰은 다루지
 * 않는다. 토큰을 서버에 올리는 순간 사용자 식별자 저장소가 생기고 만료 정리와 개인정보 분류가
 * 따라오는데, 지금 보내려는 알림 중 사람을 가려 보내야 하는 것이 없다.
 *
 * 권한은 여기 없다. `NotificationsPort.requestPermission` 이 든다. OS 가 보는 알림 권한이 로컬과
 * 원격을 안 가리는 하나라, 두 자리에서 물으면 같은 팝업이 두 번 뜬다.
 */
export interface PushPort {
  subscribe(topic: string): Promise<void>
  unsubscribe(topic: string): Promise<void>
  /**
   * 앱이 **앞에 있을 때** 도착한 메시지. 해제 함수를 돌려준다.
   *
   * 이 자리가 따로 있는 이유. FCM 은 포그라운드에서 알림을 OS 에 안 넘기고 JS 로만 준다.
   * 여기서 안 받으면 앱을 켜 둔 채로 온 공지가 통째로 사라진다.
   */
  addMessageListener(handler: (data: PushData) => void): () => void
  /** 알림을 **탭해서** 앱이 앞으로 나왔을 때. 해제 함수를 돌려준다. */
  addOpenedListener(handler: (data: PushData) => void): () => void
  /**
   * **죽어 있던 앱**을 알림 탭으로 연 경우 그 알림. 아니면 `null`.
   *
   * 한 번만 답한다. 이미 소비한 뒤에는 `null` 이다. 그래서 부팅 흐름에서 딱 한 번 읽어야 하고,
   * 두 곳에서 읽으면 뒤에 읽는 쪽이 빈손이 된다.
   */
  getInitialNotification(): Promise<PushData | null>
}

/** 푸시가 실어 오는 `data`. FCM 이 값을 전부 문자열로만 받는다. */
export type PushData = Record<string, string>

/**
 * 앱이 닫힌 채 OS 가 주기적으로 깨워 주는 백그라운드 태스크. 무엇을 할지는 `index.ts` 최상위에서 어댑터에 정의해 두고,
 * 여기는 돌릴지 말지만 든다. 때는 OS 가 정하고 간격은 하한이다.
 */
export interface BackgroundTaskPort {
  register(minimumIntervalMinutes: number): Promise<void>
  unregister(): Promise<void>
}

export interface BackProgressEvent {
  /** 0~1. 시스템이 계산한 제스처 진행률. */
  progress: number
  /** 제스처가 시작된 가장자리. */
  edge: 'left' | 'right'
}

export interface BackGestureHandlers {
  /** 제스처가 시작됐다(제스처 내비에서만). */
  onStarted?: (event: BackProgressEvent) => void
  /** 손가락이 움직였다(제스처 내비에서만). */
  onProgress?: (event: BackProgressEvent) => void
  /** 뒤로가기가 확정됐다. **3버튼에서는 이것만 온다.** */
  onInvoked: () => void
  /** 제스처가 취소됐다(제스처 내비에서만). */
  onCancelled?: () => void
}

/** 시스템 뒤로가기. */
export interface BackGesturePort {
  setEnabled(enabled: boolean): Promise<void>
  moveToBackground(): Promise<void>
  /** 리스너를 붙이는 구독. 해제 함수를 돌려준다. 시스템 뒤로가기가 없는 환경이면 no-op 해제 함수. */
  addListeners(handlers: BackGestureHandlers): Promise<() => void>
}

export type NetworkType = 'wifi' | 'cellular' | 'none' | 'unknown'

/**
 * 확인 한 번의 결과. **프로토콜과 무관한 **앱이 무엇을 할 수 있나** 의 분류**다.
 *
 * @capgo 와 `expo-updates` 는 매니페스트 형식도 다운로드 단위도 다르지만 이 다섯 결과는 같다.
 * 그래서 이 타입은 포트와 함께 남고, 두 어댑터가 각자의 프로토콜을 여기로 번역한다.
 */
export type LiveUpdateCheckResult =
  | { kind: 'unsupported' } // web·개발 서버 등 라이브 업데이트 런타임이 없는 환경
  | { kind: 'error' } // 매니페스트 조회·파싱 실패
  | { kind: 'up-to-date' } // 최신
  /**
   * 새 버전은 있는데 **라이브로 못 받는다**. 네이티브가 낮아 스토어를 거쳐야 한다.
   *
   * `expo-updates` 에서는 프로토콜이 이것을 **204(업데이트 없음)로 삼킨다.** 그래서 RN 어댑터는
   * 확인이 최신 으로 떨어졌을 때 한 번 더 물어 이 결과를 되살린다.
   * 삼켜진 채로 두면 사용자에게 *"최신 버전입니다"* 라는 **거짓**이 보인다.
   */
  /**
   * `minNativeVersion` 은 선택이다. `expo-updates` 의 `runtimeVersion` 은 fingerprint 해시라
   * 사용자에게 보여 줄 이름이 아니다. 그래서 이 값을 비우고 모달은 그 줄을 안 그린다. 없는
   * 숫자를 지어내지 않는다.
   */
  | { kind: 'store-required'; version: string; minNativeVersion?: string }
  /** 라이브로 받을 수 있다. `highlights` 는 받기 전 모달의 자세히 보기가 펼친다. */
  | { kind: 'update-available'; version: string; size: number; highlights?: string[] }

/**
 * Live Update (OTA).
 *
 * 경계는 프로토콜이 아니라 행위다. 이 인터페이스가 @capgo 의 모양을 그대로 드러내면
 * (`httpGet`·`download({url, checksum})`·`applyBundle(id)`) `expo-updates` 에 짝이 없다.
 * 주소·체크섬·번들 id 를 런타임이 자기 안에서 다루고 우리에게 안 보여준다.
 *
 * 그래서 포트가 말하는 것을 무엇을 하는가(확인·받기·적용)로 좁혔다. 갈리는 것은 그 아래다.
 *
 * | 여기 남는 것 | 어댑터로 간 것 |
 * |---|---|
 * | 상태 14개 · 셀룰러 확인 · 12초 타임아웃 · 완료 안내 판정 | 매니페스트 형식 · 버전 비교 · 채널 |
 *
 * 프로토콜이 바뀌어도 사용자가 보는 것은 안 바뀐다는 것이 이 경계의 목적이다.
 */
export interface LiveUpdatePort {
  /**
   * 이 실행 환경에 라이브 업데이트 런타임이 있는가(개발 서버에는 없다).
   *
   * 동기인 것이 중요하다. 확인을 시작하기 **전에** 판정해야 지원하지 않는 환경에서 네트워크
   * 요청이 나가지 않는다.
   */
  isSupported(): boolean
  notifyAppReady(): Promise<void>
  /** 지금 도는 번들의 **사용자 표시 버전**(`1.0.6`). 런타임이 없으면 `null`. */
  getCurrentVersion(): Promise<string | null>
  /**
   * 빌드 시점에 고정된 채널 표시값(관찰용 UI).
   *
   * 어댑터가 갖는 것은 그것이 빌드 시점 값이기 때문이다. core 에서 `import.meta.env` 를 읽는
   * 한 줄은 RN 에서 모듈을 평가하는 순간 죽는다.
   */
  getChannel(): string
  /** 확인. 매니페스트 조회·파싱·버전 비교까지 **어댑터가** 끝낸다. */
  check(): Promise<LiveUpdateCheckResult>
  /** 사용자 동의 후의 다운로드. 진행률은 0~100 으로 흘린다. */
  download(onProgress: (percent: number) => void): Promise<void>
  /**
   * 받아둔 번들로 갈아끼우는 리로드. **이후 코드는 실행되지 않는다.**
   *
   * 앞뒤 순서(커넥션 닫기 → 모달 닫기 → 커버 → 이 호출)는 여전히 `native/live-update.ts` 한 함수가 통째로
   * 소유한다. 그 순서가 곧 그 결정이라 두 곳으로 나누지 않는다.
   */
  apply(): Promise<void>
  getNetworkType(): Promise<NetworkType>
  /** 스토어 업데이트가 필요할 때 여는 스토어. */
  openStore(): void
}

/** 앱 안 창의 상단 막대 색과 버튼 색. 안드로이드는 `expo-web-browser` 가 상단 막대에 칠하지 않는다. */
export interface BrowserColors {
  toolbarColor: string
  controlsColor: string
}

/**
 * 앱 안에서 웹 문서를 여는 창.
 *
 * 시스템 브라우저를 여는 길(`Linking.openURL`)은 포트가 아니라 화면이 직접 부른다. 그쪽은 RN 이
 * 기본으로 들고 있어 어댑터가 감쌀 플랫폼 플러그인이 없다.
 */
export interface BrowserPort {
  /** 주소를 앱 안 창으로 연다. 닫힐 때까지 기다린다. 못 열면 거절한다. */
  open(url: string, colors: BrowserColors): Promise<void>
  /**
   * 로그인용 인증 창. `redirectUrl` 로 돌아온 주소를 돌려주고, 돌아오지 않고 닫히면 `null`.
   *
   * 콜백 주소가 이 세션에만 돌아오는 창이라 `open` 과 따로 둔다.
   */
  openAuthSession(url: string, redirectUrl: string): Promise<string | null>
}

/** 화면 모서리 반경(pt). 바텀시트가 아래 모서리를 화면 곡률과 동심원으로 맞출 때 읽는다. 모르면 `null`, 각진 화면은 0 */
export interface ScreenCornersPort {
  radius(): number | null
}

/** 기록 id 로 쓰는 uuid(v4). Hermes 에 `crypto.randomUUID` 가 없어 네이티브 모듈이 만든다 */
export interface UuidPort {
  random(): string
}

/**
 * 실행 중인 앱의 신원. 서버에 보내는 플랫폼 이름과 앱 버전이다. 플랫폼으로 동작을 가르는 데 쓰지 않는다.
 *
 * 버전은 앱 `package.json` 의 `version`(OTA 버전)이다. core 는 앱의 파일을 가져올 수 없어 앱이 넣는다.
 */
export interface AppInfoPort {
  platform(): Platform
  version(): string
}

/** 앱이 앞에 있는지. RN `AppState` 의 값 이름을 그대로 쓴다. */
export type AppStateName = 'active' | 'background' | 'inactive' | 'unknown' | 'extension'

/** 앱이 앞뒤로 오가는 것. 지금 상태와, 바뀔 때마다 부르는 구독이다. */
export interface AppStatePort {
  current(): AppStateName
  /** 돌려준 함수로 구독을 끊는다 */
  subscribe(listener: (next: AppStateName) => void): () => void
}

/**
 * 떠 있는 네이티브 모달을 닫고 다시 여는 일. iOS 는 모달이 떠 있으면 앱을 다시 띄우거나 알림창을 열 수 없어
 * 그 앞에서 먼저 닫는다. 어느 모달이 떠 있는지는 화면 쪽(앱)이 든다.
 */
export interface ModalGatePort {
  /** 떠 있는 모달을 모두 닫고 닫힐 때까지 기다린다 */
  close(): Promise<void>
  /** `close` 로 닫은 모달을 다시 연다 */
  reopen(): void
}

/** 몸체를 조각으로 읽는 응답. `ReadableStream` 에서 쓰는 만큼만 적었다. */
export interface StreamingResponse {
  ok: boolean
  status: number
  body: { getReader(): { read(): Promise<{ done: boolean; value?: Uint8Array }> } } | null
}

/** 응답 몸체를 스트림으로 받는 `fetch`. RN 의 `fetch` 는 몸체를 다 받은 뒤에 주어서 따로 둔다. */
export interface StreamingFetchPort {
  fetch(
    url: string,
    init: { method: string; headers: Record<string, string>; body: string; signal: AbortSignal },
  ): Promise<StreamingResponse>
}

/**
 * 포트 하나의 보관함. `storage/ports.ts` 와 같은 계약이다. 주입 전 접근은 던지고, 테스트는
 * 되돌릴 수 있다. 포트가 여럿이라 그 계약을 포트마다 손으로 베끼는 대신 한 곳에 두었다.
 */
export function createPortSlot<T>(name: string): {
  set: (port: T) => void
  get: () => T
  clear: () => void
} {
  let port: T | null = null
  return {
    set: (next: T) => {
      port = next
    },
    get: () => {
      if (port === null) {
        throw new Error(
          `${name}가 주입되지 않았습니다. 네이티브 API를 쓰기 전에 set${name}()를 부르세요.`,
        )
      }
      return port
    },
    clear: () => {
      port = null
    },
  }
}

const colorSchemeSlot = createPortSlot<ColorSchemePort>('ColorSchemePort')
const adsSlot = createPortSlot<AdsPort>('AdsPort')
const splashScreenSlot = createPortSlot<SplashScreenPort>('SplashScreenPort')
const statusBarSlot = createPortSlot<StatusBarPort>('StatusBarPort')
const systemBarsSlot = createPortSlot<SystemBarsPort>('SystemBarsPort')
const hapticsSlot = createPortSlot<HapticsPort>('HapticsPort')
const storeReviewSlot = createPortSlot<StoreReviewPort>('StoreReviewPort')
const clipboardSlot = createPortSlot<ClipboardPort>('ClipboardPort')
const keyboardSlot = createPortSlot<KeyboardPort>('KeyboardPort')
const notificationsSlot = createPortSlot<NotificationsPort>('NotificationsPort')
const pushSlot = createPortSlot<PushPort>('PushPort')
const backGestureSlot = createPortSlot<BackGesturePort>('BackGesturePort')
const liveUpdateSlot = createPortSlot<LiveUpdatePort>('LiveUpdatePort')
const browserSlot = createPortSlot<BrowserPort>('BrowserPort')
const uuidSlot = createPortSlot<UuidPort>('UuidPort')
const screenCornersSlot = createPortSlot<ScreenCornersPort>('ScreenCornersPort')
const backgroundTaskSlot = createPortSlot<BackgroundTaskPort>('BackgroundTaskPort')
const appInfoSlot = createPortSlot<AppInfoPort>('AppInfoPort')
const appStateSlot = createPortSlot<AppStatePort>('AppStatePort')
const modalGateSlot = createPortSlot<ModalGatePort>('ModalGatePort')
const streamingFetchSlot = createPortSlot<StreamingFetchPort>('StreamingFetchPort')

export const setColorSchemePort = colorSchemeSlot.set
export const getColorSchemePort = colorSchemeSlot.get

export const setAdsPort = adsSlot.set
export const getAdsPort = adsSlot.get

export const setSplashScreenPort = splashScreenSlot.set
export const getSplashScreenPort = splashScreenSlot.get

export const setStatusBarPort = statusBarSlot.set
export const getStatusBarPort = statusBarSlot.get

export const setSystemBarsPort = systemBarsSlot.set
export const getSystemBarsPort = systemBarsSlot.get

export const setHapticsPort = hapticsSlot.set
export const getHapticsPort = hapticsSlot.get

export const setStoreReviewPort = storeReviewSlot.set
export const getStoreReviewPort = storeReviewSlot.get

export const setClipboardPort = clipboardSlot.set
export const getClipboardPort = clipboardSlot.get

export const setKeyboardPort = keyboardSlot.set
export const getKeyboardPort = keyboardSlot.get

export const setNotificationsPort = notificationsSlot.set
export const getNotificationsPort = notificationsSlot.get

export const setPushPort = pushSlot.set
export const getPushPort = pushSlot.get

export const setBackGesturePort = backGestureSlot.set
export const getBackGesturePort = backGestureSlot.get

export const setLiveUpdatePort = liveUpdateSlot.set
export const getLiveUpdatePort = liveUpdateSlot.get

export const setBrowserPort = browserSlot.set
export const getBrowserPort = browserSlot.get

export const setUuidPort = uuidSlot.set
export const getUuidPort = uuidSlot.get

export const setScreenCornersPort = screenCornersSlot.set
export const getScreenCornersPort = screenCornersSlot.get

export const setBackgroundTaskPort = backgroundTaskSlot.set
export const getBackgroundTaskPort = backgroundTaskSlot.get

export const setAppInfoPort = appInfoSlot.set
export const getAppInfoPort = appInfoSlot.get

export const setAppStatePort = appStateSlot.set
export const getAppStatePort = appStateSlot.get

export const setModalGatePort = modalGateSlot.set
export const getModalGatePort = modalGateSlot.get

export const setStreamingFetchPort = streamingFetchSlot.set
export const getStreamingFetchPort = streamingFetchSlot.get

/** 테스트 전용. 주입된 포트를 전부 비운다(`storage/ports.ts` 의 `__resetStoragePortsForTest` 관례). */
export function __resetNativePortsForTest(): void {
  for (const slot of [
    colorSchemeSlot,
    adsSlot,
    splashScreenSlot,
    statusBarSlot,
    systemBarsSlot,
    hapticsSlot,
    storeReviewSlot,
    clipboardSlot,
    keyboardSlot,
    notificationsSlot,
    pushSlot,
    backGestureSlot,
    liveUpdateSlot,
    browserSlot,
    uuidSlot,
    screenCornersSlot,
    backgroundTaskSlot,
    appInfoSlot,
    appStateSlot,
    modalGateSlot,
    streamingFetchSlot,
  ]) {
    slot.clear()
  }
}
