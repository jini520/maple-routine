'use client'

import { PRIVACY_URL } from '@maple-routine/core/constants/links'
import { useAccountManageOpenStore, type AccountManageOpenRequest } from '@maple-routine/core/features/account-manage/open-request'
import { useAuthStore } from '@maple-routine/core/features/auth/store'
import { historyFloorDateKey } from '@maple-routine/core/features/cashbook/range'
import { useDataStartChoice } from '@maple-routine/core/features/data-start-date/choice'
import { dataStartDateText } from '@maple-routine/core/features/data-start-date/copy'
import { useDataStartDateStore } from '@maple-routine/core/features/data-start-date/store'
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import { useOverFrameStore } from '@maple-routine/core/features/over-frame/store'
import { useTrackedOcids } from '@maple-routine/core/features/schedule-sync/use-schedule-queries'
import { clearRecordGroupsAndReload } from '@maple-routine/core/features/server-sync/clear'
import {
  ACCOUNT_DELETED_TOAST,
  ACCOUNT_DELETE_FAILED_TOAST,
  CLEAR_DATA_FAILED_TOAST,
} from '@maple-routine/core/features/settings/account-copy'
import { loadCacheDataCounts, type CacheDataCounts } from '@maple-routine/core/features/settings/cache-data'
import { useToastStore } from '@maple-routine/core/features/toast/store'
import { TRACKING_MODE_LABELS, TRACKING_MODE_SEED_FAILED_TOAST } from '@maple-routine/core/features/tracking-mode/copy'
import { useTrackingModeStore } from '@maple-routine/core/features/tracking-mode/store'
import { formatAppVersion } from '@maple-routine/core/lib/app-version'
import { getCurrentKstDateKey } from '@maple-routine/core/lib/scheduler/reset-clock'
import type { CacheDataSelection } from '@maple-routine/core/storage/cache-data'
import type { TrackingMode } from '@maple-routine/core/storage/tracking-mode'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'

import { AboutModal } from '../../../components/organisms/AboutModal'
import { ClearDataModal, DeleteAccountConfirm, SignOutConfirm } from '../../../components/organisms/AccountConfirms'
import { DataStartSettingsModal } from '../../../components/organisms/DataStartDateModals'
import { ThemeModal, WEB_THEME_LABELS, type ThemeChoice } from '../../../components/organisms/ThemeModal'
import { TrackingModeModal } from '../../../components/organisms/TrackingModeModal'
import { AppSettingsBody } from '../../../components/templates/AppSettingsBody'
import { webAppInfoPort } from '../../../native/adapters/web-native'
import { useCharacterManageOpenStore } from '../../../features/character-manage/open-request'
import { clearLocationHash, useLocationHash } from '../../../navigation/location-hash'
import { ACCOUNT_MANAGE_HASH, CHARACTER_MANAGE_HASH } from '../../../navigation/settings-links'
import { applyWebTheme, useDocumentTheme } from '../../../theme/web-theme'
import { AccountManageHost } from './account-manage-host'
import { CharactersHost } from './characters-host'
import { MvpGradeSettingsHost } from './mvp-grade-settings-host'

/** 지금 열린 창. 로그아웃 · 데이터 삭제 · 계정 삭제는 앱 정보 및 계정 창에서 열고, 닫으면 그 창으로 돌아간다 */
type SettingsWindow =
  | 'characters'
  | 'accounts'
  | 'theme'
  | 'trackingMode'
  | 'dataStart'
  | 'mvpGrade'
  | 'about'
  | 'signOut'
  | 'clearData'
  | 'deleteAccount'

/** 주소의 꼬리로 여는 창. 캐릭터 관리는 다른 페이지의 링크가, 계정 관리는 넥슨 연동에서 돌아오는 주소가 연다 */
function windowOfHash(hash: string): SettingsWindow | null {
  if (hash === CHARACTER_MANAGE_HASH) return 'characters'
  if (hash === ACCOUNT_MANAGE_HASH) return 'accounts'
  return null
}

/**
 * 설정 페이지의 배선. 행마다의 지금 값(추적 캐릭터 수 · 스케줄 관리 방법 · 문서의 테마 · 기록 시작일 · 웹 버전)을 읽고 설정의 창을 연다.
 *
 * 로그아웃 · 계정 삭제 · 데이터 삭제는 앱과 같은 core 함수를 부른다. 로그아웃하면 로그인해야 여는 이 주소에서 셸이 비로그인 홈으로
 * 보내고 로그인 창을 연다.
 *
 * `보스 관리` 는 창이 아니라 보스 스케줄러 페이지로 간다. 웹의 보스 관리 창은 그 페이지의 캐릭터 카드마다 있다.
 */
export function SettingsHost() {
  const faq = useFaqSheet('app-settings')
  const router = useRouter()
  const trackedOcids = useTrackedOcids()
  const mode = useTrackingModeStore((state) => state.mode)
  const setMode = useTrackingModeStore((state) => state.setMode)
  const overFrame = useOverFrameStore((state) => state.enabled)
  const setOverFrame = useOverFrameStore((state) => state.setEnabled)
  const theme = useDocumentTheme()
  // 값이 없는 브라우저는 18개월 하한부터 받으므로 하한을 보인다.
  const dataStartDate = useDataStartDateStore((state) => state.startDateKey) ?? historyFloorDateKey(getCurrentKstDateKey(new Date()))
  // 웹은 OTA 가 없어 늘 이 번들의 버전이다. 포트를 거치지 않는 것은 HTML 을 굽는 동안에는 포트가 꽂히지 않아서다.
  const version = formatAppVersion(webAppInfoPort.version())
  const [open, setOpen] = useState<SettingsWindow | null>(null)
  const [busy, setBusy] = useState(false)
  const [counts, setCounts] = useState<CacheDataCounts | null>(null)

  // 꼬리로 오면 그 창이 선다. 닫을 때 꼬리를 지운다. 남기면 새로 고칠 때마다 창이 다시 선다.
  const hash = useLocationHash()
  // 다른 페이지의 창이 계정 관리를 맡기면 그것이 남아 있는 동안 계정 관리 창이 선다. 닫을 때 비운다.
  const accountRequest = useAccountManageOpenStore((state) => state.request)
  // 새 계정을 등록하면 그 메이플 ID 를 고른 캐릭터 관리 창이 선다. 닫을 때 비운다.
  const newMapleId = useCharacterManageOpenStore((state) => state.mapleId)
  const shown: SettingsWindow | null =
    accountRequest !== null ? 'accounts' : newMapleId !== null ? 'characters' : (open ?? windowOfHash(hash))

  // 데이터 삭제 창을 열 때마다 건수를 다시 센다. 세는 동안은 숫자 자리에 `-` 가 선다.
  useEffect(() => {
    if (open !== 'clearData') return
    let live = true
    loadCacheDataCounts()
      .then((next) => {
        if (live) setCounts(next)
      })
      .catch(() => {})
    return () => {
      live = false
    }
  }, [open])

  const close = () => {
    if (hash !== '') clearLocationHash()
    setOpen(null)
  }
  const backToAbout = () => setOpen('about')
  const closeAccounts = () => {
    useAccountManageOpenStore.getState().clear()
    close()
  }

  const closeCharacters = () => {
    useCharacterManageOpenStore.getState().clear()
    close()
  }
  const openCharactersOf = (mapleId: string) => {
    closeAccounts()
    useCharacterManageOpenStore.getState().open(mapleId)
  }

  function applyTheme(choice: ThemeChoice): void {
    // 같은 테마를 다시 남기지 않는다. 고른 적 없이 기기 설정을 따르던 브라우저가 오버 프레임만 바꿨는데 테마가 고정되면 안 된다.
    if (choice.theme !== theme) applyWebTheme(choice.theme)
    if (choice.overFrame !== overFrame) void setOverFrame(choice.overFrame)
    close()
  }

  async function applyTrackingMode(next: TrackingMode): Promise<void> {
    // 수동으로 바꾸면 추적 캐릭터의 컨텐츠를 다 채운 뒤에 끝난다. 못 채운 캐릭터가 있어도 모드는 이미 수동이라 닫는다.
    let failed = false
    try {
      await setMode(next)
    } catch {
      failed = true
    }
    close()
    if (failed) useToastStore.getState().showError(TRACKING_MODE_SEED_FAILED_TOAST)
  }

  async function applyDataStart(next: string): Promise<void> {
    try {
      await useDataStartDateStore.getState().apply(next, new Date())
      close()
    } catch {
      useToastStore.getState().showError('저장하지 못했습니다')
    }
  }

  function signOut(): void {
    setBusy(true)
    void useAuthStore.getState().signOut()
  }

  async function clearData(selection: CacheDataSelection): Promise<void> {
    setBusy(true)
    // 지웠으면 페이지를 새로 읽는다. 서버가 지우지 못했으면 아무것도 지우지 않아 다시 누를 수 있다.
    const cleared = await clearRecordGroupsAndReload(selection, () => window.location.reload())
    if (cleared) return
    setBusy(false)
    close()
    useToastStore.getState().showError(CLEAR_DATA_FAILED_TOAST)
  }

  async function deleteAccount(): Promise<void> {
    setBusy(true)
    // 서버가 받으면 로그아웃까지 해서 셸이 이 페이지를 떠난다. 받지 못하면 키가 남아 다시 누를 수 있다.
    const deleted = await useAuthStore.getState().deleteAccount()
    setBusy(false)
    close()
    if (deleted) useToastStore.getState().showSuccess(ACCOUNT_DELETED_TOAST)
    else useToastStore.getState().showError(ACCOUNT_DELETE_FAILED_TOAST)
  }

  return (
    <>
      <AppSettingsBody
        faq={faq}
        characterCount={trackedOcids === null ? null : trackedOcids.length}
        trackingLabel={TRACKING_MODE_LABELS[mode]}
        themeLabel={WEB_THEME_LABELS[theme]}
        version={version}
        dataStartLabel={dataStartDateText(dataStartDate)}
        onOpenDataStart={() => setOpen('dataStart')}
        onOpenCharacters={() => setOpen('characters')}
        onOpenAccounts={() => setOpen('accounts')}
        onOpenBosses={() => router.push('/boss')}
        onOpenTrackingMode={() => setOpen('trackingMode')}
        onOpenTheme={() => setOpen('theme')}
        onOpenMvpGrade={() => setOpen('mvpGrade')}
        onOpenAbout={() => setOpen('about')}
      />
      {shown === 'characters' ? <CharactersHost mapleId={newMapleId} onClose={closeCharacters} /> : null}
      {/* 맡긴 것이 바뀌면 처음 설 창이 달라서 새로 세운다. */}
      {shown === 'accounts' ? (
        <AccountManageHost
          key={requestKeyOf(accountRequest)}
          request={accountRequest}
          onOpenCharacters={openCharactersOf}
          onClose={closeAccounts}
        />
      ) : null}
      {shown === 'mvpGrade' ? <MvpGradeSettingsHost onClose={close} /> : null}
      {shown === 'theme' ? <ThemeModal current={theme} overFrame={overFrame} onApply={applyTheme} onClose={close} /> : null}
      {shown === 'trackingMode' ? <TrackingModeModal mode={mode} onApply={applyTrackingMode} onClose={close} /> : null}
      {shown === 'dataStart' ? <DataStartWindow current={dataStartDate} onApply={applyDataStart} onClose={close} /> : null}
      {shown === 'about' ? (
        <AboutModal
          version={version}
          onOpenPrivacy={() => window.open(PRIVACY_URL, '_blank', 'noopener,noreferrer')}
          onSignOut={() => setOpen('signOut')}
          onClearData={() => setOpen('clearData')}
          onDeleteAccount={() => setOpen('deleteAccount')}
          onClose={close}
        />
      ) : null}
      {shown === 'signOut' ? <SignOutConfirm busy={busy} onConfirm={signOut} onClose={backToAbout} /> : null}
      {shown === 'clearData' ? (
        <ClearDataModal counts={counts} busy={busy} onConfirm={(selection) => void clearData(selection)} onClose={backToAbout} />
      ) : null}
      {shown === 'deleteAccount' ? <DeleteAccountConfirm busy={busy} onConfirm={() => void deleteAccount()} onClose={backToAbout} /> : null}
    </>
  )
}

/** 기록 시작일 창. 열 때 지금 시작일로 고르기를 시작하게 설정 배선에서 뗐다 */
function DataStartWindow({
  current,
  onApply,
  onClose,
}: {
  readonly current: string
  readonly onApply: (dateKey: string) => Promise<void>
  readonly onClose: () => void
}) {
  const choice = useDataStartChoice(current)
  return (
    <DataStartSettingsModal
      current={current}
      selected={choice.selected}
      range={choice.range}
      onAskRange={choice.askRange}
      onSelect={choice.setSelected}
      onApply={onApply}
      onClose={onClose}
    />
  )
}

/** 맡긴 요청마다 다른 열쇠. 맡긴 것이 없으면 `none` 이다 */
function requestKeyOf(request: AccountManageOpenRequest | null): string {
  if (request === null) return 'none'
  return `${request.accountKey ?? 'list'}:${request.openKeySheet ? 'key' : 'view'}`
}
