'use client'

import { PRIVACY_URL } from '@maple-routine/core/constants/links'
import { useAuthStore } from '@maple-routine/core/features/auth/store'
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
import type { CacheDataSelection } from '@maple-routine/core/storage/cache-data'
import type { TrackingMode } from '@maple-routine/core/storage/tracking-mode'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'

import { AboutModal } from '../../../components/organisms/AboutModal'
import { ClearDataModal, DeleteAccountConfirm, SignOutConfirm } from '../../../components/organisms/AccountConfirms'
import { ThemeModal, WEB_THEME_LABELS, type ThemeChoice } from '../../../components/organisms/ThemeModal'
import { TrackingModeModal } from '../../../components/organisms/TrackingModeModal'
import { AppSettingsBody } from '../../../components/templates/AppSettingsBody'
import { webAppInfoPort } from '../../../native/adapters/web-native'
import { clearLocationHash, useLocationHash } from '../../../navigation/location-hash'
import { CHARACTER_MANAGE_HASH } from '../../../navigation/settings-links'
import { applyWebTheme, useDocumentTheme } from '../../../theme/web-theme'
import { CharactersHost } from './characters-host'
import { MvpGradeSettingsHost } from './mvp-grade-settings-host'

/** 지금 열린 창. 로그아웃 · 데이터 삭제 · 계정 삭제는 앱 정보 및 계정 창에서 열고, 닫으면 그 창으로 돌아간다 */
type SettingsWindow = 'characters' | 'theme' | 'trackingMode' | 'mvpGrade' | 'about' | 'signOut' | 'clearData' | 'deleteAccount'

/**
 * 설정 페이지의 배선. 행마다의 지금 값(추적 캐릭터 수 · 스케줄 관리 방법 · 문서의 테마 · 웹 버전)을 읽고 설정의 창을 연다.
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
  // 웹은 OTA 가 없어 늘 이 번들의 버전이다. 포트를 거치지 않는 것은 HTML 을 굽는 동안에는 포트가 꽂히지 않아서다.
  const version = formatAppVersion(webAppInfoPort.version())
  const [open, setOpen] = useState<SettingsWindow | null>(null)
  const [busy, setBusy] = useState(false)
  const [counts, setCounts] = useState<CacheDataCounts | null>(null)

  // 다른 페이지가 `#characters` 로 보내면 캐릭터 관리 창이 선다. 닫을 때 꼬리를 지운다. 남기면 새로 고칠 때마다 창이 다시 선다.
  const hash = useLocationHash()
  const shown: SettingsWindow | null = open ?? (hash === CHARACTER_MANAGE_HASH ? 'characters' : null)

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
        onOpenCharacters={() => setOpen('characters')}
        onOpenBosses={() => router.push('/boss')}
        onOpenTrackingMode={() => setOpen('trackingMode')}
        onOpenTheme={() => setOpen('theme')}
        onOpenMvpGrade={() => setOpen('mvpGrade')}
        onOpenAbout={() => setOpen('about')}
      />
      {shown === 'characters' ? <CharactersHost onClose={close} /> : null}
      {shown === 'mvpGrade' ? <MvpGradeSettingsHost onClose={close} /> : null}
      {shown === 'theme' ? <ThemeModal current={theme} overFrame={overFrame} onApply={applyTheme} onClose={close} /> : null}
      {shown === 'trackingMode' ? <TrackingModeModal mode={mode} onApply={applyTrackingMode} onClose={close} /> : null}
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
