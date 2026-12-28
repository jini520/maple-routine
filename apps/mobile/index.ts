import { registerRootComponent } from 'expo'
import { getMessaging, setBackgroundMessageHandler } from '@react-native-firebase/messaging'
import notifee from '@notifee/react-native'

import App from './App'
import { installPorts, loadGameData } from './src/boot'
import { startQueryRuntime } from '@maple-routine/core/features/query/client'
import { startSettlementRecheck } from '@maple-routine/core/features/settlement/query'
import { startScreenKindRules } from '@maple-routine/core/features/screen-kind/rules'
import { startWaitingRoom } from '@maple-routine/core/features/server-waiting-room/store'
import { readOpeningNotice } from '@maple-routine/core/features/notice/opening-notice'
import { currentAppState } from '@maple-routine/core/native/app-state'
import { holdSplashUntilAppReady } from './src/boot-splash'
import { handleBackgroundNotificationEvent } from './src/native/adapters/rn-notifications'
import { defineBackgroundRefreshTask } from './src/native/adapters/rn-background-task'
import { runBackgroundRefresh } from '@maple-routine/core/features/schedule-alert/background-refresh'

// 포트 주입은 **저장소 · 네이티브를 건드리는 어떤 코드보다 먼저** 와야 한다. 주입 전 접근은 조용히
// 넘어가지 않고 던지므로, 순서가 틀리면 무음 실패가 아니라 에러로 드러난다.
//
// `App` 모듈 자체는 import 로 이미 평가됐지만 포트를 만지는 것은 **렌더 시점**이고, 그 렌더는
// registerRootComponent 이 등록만 한 뒤 번들 평가가 끝나야 온다. 그래도 호출을 등록 앞에 두어
// "렌더보다 먼저"가 코드 순서로 읽히게 한다.
installPorts()

// 앱 복귀와 KST 자정을 쿼리 캐시에 잇는다. 포트 주입 뒤, 첫 렌더 전이다.
startQueryRuntime()

// 서버가 바쁜지 묻는다. 답이 올 때까지 우리 서버로 가는 요청이 기다린다. 켜자마자 나가는 결산 · 게임 데이터 요청보다 앞이어야
// 그 요청도 차례를 기다린다. 서버에 묻는 것이라 포트 주입 뒤다. OS 가 백그라운드에서 띄운 실행은 묻지 않고 처음 앞으로 나올 때 묻는다.
// 공지 알림으로 열렸으면 공지부터 보이고 공지를 떠날 때 묻는다.
startWaitingRoom(currentAppState() !== 'background', async () => (await readOpeningNotice()) !== null)

// 기록과 상관없는 화면(공지 · 시세 · 계산기 · 기기 설정)에서 돌아와 미룬 대기실 묻기와 스케줄 회차를, 다른 종류의 화면으로 옮겨 갈 때
// 하게 한다. 걸지 않으면 그 화면에서 돌아온 사용자는 대기실을 거치지 않고, 건너뛴 회차도 받지 않는다.
startScreenKindRules()

// 0시 ~ 2시에 결산 중이라는 답이 없으면 포그라운드 동안 1분마다 다시 묻는다. 0시 직후 받은 결산 아님을 다음 복귀까지
// 들고 있으면 결산 안내 줄이 안 서고, 회차가 결산 중인 어제를 모든 캐릭터에 묻는다.
startSettlementRecheck()

// 게임 데이터 사본을 읽고, 없으면 잠금 화면 뒤에서 서버에서 받는다. 포트 주입 **뒤**여야 한다. 기기 사본을
// SQLite 에서 읽기 때문이다. 결과는 안 기다린다. 다 받기 전에는 화면이 잠금 화면을 그린다. 1.1.0 기기 변환의 기록 표
// 막기도 여기서 걸어서, 기록 표를 건드리는 어떤 부팅 단계보다 앞이어야 한다.
loadGameData()

// 스플래시를 **첫 렌더까지 붙들고**, 그 렌더가 끝내 오지 않으면 8초 뒤 트리 밖에서 내린다
// (근거는 `boot-splash.ts`). 포트 주입 **뒤**여야 한다.
// 실패 안전 타이머가 `SplashScreenPort` 를 거친다.
holdSplashUntilAppReady()

// **이 등록은 위치가 요건이다.** 모듈 최상위에 있어야 OS 가 죽은 앱을 깨울 때 핸들러를 찾는다.
// 나중에 더할 수 없다 - 그때는 OS 가 이 앱에 그런 진입점이 있다는 것을 모른다. 그래서 스토어에
// 나가는 바이너리에 자리부터 박아 두고, 무엇을 할지는 JS 가 나중에 채운다.
//
// **몸통이 비어 있다.** 공지의 기준은 서버라 푸시 내용을 기기에 쌓지 않는다. 쌓으면 서버가 지운
// 공지를 기기에서 지울 신호가 없다.
//
// **지금은 거의 안 불린다.** 공지가 `notification` 페이로드로 오고 그런 메시지는 OS 가 직접
// 그리며 JS 를 안 깨우기 때문이다. 그래도 등록해 두는 이유는 자리가 네이티브 요건이라 나중에
// 못 더하기 때문이고, data-only 를 섞어 보내기 시작하면 그날 몸통이 할 일이 생긴다.
setBackgroundMessageHandler(getMessaging(), async () => undefined)

// 로컬 알림 탭이 배경에서 오는 길. 위와 같은 이유로 최상위여야 한다. 받은 탭은 화면이 리스너를 달 때 넘어간다.
notifee.onBackgroundEvent(handleBackgroundNotificationEvent)

// 미완료 스케줄 알림의 백그라운드 재확인. 위와 같은 이유로 최상위여야 한다. OS 가 깨우면 회차를 받고 알림을 재조정한다.
// 걸지 말지는 스위치대로 `AppShell` 이 정한다.
defineBackgroundRefreshTask(runBackgroundRefresh)

// registerRootComponent 이 AppRegistry.registerComponent('main', () => App) 를 대신한다.
registerRootComponent(App)
