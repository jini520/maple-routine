/**
 * 설정 하위 페이지 `앱 정보 및 계정`. 위는 `앱 정보` 묶음(현재 버전·상태·업데이트 확인·개인정보 처리방침),
 * 아래는 `계정` 묶음(로그아웃·데이터 삭제·계정 삭제).
 *
 * 묶음 제목을 다는 것은 계정 행이 정보 행 아래에 있어서다. 제목이 없으면 끝까지 읽어야 계정 행이 있는 줄 안다.
 *
 * 업데이트 상태를 여기서 심지 않고 스토어를 그대로 넘긴다. 문구 열넷은 `AppUpdateSection` 이 들고 있다.
 * `fallbackVersion` 이 남는 것은 스토어가 `loadCurrentVersion()` 을 끝내기 전 첫 렌더에
 * `currentVersion` 이 `null` 이기 때문이다.
 *
 * **데이터 삭제 범위는 이 파일에 없다.** 화면은 그룹마다 고른 여부를 넘길 뿐이고 어떤 키와 어떤 테이블이
 * 지워지는지는 `storage/cache-data.ts` 가 혼자 정한다.
 *
 * @see docs/features/settings.md 정책
 * @see docs/features/live-update.md 업데이트 상태 정책
 */
import { useEffect, useState } from 'react'
import { View } from 'react-native'
import { reloadAppAsync } from 'expo'

import type { CacheDataCounts } from '@maple-routine/core/features/settings/cache-data'
import { loadCacheDataCounts } from '@maple-routine/core/features/settings/cache-data'
import {
  ACCOUNT_DELETED_TOAST,
  ACCOUNT_DELETE_FAILED_TOAST,
  CLEAR_DATA_FAILED_TOAST,
} from '@maple-routine/core/features/settings/account-copy'
import { clearRecordGroupsAndReload } from '@maple-routine/core/features/server-sync/clear'
import { useAuthStore } from '@maple-routine/core/features/auth/store'
import { useToastStore } from '@maple-routine/core/features/toast/store'
import { useLiveUpdateStore } from '@maple-routine/core/features/live-update/store'
import { openInAppBrowser } from '../../native/in-app-browser'
import type { CacheDataSelection } from '@maple-routine/core/storage/cache-data'
import { PRIVACY_URL } from '@maple-routine/core/constants/links'

import packageJson from '../../../package.json'
import { Card, Text } from '../../components/atoms'
import { BackButton } from '../../components/molecules/BackButton/BackButton'
import { PageHeaderTitleRow } from '../../components/templates/PageHeader/PageHeaderTitleRow'
import { FaqButton } from '../../components/organisms/FaqSheet/FaqButton'
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import { PageHeader } from '../../components/templates/PageHeader/PageHeader'
import { ScreenScroll } from '../../components/templates/ScreenScroll/ScreenScroll'
import { AppUpdateSection } from './AppUpdateSection'
import { CacheClearConfirm } from './CacheClearConfirm'
import { DeleteAccountConfirm } from './DeleteAccountConfirm'
import { SectionTitle } from './SectionTitle'
import { SignOutConfirm } from './SignOutConfirm'
import { SETTINGS_CARD_CLASS } from './row-class'
import { SettingsRow } from './SettingsRow'
import { useSettingsNavigation } from '../../hooks/useSettingsNavigation'

export interface SettingsAboutScreenProps {
  /** 테스트 주입용. 기본은 지금 도는 번들의 재실행. */
  reload?: () => void
}

export function SettingsAboutScreen(props: SettingsAboutScreenProps = {}): React.JSX.Element {
  const faq = useFaqSheet('settings-about')
  const navigation = useSettingsNavigation()

  const liveUpdate = useLiveUpdateStore()
  const { loadCurrentVersion } = liveUpdate

  const [isCacheClearOpen, setIsCacheClearOpen] = useState(false)
  const [isClearing, setIsClearing] = useState(false)
  const [counts, setCounts] = useState<CacheDataCounts | null>(null)
  const [isSignOutOpen, setIsSignOutOpen] = useState(false)
  const [isSigningOut, setIsSigningOut] = useState(false)
  const [isDeleteOpen, setIsDeleteOpen] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const signOut = useAuthStore((state) => state.signOut)
  const deleteAccount = useAuthStore((state) => state.deleteAccount)

  // 이 화면이 열릴 때 실행 중인 번들 버전을 싣는다.
  useEffect(() => {
    void loadCurrentVersion()
  }, [loadCurrentVersion])

  useEffect(() => {
    loadCacheDataCounts()
      .then(setCounts)
      .catch(() => {})
  }, [])

  async function handleClear(selection: CacheDataSelection): Promise<void> {
    setIsClearing(true)
    const cleared = await clearRecordGroupsAndReload(selection, props.reload ?? (() => void reloadAppAsync('데이터 삭제')))
    // 지웠으면 앱을 다시 띄운다. 서버가 지우지 못했으면 아무것도 지우지 않아 다시 누를 수 있다.
    if (cleared) return
    setIsClearing(false)
    setIsCacheClearOpen(false)
    useToastStore.getState().showError(CLEAR_DATA_FAILED_TOAST)
  }

  async function handleDeleteConfirm(): Promise<void> {
    setIsDeleting(true)
    const deleted = await deleteAccount()
    // 성공하면 로그아웃으로 로그인 화면이 서서 이 화면이 사라진다. 실패면 키가 남아 다시 누를 수 있다.
    if (deleted) {
      useToastStore.getState().showSuccess(ACCOUNT_DELETED_TOAST)
      return
    }
    setIsDeleting(false)
    setIsDeleteOpen(false)
    useToastStore.getState().showError(ACCOUNT_DELETE_FAILED_TOAST)
  }

  return (
    <>
      <ScreenScroll
        hasTabBar={false}
        header={
          <PageHeader>
            <PageHeaderTitleRow className="gap-2">
              <BackButton onPress={() => navigation.goBack()} />
              <View className="flex-row items-center">
                <Text className="text-lg font-bold text-text">앱 정보 및 계정</Text>
                <FaqButton sheet={faq} />
              </View>
            </PageHeaderTitleRow>
          </PageHeader>
        }
      >
        {/* `screen-<라우트 이름>` 은 자리표시자에게서 그대로 물려받은 계약이다. 내비게이션 테스트가
            "그 라우트로 밀면 그 화면이 열리는가"를 이 이름으로 묻는다. */}
        <View className="gap-4 px-4 pb-4" testID="screen-SettingsAbout">
          {/* 묶음 안의 카드 사이는 화면의 카드 사이와 같은 간격이고, 제목만 카드에 붙는다. */}
          <View className="gap-2">
            <SectionTitle>앱 정보</SectionTitle>
            <View className="gap-4">
              <AppUpdateSection
                state={liveUpdate}
                actions={liveUpdate}
                fallbackVersion={packageJson.version}
              />
              {/*
                Play 사용자 데이터 정책은 스토어 등록정보와 앱 안 양쪽에 개인정보 처리방침 링크를
                요구한다. 콘솔에 URL을 넣는 것만으로는 충족되지 않는다(docs/foundation/release.md).
                다만 요구하는 것은 "앱 안에 링크"이지 "첫 화면에 링크"가 아니라, 설정 고지 문구
                사이에서 이 화면의 행으로 내려왔다.

                **앱을 벗어나지 않는다**. 사본을 두지 않고 사이트 원본을 인앱 브라우저로 열 뿐이라
                "법적 문서를 두 벌로 만들지 않는다"는 원칙은 그대로다. 창을 닫으면 이 화면으로 돌아오므로
                외부 링크 행(`SettingsLinkRow`)이 아니라 chevron 행이다.
              */}
              <Card className={SETTINGS_CARD_CLASS}>
                <SettingsRow label="개인정보 처리방침" onPress={() => openInAppBrowser(PRIVACY_URL)} />
              </Card>
            </View>
          </View>

          <View className="gap-2 pt-2">
            <SectionTitle>계정</SectionTitle>
            <View className="gap-4">
              {/*
                로그아웃은 **위험 행과 다른 카드**다. 되돌릴 수 있어 지우는 행의 무리에 안 든다.
                확인은 한 번 받는다. 다시 로그인하려면 넥슨 창을 거치거나 키를 다시 붙여야 한다.
              */}
              <Card className={SETTINGS_CARD_CLASS}>
                <SettingsRow label="로그아웃" onPress={() => setIsSignOutOpen(true)} showChevron={false} />
              </Card>

              <Card className={SETTINGS_CARD_CLASS} testID="settings-card">
                <SettingsRow
                  label="데이터 삭제"
                  onPress={() => setIsCacheClearOpen(true)}
                  danger
                  showChevron={false}
                />
                <SettingsRow
                  label="계정 삭제"
                  onPress={() => setIsDeleteOpen(true)}
                  danger
                  showChevron={false}
                />
              </Card>
            </View>
          </View>
        </View>
      </ScreenScroll>

      {/* 모달은 카드 밖이자 스크롤 상자 밖의 형제다. 화면 위에 뜨는 것이라 어느 카드에도 속하지 않는다. */}
      <SignOutConfirm
        isOpen={isSignOutOpen}
        isSigningOut={isSigningOut}
        onCancel={() => setIsSignOutOpen(false)}
        onConfirm={() => {
          setIsSigningOut(true)
          void signOut()
        }}
      />
      <CacheClearConfirm
        isOpen={isCacheClearOpen}
        isClearing={isClearing}
        counts={counts}
        onConfirm={(selection) => {
          void handleClear(selection)
        }}
        onCancel={() => setIsCacheClearOpen(false)}
      />

      <DeleteAccountConfirm
        isOpen={isDeleteOpen}
        isDeleting={isDeleting}
        onConfirm={() => {
          void handleDeleteConfirm()
        }}
        onCancel={() => setIsDeleteOpen(false)}
      />
    </>
  )
}
