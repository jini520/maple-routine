import { noticeRejectedSession } from '@maple-routine/core/features/auth/session-rejected'
import { startDeviceConversion } from '@maple-routine/core/features/device-conversion/run'
import { useDropEffectStore } from '@maple-routine/core/features/drop-effect/store'
import { useFigureMotionStore } from '@maple-routine/core/features/figure-motion/store'
import { startGameData } from '@maple-routine/core/features/game-data/sync'
import { loadMesoUnits } from '@maple-routine/core/features/input-card/meso-unit'
import { useDataStartDateStore } from '@maple-routine/core/features/data-start-date/store'
import { useMapleIdNamesStore } from '@maple-routine/core/features/maple-id/names'
import { useOverFrameStore } from '@maple-routine/core/features/over-frame/store'
import { startQueryRuntime } from '@maple-routine/core/features/query/client'
import { startScreenKindRules } from '@maple-routine/core/features/screen-kind/rules'
import { currentAppState } from '@maple-routine/core/native/app-state'
import { startWaitingRoom } from '@maple-routine/core/features/server-waiting-room/store'
import { setManualSaveSync } from '@maple-routine/core/features/manual-save/sync-slot'
import { nexonMaintenanceReporter } from '@maple-routine/core/features/nexon-maintenance/store'
import { serverSyncForManualSave } from '@maple-routine/core/features/server-sync/manual-save-sync'
import { showPendingCacheClearNotice } from '@maple-routine/core/features/settings/cache-data'
import { startSettlementRecheck } from '@maple-routine/core/features/settlement/query'
import { useTrackingModeStore } from '@maple-routine/core/features/tracking-mode/store'
import {
  setAdsPort,
  setAppInfoPort,
  setAppStatePort,
  setBackGesturePort,
  setBackgroundTaskPort,
  setBrowserPort,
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
  setStatusBarPort,
  setStoreReviewPort,
  setStreamingFetchPort,
  setSystemBarsPort,
  setUuidPort,
} from '@maple-routine/core/native/ports'
import { setFriendsStream, setMaintenanceReporter, setNexonProxy } from '@maple-routine/core/nexon/http'
import { streamFriends } from '@maple-routine/core/server/friends-stream'
import { requestNexonViaServer } from '@maple-routine/core/server/nexon-proxy'
import { setSessionRejectedReporter } from '@maple-routine/core/server/session-rejected'
import { setAssetFilesPort, setPreferencesPort, setSqlitePort } from '@maple-routine/core/storage/ports'

import {
  webAdsPort,
  webBackGesturePort,
  webBackgroundTaskPort,
  webHapticsPort,
  webKeyboardPort,
  webLiveUpdatePort,
  webNotificationsPort,
  webPushPort,
  webScreenCornersPort,
  webSplashScreenPort,
  webStatusBarPort,
  webStoreReviewPort,
  webSystemBarsPort,
} from './native/adapters/web-absent'
import { webAppStatePort } from './native/adapters/web-app-state'
import {
  webAppInfoPort,
  webBrowserPort,
  webClipboardPort,
  webColorSchemePort,
  webModalGatePort,
  webStreamingFetchPort,
  webUuidPort,
} from './native/adapters/web-native'
import { webAssetFilesPort } from './storage/adapters/web-asset-files'
import { webPreferencesPort } from './storage/adapters/web-preferences'
import { browserSqlitePort } from './storage/adapters/web-sqlite'

/**
 * core 의 저장소 · 네이티브 포트에 웹 어댑터를 모두 꽂는 일. 저장소를 처음 쓰기 전에 한 번 부른다.
 *
 * 앱의 `installPorts` 와 같이 한 함수에 모은다. 하나라도 빠지면 그 기능만 던지고 나머지는 돌아 늦게 발견되기 때문이다. 브라우저에
 * 없는 기능은 아무 일도 하지 않는 포트(`web-absent.ts`)를 꽂는다.
 *
 * 포트는 아니지만 방향을 뒤집는 것도 여기서 꽂는다. 로그인 자격의 프렌즈 조회는 서버의 스트림으로, 프렌즈 밖 조회는 서버가 대신
 * 부르는 길로 간다. 웹에는 앱의 개발자 키를 두지 않기 때문이다. 점검 응답을 받으면 점검 배너를 세운다.
 */
export function installPorts(): void {
  setPreferencesPort(webPreferencesPort())
  setSqlitePort(browserSqlitePort())
  setAssetFilesPort(webAssetFilesPort)

  setAdsPort(webAdsPort)
  setAppInfoPort(webAppInfoPort)
  setAppStatePort(webAppStatePort())
  setBackGesturePort(webBackGesturePort)
  setBackgroundTaskPort(webBackgroundTaskPort)
  setBrowserPort(webBrowserPort)
  setClipboardPort(webClipboardPort)
  setColorSchemePort(webColorSchemePort)
  setHapticsPort(webHapticsPort)
  setKeyboardPort(webKeyboardPort)
  setLiveUpdatePort(webLiveUpdatePort)
  setModalGatePort(webModalGatePort)
  setNotificationsPort(webNotificationsPort)
  setPushPort(webPushPort)
  setScreenCornersPort(webScreenCornersPort)
  setSplashScreenPort(webSplashScreenPort)
  setStatusBarPort(webStatusBarPort)
  setStoreReviewPort(webStoreReviewPort)
  setStreamingFetchPort(webStreamingFetchPort)
  setSystemBarsPort(webSystemBarsPort)
  setUuidPort(webUuidPort)

  setFriendsStream(streamFriends)
  setNexonProxy(requestNexonViaServer)
  setMaintenanceReporter(nexonMaintenanceReporter)
  // 우리 서버가 세션을 401 로 거절하면 어느 화면에서든 로그인 만료를 알린다.
  setSessionRejectedReporter((session) => void noticeRejectedSession(session))
  // 저장 실행기가 동기화를 직접 가져오면 import 가 한 바퀴 돈다. 거절된 저장 뒤의 받기와 화면 다시 읽기를 이 함수들로 부른다.
  setManualSaveSync(serverSyncForManualSave)
}

/**
 * 게임 데이터 사본을 열고, 없으면 받는 부팅 곁가지. 포트를 꽂은 뒤에 부른다. 결과를 기다리지 않는다.
 *
 * 앱과 같이 기기 변환의 기록 막기를 먼저 건다. 웹은 받기 전 용량을 묻지 않는다. 그림을 내려받지 않아 물을 용량이 없고, OTA 도 없어
 * 기다릴 부팅 확인이 없다. 금액 칸마다 고른 단위도 미리 읽는다. 가격 단계가 열릴 때 동기로 읽기 때문이다.
 *
 * 설정 저장소의 값을 든 스토어도 앱의 부팅처럼 여기서 읽는다. 드롭 연출 켜기 · 스케줄 관리 방법 · 오버 프레임 · 대표 캐릭터 모션 ·
 * 메이플 ID 이름 · 기록 시작일이다. 읽지 않으면 새로 열 때마다 스토어의 처음 값(자동 · 켜짐)으로 그려진다. 지난 방문의 데이터 삭제가 실패했으면
 * 그 토스트도 띄운다. 삭제 뒤 페이지를 새로 읽어 그 자리에서는 알리지 못했기 때문이다.
 */
export function startWebData(): void {
  startDeviceConversion()
  void startGameData(undefined, { askBeforeDownload: false })
  void loadMesoUnits()
  void useDropEffectStore.getState().restoreFromStorage()
  void useTrackingModeStore.getState().restoreFromStorage()
  void useOverFrameStore.getState().restoreFromStorage()
  void useFigureMotionStore.getState().restoreFromStorage()
  void useMapleIdNamesStore.getState().restoreFromStorage()
  void useDataStartDateStore.getState().restoreFromStorage()
  void showPendingCacheClearNotice()
}

let booted = false

/**
 * 브라우저에서 한 번 하는 부팅. 포트를 꽂고, 쿼리 캐시를 탭이 보이는지에 잇고, 게임 데이터를 연다. 두 번째 부름은 아무 일도 하지
 * 않는다.
 *
 * 셸이 첫 렌더에서 부른다. 이펙트에서 부르면 자식 이펙트(공지 받기 등)가 먼저 돌아 꽂히지 않은 포트를 부른다.
 *
 * @example bootWebOnce()
 */
export function bootWebOnce(): void {
  if (booted) return
  booted = true
  installPorts()
  startQueryRuntime()
  // 게임 데이터 받기보다 앞이어야 그 요청도 서버가 들일 때까지 기다린다. 가려진 채 열린 탭은 처음 보일 때 묻는다.
  startWaitingRoom(currentAppState() !== 'background')
  // 기록과 상관없는 페이지에서 미룬 대기실 묻기와 스케줄 회차를 다른 종류의 페이지로 옮겨 갈 때 하게 한다. 걸지 않으면 그 페이지로
  // 바로 연 사용자는 대기실을 거치지 않는다.
  startScreenKindRules()
  // 자정 직후에 연 탭이 받은 `결산 아님` 을 다시 묻는다. 걸지 않으면 탭이 다시 보일 때까지 결산 띠가 서지 않는다.
  startSettlementRecheck()
  startWebData()
}
