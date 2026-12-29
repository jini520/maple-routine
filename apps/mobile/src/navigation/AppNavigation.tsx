import { useCallback, useEffect, useRef, useState } from 'react'
import { NavigationContainer, useNavigationContainerRef } from '@react-navigation/native'

import { useAccountManageOpenStore } from '@maple-routine/core/features/account-manage/open-request'
import { useAppEntryStore } from '@maple-routine/core/features/app-entry/store'
import { useNoticeDelivery } from '@maple-routine/core/features/notice/use-notice-delivery'
import { useLocalNotificationPress } from '@maple-routine/core/features/local-notifications/use-notification-press'
import { usePartyAppointmentOpenStore } from '@maple-routine/core/features/party-appointments/open-request'
import { useScheduleAlertOpenStore } from '@maple-routine/core/features/schedule-alert/open-request'
import { setScreenKind } from '@maple-routine/core/features/screen-kind/kind'
import { endNoticeView, startNoticeView } from '@maple-routine/core/features/server-waiting-room/store'

import { useLiveUpdateStore } from '@maple-routine/core/features/live-update/store'

import { useRootBackToBackground } from '../hooks/useRootBackToBackground'
import { UpdatePromptModal } from '../app/UpdatePromptModal'
import { WorldLeapNoticeModal } from '../app/WorldLeapNoticeModal'
import { RootNavigator } from './RootNavigator'
import { useNavigationTheme } from './navigation-theme'
import { screenKindOfRoute, type RootStackParamList } from './routes'
import { tabNavigateArgs, type TabNavigateParams } from './tab-navigate'
import { usageTracker } from '@maple-routine/core/features/usage-log/record'

/** 알림 탭의 목적지. 문자열을 두 번 적으면 한쪽 오타가 조용히 안 미는 상태를 만든다. */
const NOTICE_DETAIL = 'SettingsNoticeDetail'

/**
 * 내비게이션 루트. 컨테이너 + 루트 스택 + 시스템 뒤로가기의 마지막 자리.
 *
 * `<ThemeProvider>` 안에 있어야 한다. `useNavigationTheme` 이 테마 컨텍스트를 읽고, 컨텍스트가
 * 없으면 기본 테마로 폴백하지 않고 던진다.
 *
 * 컨테이너 ref 를 여기서 만드는 것은 `useRootBackToBackground` 가 컨테이너 밖에서 상태를 물어야
 * 하기 때문이다. `useNavigation` 은 화면 안에서만 쓸 수 있고 이 판정은 앱 전체의 것이다.
 *
 * `UpdatePromptModal` 이 여기 있는 것도 자리 때문이다. 어느 화면에 있든 떠야 하니 화면 안은
 * 안 되고, `AppShell` 에 두면 자세히 보기가 갈 곳(`SettingsReleaseNotes`)을 부를 방법이 없다
 * (컨테이너 밖이라 내비게이션을 못 잡는다). 둘을 동시에 만족하는 자리가 컨테이너 안 ·
 * 내비게이터 밖뿐이다.
 *
 * `ApiKeyNoticeModal` 보다 아래로 그려진다. 키가 무효화된 상태에서는 업데이트를 받아도 앱을
 * 쓸 수 없으므로 그쪽이 먼저다.
 *
 * `WorldLeapNoticeModal` 도 같은 자리에 같은 이유로 있다. 어느 화면에 있든 떠야 하고(판정이
 * 부팅 동기화에서도 난다), `캐릭터 관리로 이동` 이 내비게이션을 잡아야 한다. **셋 중 맨 먼저**
 * 그린다. RN 모달은 나중에 선 것이 위라 이것이 둘 밑으로 간다. 키가 무효면 이 질문에 답해도
 * 아무것도 못 하고, 업데이트는 앱을 다시 띄우므로 그쪽이 먼저 끝나야 한다.
 */
export function AppNavigation(): React.JSX.Element {
  const navigationRef = useNavigationContainerRef<RootStackParamList>()
  const theme = useNavigationTheme()

  /**
   * 사용 로그의 화면 사건. 가장 안쪽의 보이는 라우트가 페이지다.
   *
   * 진입 단계를 읽기 전에는 적지 않는다. 그때 서 있는 로그인 화면은 첫 값일 뿐이라, 적으면 앱을 새로 열 때마다 로그인 화면을 본 것이 된다.
   */
  const recordScreen = useCallback(() => {
    if (!useAppEntryStore.getState().resolved) return
    const name = navigationRef.getCurrentRoute()?.name
    if (name !== undefined) void usageTracker.screen(name, new Date())
  }, [navigationRef])

  /**
   * 지금 화면의 종류를 알린다. 서버에서 받는 때가 종류마다 달라, 화면이 바뀔 때마다 적는다. 이 내비게이션이 내려가면(잠금 화면) 종류를
   * 비운다.
   */
  const reportScreenKind = useCallback(() => {
    setScreenKind(screenKindOfRoute(navigationRef.getCurrentRoute()?.name))
  }, [navigationRef])
  useEffect(() => () => setScreenKind(null), [])

  // 단계를 읽은 순간. 앱이 열리면 화면 목록이 바뀌어 `onStateChange` 가 적고, 로그인 전이면 화면이 그대로라 여기서 적는다.
  const stageResolved = useAppEntryStore((state) => state.resolved)
  useEffect(() => {
    if (stageResolved && useAppEntryStore.getState().stage !== 'ready') recordScreen()
  }, [stageResolved, recordScreen])

  /**
   * 지금 루트 스택에 **등록돼 있는 화면 이름들**.
   *
   * 진입 단계에 따라 목록이 통째로 갈린다(`RootNavigator`). 여기서 그 조건을 다시 적지 않고
   * 결과만 읽는 이유가 그것이다. 조건을 베끼면 게이트가 바뀌는 날 두 곳이 갈린다.
   */
  const [routeNames, setRouteNames] = useState<readonly string[]>([])

  /** 알림을 탭했는데 아직 못 민 공지. */
  const [pendingNoticeId, setPendingNoticeId] = useState<string | null>(null)

  /**
   * 이미 민 공지. **상태가 아니라 ref 인 것이 요건이다.**
   *
   * 민 뒤에 `pendingNoticeId` 를 비우려면 이펙트 안에서 setState 를 해야 하는데 그것이 곧 연쇄
   * 렌더다. 여기 적어 두면 화면을 다시 그리지 않고 같은 일을 한다. 안 적으면 나중에 화면 목록이
   * 다시 바뀔 때(로그아웃했다 다시 열기) 그 상세가 또 튀어나온다.
   */
  const openedNoticeIdRef = useRef<string | null>(null)

  /** 알림이 연 공지 상세를 떠났는지 볼 차례다. 상세를 밀기 전의 첫 화면을 떠난 것으로 세지 않는다. */
  const viewingNoticeRef = useRef(false)
  const endNoticeViewIfLeft = useCallback(() => {
    if (!viewingNoticeRef.current || navigationRef.getCurrentRoute()?.name === NOTICE_DETAIL) return
    viewingNoticeRef.current = false
    endNoticeView()
  }, [navigationRef])

  useRootBackToBackground(navigationRef)
  // 알림 탭이 상세를 민다. 이 자리인 이유는 `UpdatePromptModal` 과 같다 - 어느 화면에 있든
  // 열려야 하니 화면 안은 안 되고, 컨테이너 밖이면 내비게이션을 못 잡는다.
  //
  // **곧장 밀지 않고 붙든다.** 죽어 있던 앱을 알림으로 열면 `getInitialNotification` 이 진입 단계
  // 판정보다 먼저 답할 수 있는데, 그때 스택에는 로그인 화면 하나뿐이라 상세가 아직 없다. 그
  // 상태로 이동을 걸면 내비게이터가 안 받고 콘솔 에러만 남는다(실기기 관측, iOS).
  useNoticeDelivery(setPendingNoticeId)

  useEffect(() => {
    if (pendingNoticeId === null || openedNoticeIdRef.current === pendingNoticeId) return
    if (!routeNames.includes(NOTICE_DETAIL)) return

    openedNoticeIdRef.current = pendingNoticeId
    // 미는 때에만 시작한다. 밀지 않을 탭에서 시작하면 끝낼 화면이 없어 서버 호출이 멈춘 채 남는다.
    startNoticeView()
    viewingNoticeRef.current = true
    navigationRef.navigate(NOTICE_DETAIL, { noticeId: pendingNoticeId })
  }, [pendingNoticeId, routeNames, navigationRef])

  // 파티 약속 알림 탭은 약속 화면으로 보낸다. 공지와 같은 까닭으로 `Main` 이 선 뒤에 민다.
  // 상세 시트는 약속 화면이 요청을 보고 열고 요청을 비운다.
  useLocalNotificationPress()
  const appointmentRequest = usePartyAppointmentOpenStore((state) => state.request !== null || state.create !== null)
  useEffect(() => {
    if (!appointmentRequest || !routeNames.includes('Main')) return
    const [name, nested] = tabNavigateArgs('Appointments')
    // 층 이름이 유니온이라 `navigate` 의 파라미터가 하나로 안 좁혀진다(`useOpenTab` 과 같은 대가).
    ;(navigationRef.navigate as (route: string, params: TabNavigateParams) => void)(name, nested)
  }, [appointmentRequest, routeNames, navigationRef])

  // 미완료 스케줄 알림 탭은 today 로 보낸다. 세그먼트는 남은 스케줄 타일이 요청을 보고 맞춘 뒤 요청을 비운다.
  const alertRequest = useScheduleAlertOpenStore((state) => state.cycle !== null)
  useEffect(() => {
    if (!alertRequest || !routeNames.includes('Main')) return
    const [name, nested] = tabNavigateArgs('Today')
    ;(navigationRef.navigate as (route: string, params: TabNavigateParams) => void)(name, nested)
  }, [alertRequest, routeNames, navigationRef])

  // 429 모달의 `다른 키 입력` 은 부계정이면 그 계정의 상세를, 무효 키 모달은 계정 관리 목록을 연다. 모달이 내비게이터 밖이라 요청을 받아 여기서 민다.
  const accountRequest = useAccountManageOpenStore((state) => state.request)
  useEffect(() => {
    if (accountRequest === null || !routeNames.includes('Main')) return
    useAccountManageOpenStore.getState().clear()
    const { accountKey, openKeySheet } = accountRequest
    if (accountKey === null) navigationRef.navigate('SettingsAccounts')
    else navigationRef.navigate('SettingsAccountDetail', { accountKey, openKeySheet })
  }, [accountRequest, routeNames, navigationRef])

  return (
    <NavigationContainer
      ref={navigationRef}
      theme={theme}
      // 화면 목록이 갈리는 것은 상태 변화로 온다. 첫 값은 `onReady` 가 준다(그때는 아직
      // `onStateChange` 가 한 번도 안 불렸다).
      onReady={() => {
        setRouteNames(navigationRef.getRootState().routeNames)
        reportScreenKind()
        recordScreen()
      }}
      onStateChange={(state) => {
        setRouteNames(state?.routeNames ?? [])
        reportScreenKind()
        recordScreen()
        endNoticeViewIfLeft()
      }}
    >
      <RootNavigator />
      <WorldLeapNoticeModal
        onOpenCharacterManage={() => navigationRef.navigate('SettingsCharacters')}
      />
      <ConnectedUpdatePrompt onOpenReleaseNotes={() => navigationRef.navigate('SettingsReleaseNotes')} />
    </NavigationContainer>
  )
}

/**
 * 스토어를 모달에 잇는 한 줄.
 *
 * 별도 컴포넌트인 이유는 구독 범위다. `AppNavigation` 이 스토어를 직접 구독하면 진행률이 1%
 * 오를 때마다 `NavigationContainer` 까지 다시 렌더된다.
 */
function ConnectedUpdatePrompt({
  onOpenReleaseNotes,
}: {
  onOpenReleaseNotes: () => void
}): React.JSX.Element | null {
  const state = useLiveUpdateStore()
  return <UpdatePromptModal state={state} actions={state} onOpenReleaseNotes={onOpenReleaseNotes} />
}
