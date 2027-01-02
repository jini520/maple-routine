'use client'

import { useAppEntryStore } from '@maple-routine/core/features/app-entry/store'
import { useAuthStore } from '@maple-routine/core/features/auth/store'
import { useDeviceConversionStatus } from '@maple-routine/core/features/device-conversion/run'
import { refreshGameData, useGameDataStatus } from '@maple-routine/core/features/game-data/sync'
import { expireRestoredServerData, queryClient } from '@maple-routine/core/features/query/client'
import { createQueryPersistOptions, markQueryCacheRestored } from '@maple-routine/core/features/query/persist'
import { seedTrackedBasics } from '@maple-routine/core/features/schedule-sync/schedule-query'
import { setScreenKind, whenOffOtherScreen } from '@maple-routine/core/features/screen-kind/kind'
import {
  checkServerMaintenance,
  shownMaintenanceUntil,
  useServerMaintenanceStore,
  watchServerMaintenance,
} from '@maple-routine/core/features/server-maintenance/store'
import { returnToWaitingRoom, useWaitingRoomStore } from '@maple-routine/core/features/server-waiting-room/store'
import { startServerSyncAfterWrites } from '@maple-routine/core/features/server-sync/after-write'
import { startChangedPoll } from '@maple-routine/core/features/server-sync/changed-poll'
import { kickServerSync } from '@maple-routine/core/features/server-sync/kick'
import { focusManager } from '@tanstack/react-query'
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client'
import { usePathname, useRouter } from 'next/navigation'
import { createContext, useContext, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react'

import { bootWebOnce } from '../boot'
import { AccountDeletionHost, ApiKeyNoticeHost, DevelopmentStageKeyHost, UnsyncedRecordsHost } from './auth/auth-notices'
import { SignInHost } from './auth/sign-in-host'
import { SignInPullHost } from './auth/sign-in-pull-host'
import { InventoryHost } from './inventory/inventory-host'
import { DataStartDateHost } from './data-start-date/data-start-date-host'
import { GameDataFailedHost } from './game-data-failed-host'
import { MvpGradeHost } from './mvp-grade/mvp-grade-host'
import { OnboardingHost } from './onboarding/onboarding-host'
import { CharacterManageWindowHost } from './settings/app/character-manage-window-host'
import { TaskHost } from './resumable-task/task-host'
import { AccountManageRequestRoute } from './settings/app/account-request-route'
import { TutorialHost } from './tutorial/tutorial-host'
import { WorldLeapNoticeHost } from './world-leap-notice-host'
import { ServerMaintenanceLock } from '../components/organisms/ServerMaintenanceLock'
import { ToastStack } from '../components/organisms/ToastStack'
import { WaitingRoomLock } from '../components/organisms/WaitingRoomLock'
import { useSignInWindow } from '../features/session/sign-in-window'
import { useWebUsageLog } from '../features/usage-log/use-web-usage-log'
import { rememberWebAccess } from '../features/session/signed-in-boot'
import { guardRoute, webAccessOf, type WebAccess } from '../navigation/access'
import { afterPageEntryReleased, releasePageEntry } from '../navigation/back-closes-page'
import { screenKindOfPath } from '../navigation/screen-kinds'

export interface WebSession {
  readonly access: WebAccess
  /** 로그인 창을 연다. 상단 바의 `로그인` · 자물쇠 묶음 · 홈의 `로그인하고 시작하기` 가 부른다 */
  readonly openSignIn: () => void
}

const WebSessionContext = createContext<WebSession>({ access: 'unknown', openSignIn: () => {} })

/** 지금 접근과 로그인 창 열기. 셸 안의 어디서든 읽는다 */
export function useWebSession(): WebSession {
  return useContext(WebSessionContext)
}

const persistOptions = createQueryPersistOptions()

/**
 * 브라우저에 남겨 둔 서버 데이터를 만료로 표시한 뒤 복원이 끝났다고 알린다. 새로 고친 페이지가 받은 지 5분 안인 답을 그대로 쓰지 않는다.
 *
 * 비어 있는 추적 캐릭터의 정보도 기기 표로 채우되 기다리지 않는다. 기기 표는 기기 변환이 끝나야 읽히고, 복원이 끝나야 페이지의 쿼리가 시작한다.
 */
async function handleRestored(): Promise<void> {
  try {
    void seedTrackedBasics()
    await expireRestoredServerData()
  } finally {
    markQueryCacheRestored()
  }
}

/**
 * 모든 페이지를 감싸는 셸. 앱 `AppShell` 의 웹판이고, 부팅 순서가 이 파일의 실질이다.
 *
 * 1. 첫 렌더에서 포트를 꽂고 게임 데이터를 연다(`bootWebOnce`). 서버에서 굽는 HTML 에는 부팅이 없다.
 * 2. 페이지는 늘 그린다. 비로그인 홈 · 공지 · 유틸리티는 로그인과 게임 데이터 없이 보여야 하고, 정적 HTML 로 구워 검색에 나간다.
 * 3. 서버 점검이면 점검 잠금 창을, 게임 데이터를 받지 못했으면 실패 잠금 창을 페이지 위에 세운다.
 * 3-1. 페이지를 열 때(`bootWebOnce`)와 탭이 30분 넘게 가려졌다 다시 보일 때 서버에 차례를 묻는다. 기다리게 하면 그동안 우리 서버로 가는 요청을
 *    멈추고, 로그인 층과 잠금 창을 내리지 않은 채 그 위에 대기실 창을 세운다. 아래의 요청은 멈춰 있어 덮기만 해도 된다. 점검 중이면
 *    세우지 않는다.
 * 4. 게임 데이터가 준비되고 기기 변환이 끝나고 점검이 아니면 로그인을 복원하는 층(`SessionLayer`)을 붙인다. 앱과 같이, 빈 표를 읽은
 *    일이 엉뚱한 일을 하지 않게 하려는 것이다.
 * 5. 복원한 접근으로 주소를 막는다(`guardRoute`).
 * 6. 방문 · 화면을 사용 로그에 적고, 탭을 가릴 때와 페이지를 열 때 보낸다(`useWebUsageLog`). 앱처럼 로그인 전에도 적고, 신원이 생기면 보낸다.
 *
 * 잠금 창 · 로그인 층 · 토스트는 마운트 뒤에만 그린다. 셋이 읽는 상태는 브라우저에만 있어서, 구운 HTML 과 첫 렌더가 달라지면 React 가
 * 하이드레이션을 버린다.
 *
 * @example
 * <WebShell>{page}</WebShell>
 */
export function WebShell({ children }: { readonly children: ReactNode }) {
  useState(() => {
    if (typeof window === 'undefined') return true
    // 부팅이 대기실을 묻기 전에 연 주소의 종류를 알린다. 기록과 상관없는 페이지로 바로 열었으면 부팅이 묻지 않는다.
    setScreenKind(screenKindOfPath(window.location.pathname))
    bootWebOnce()
    return true
  })
  const mounted = useIsClient()
  const signInOpen = useSignInWindow((state) => state.open)
  const resolved = useAppEntryStore((state) => state.resolved)
  const stage = useAppEntryStore((state) => state.stage)
  const access = webAccessOf(resolved, stage)
  const pathname = usePathname()
  const router = useRouter()
  useWebUsageLog(pathname, access)

  // 서버에서 받는 때가 화면 종류마다 다르다. 주소가 바뀔 때마다 종류를 알린다.
  useEffect(() => setScreenKind(screenKindOfPath(pathname)), [pathname])

  // 로그인하면 열려 있던 로그인 창의 상태도 닫는다. 남겨 두면 로그아웃하는 순간 그 창이 다시 선다.
  useEffect(() => {
    if (access === 'ready' || access === 'onboarding') closeSignIn()
  }, [access])

  // 다음에 `/` 를 열 때 머리 스크립트가 그리기 전에 today 로 보내게 남긴다.
  useEffect(() => rememberWebAccess(access), [access])

  useEffect(() => {
    const redirect = guardRoute(pathname, access)
    if (redirect === null) return
    // 닫은 로그인 페이지의 방문 기록을 걷는 중이면 걷은 뒤에 옮긴다. 먼저 옮기면 늦게 끝난 뒤로 가기가 옮긴 주소를 되돌린다.
    afterPageEntryReleased(() => router.replace(redirect.to))
    if (redirect.openSignIn) useSignInWindow.getState().show()
  }, [pathname, access, router])

  const session = useMemo<WebSession>(() => ({ access, openSignIn: useSignInWindow.getState().show }), [access])

  return (
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={persistOptions}
      onSuccess={handleRestored}
      onError={markQueryCacheRestored}
    >
      <WebSessionContext.Provider value={session}>
        {children}
        {mounted ? (
          <ShellLayers
            // 온보딩 중에도 연다. 캐릭터 설정의 뒤로가 로그인 창을 연다.
            signInOpen={signInOpen && (access === 'signedOut' || access === 'onboarding')}
            onCloseSignIn={closeSignIn}
            // 로그인 창이 서 있는 동안은 내린다. 닫으면 다시 선다.
            showOnboarding={access === 'onboarding' && pathname === '/' && !signInOpen}
          />
        ) : null}
      </WebSessionContext.Provider>
    </PersistQueryClientProvider>
  )
}

const subscribeNothing = () => () => {}

/** 로그인 창을 닫는 함수. 좁은 폭에서 연 로그인 페이지가 더한 방문 기록도 함께 걷는다 */
function closeSignIn(): void {
  releasePageEntry()
  useSignInWindow.getState().close()
}

/** 브라우저에서 하이드레이션을 마쳤는가. 구운 HTML 과 하이드레이션 렌더에서는 거짓이다 */
function useIsClient(): boolean {
  return useSyncExternalStore(
    subscribeNothing,
    () => true,
    () => false,
  )
}

interface ShellLayersProps {
  readonly signInOpen: boolean
  readonly onCloseSignIn: () => void
  readonly showOnboarding: boolean
}

/** 마운트 뒤에 붙는 것. 잠금 창 · 로그인 층 · 토스트다. 토스트가 마지막이라 창 위에 선다 */
function ShellLayers(props: ShellLayersProps) {
  const gameData = useGameDataStatus()
  const conversion = useDeviceConversionStatus()
  const maintenanceLocked = useServerMaintenanceStore((state) => state.locked)
  const maintenanceUntil = useServerMaintenanceStore(shownMaintenanceUntil)

  // 서버가 점검 중인지 켜자마자 묻고 주기로 다시 묻는다. 페이지는 이 답을 기다리지 않는다.
  useEffect(() => watchServerMaintenance(), [])
  // 탭을 가렸다 돌아오면 게임 데이터가 바뀌었는지와 점검 중인지 묻는다. 주기만 믿으면 점검을 최대 5분 늦게 안다.
  useReturnToTab(returnToTab)

  return (
    <>
      {/* 덮지 않고 로그인 층을 내린다. 덮기만 하면 아래의 조회와 쓰기가 점검 중에도 나간다. */}
      {!maintenanceLocked && gameData.phase === 'ready' && conversion === 'done' ? <SessionLayer {...props} /> : null}
      {maintenanceLocked ? (
        <ServerMaintenanceLock until={maintenanceUntil} />
      ) : gameData.phase === 'failed' ? (
        <GameDataFailedHost />
      ) : null}
      {/* 창은 그리는 차례대로 위에 선다. 로그인 층과 잠금 창 위에 덮는다. */}
      {maintenanceLocked ? null : <WaitingRoomLayer />}
      <ToastStack />
    </>
  )
}

/**
 * 기다리는 동안 셸 위에 덮는 대기실. 셸이 아니라 이 층이 스토어를 구독한다. 앞 기기 수가 몇 초마다 바뀌어, 셸이 구독하면 그때마다
 * 로그인 층이 다시 그려진다.
 */
function WaitingRoomLayer() {
  const room = useWaitingRoomStore()
  if (!room.waiting) return null
  return <WaitingRoomLock ahead={room.ahead} etaSeconds={room.etaSeconds} />
}

function returnToTab(awayMs: number): void {
  void refreshGameData()
  void checkServerMaintenance()
  returnToWaitingRoom(awayMs)
}

/**
 * 탭이 가려졌다가 다시 보일 때 부르는 훅. 쿼리의 복귀 재조회와 같은 신호(`focusManager`)를 받는다.
 *
 * @param onReturn 가려져 있던 시간(ms)을 받는다. 가려진 채 열려 가려진 때를 모르면 0 을 받는다
 */
function useReturnToTab(onReturn: (awayMs: number) => void): void {
  useEffect(() => {
    let hiddenAt: number | null = null
    return focusManager.subscribe((focused) => {
      if (!focused) {
        hiddenAt = Date.now()
        return
      }
      onReturn(hiddenAt === null ? 0 : Date.now() - hiddenAt)
      hiddenAt = null
    })
  }, [onReturn])
}

/**
 * 저장된 로그인을 읽고, 로그인했으면 기록을 서버와 맞추는 층. 로그인 창 · 온보딩 창 · 인벤토리 창 · 캐릭터 관리 창 · MVP 등급 묻는 창 ·
 * 작업 진행 창 · 로그인 뒤 기록 받기 창 · 인증 알림 창이 여기 선다.
 *
 * 인증과 진입 단계를 각자 읽는다. 둘 다 저장된 키를 보지만 묻는 것이 달라서(로그인했는가 · 어느 창이 서는가) 한쪽이 다른 쪽에서
 * 나오지 않는다.
 *
 * 창은 그리는 차례대로 위에 선다. 개발 단계 키 창이 마지막인 것은 로그인 창과 키 바꾸기 창에서 넣은 키에 답하는 창이라서다.
 */
function SessionLayer(props: ShellLayersProps) {
  const isReady = useAppEntryStore((state) => state.stage === 'ready')

  useEffect(() => {
    void useAuthStore.getState().restoreFromStorage()
  }, [])

  useEffect(() => {
    void useAppEntryStore.getState().resolveFromStorage()
  }, [])

  // 서버가 이 브라우저의 넥슨 계정을 알게 한 뒤 대기 표를 올린다. 페이지를 막지 않는다. 로그인 전에 돌면 신원이 없어 헛돈다.
  // 기록과 상관없는 페이지로 바로 열었으면 다른 종류의 페이지로 옮겨 갈 때 돈다. 그 페이지는 기록을 보이지 않는다.
  useEffect(() => {
    if (!isReady) return
    return whenOffOtherScreen(() => void kickServerSync())
  }, [isReady])

  // 기록을 쓰면 동기화를 깨워 쓴 직후에 올린다. 탭을 닫으면 페이지가 곧바로 사라지므로 쓰기는 모으지 않는다.
  useEffect(() => {
    if (!isReady) return
    return startServerSyncAfterWrites({ gatherWrites: false })
  }, [isReady])

  // 기록을 적는 페이지가 보이는 동안 다른 기기가 적은 기록이 있는지 묻는다. 잠금 창이 서면 이 층이 내려가 타이머도 멈춘다.
  useEffect(() => {
    if (!isReady) return
    return startChangedPoll()
  }, [isReady])

  return (
    <>
      {props.signInOpen ? <SignInHost onClose={props.onCloseSignIn} /> : null}
      {props.showOnboarding ? <OnboardingHost onBackToSignIn={useSignInWindow.getState().show} /> : null}
      {/* 모달이 아닌 떠 있는 창이라 맨 앞에 둔다. 아래 창들은 모달이라 그 위에 선다. */}
      {isReady ? <InventoryHost /> : null}
      {/* 어느 페이지에서나 보던 페이지 위에 연다. 저장한 뒤 묻는 MVP 등급 창과 키 알림이 그 위에 서야 해 그 앞에 둔다. */}
      {isReady ? <CharacterManageWindowHost /> : null}
      {isReady ? <TutorialHost /> : null}
      {/* 캐릭터 관리 창의 조회도 이 창을 띄워 그 뒤에 둔다. 키가 무효면 답해도 할 일이 없어 키 알림보다 아래다. */}
      {isReady ? <WorldLeapNoticeHost /> : null}
      <MvpGradeHost />
      {/* 업데이트한 브라우저에 한 번 기록 시작일을 묻는 창. MVP 등급 창이 닫힌 뒤에 선다. */}
      <DataStartDateHost />
      <TaskHost />
      <ApiKeyNoticeHost />
      <AccountManageRequestRoute />
      <AccountDeletionHost />
      {/* 넥슨 로그인을 확인하는 동안 묻는 올리지 못한 기록 창이 그 위에 서야 해 그 앞에 둔다. */}
      <SignInPullHost />
      <UnsyncedRecordsHost />
      <DevelopmentStageKeyHost />
    </>
  )
}
