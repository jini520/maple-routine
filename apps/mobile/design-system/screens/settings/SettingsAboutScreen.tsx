/**
 * 설정 하위 페이지 `앱 정보 및 계정` 의 브라우저 판. 위는 `앱 정보` 묶음(현재 버전 · 상태 · 업데이트 확인 · 개인정보 처리방침), 아래는
 * `계정` 묶음(로그아웃 · 데이터 삭제 · 계정 삭제)이다.
 *
 * 앱은 업데이트 상태를 라이브 업데이트 스토어에서 읽고 데이터 삭제 건수를 저장소에서 센다. 브라우저 판은 그 값을 장면 값으로 받고, 로그아웃 ·
 * 데이터 삭제 · 계정 삭제 물음은 장면이 고른 하나만 연다
 */
import type { CacheDataCounts } from '@maple-routine/core/features/settings/cache-data'
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'

import packageJson from '../../../package.json'
import { SETTINGS_CARD_CLASS } from '../../../src/app/settings/row-class'
import type { AppUpdateSectionState } from '../../../src/app/settings/AppUpdateSection'
import { View } from '../../native'
import { Card } from '../../parts/atoms/Card'
import { Text } from '../../parts/atoms/Text'
import { BackButton } from '../../parts/molecules/BackButton'
import { FaqButton } from '../../parts/organisms/FaqSheet'
import { PageHeader, PageHeaderTitleRow } from '../../parts/templates/PageHeader'
import { ScreenScroll } from '../../parts/templates/ScreenScroll'
import { AppUpdateSection } from './AppUpdateSection'
import { CacheClearConfirm } from './CacheClearConfirm'
import { DeleteAccountConfirm } from './DeleteAccountConfirm'
import { SectionTitle } from './SectionTitle'
import { SettingsRow } from './SettingsRow'
import { SignOutConfirm } from './SignOutConfirm'

/** 장면이 여는 물음 하나. 로그아웃 · 데이터 삭제 · 계정 삭제다 */
export type SettingsAboutOverlay = 'signOut' | 'cacheClear' | 'deleteAccount'

/** 앱 정보 및 계정 장면 하나의 값 */
export interface SettingsAboutScene {
  /** 업데이트 카드가 읽는 상태. `currentVersion` 이 `null` 이면 앱 패키지의 버전을 쓴다 */
  readonly liveUpdate: AppUpdateSectionState
  /** 데이터 삭제 물음의 그룹마다 지울 건수. 조회 전이면 `null` 이고 숫자 자리에 `-` 가 선다 */
  readonly counts?: CacheDataCounts | null
  readonly overlay?: SettingsAboutOverlay
}

function noop(): void {}

async function noopAsync(): Promise<void> {}

/**
 * 앱 정보 및 계정 화면
 * @example <SettingsAboutScreen scene={{ liveUpdate, overlay: 'signOut' }} />
 */
export function SettingsAboutScreen(props: { readonly scene: SettingsAboutScene }): React.JSX.Element {
  const faq = useFaqSheet('settings-about')
  const { scene } = props

  return (
    <>
      <ScreenScroll
        hasTabBar={false}
        header={
          <PageHeader>
            <PageHeaderTitleRow className="gap-2">
              <BackButton onPress={noop} />
              <View className="flex-row items-center">
                <Text className="text-lg font-bold text-text">앱 정보 및 계정</Text>
                <FaqButton sheet={faq} />
              </View>
            </PageHeaderTitleRow>
          </PageHeader>
        }
      >
        <View className="gap-4 px-4 pb-4" testID="screen-SettingsAbout">
          <View className="gap-2">
            <SectionTitle>앱 정보</SectionTitle>
            <View className="gap-4">
              <AppUpdateSection state={scene.liveUpdate} actions={{ check: noopAsync }} fallbackVersion={packageJson.version} />
              <Card className={SETTINGS_CARD_CLASS}>
                <SettingsRow label="개인정보 처리방침" onPress={noop} />
              </Card>
            </View>
          </View>

          <View className="gap-2 pt-2">
            <SectionTitle>계정</SectionTitle>
            <View className="gap-4">
              <Card className={SETTINGS_CARD_CLASS}>
                <SettingsRow label="로그아웃" onPress={noop} showChevron={false} />
              </Card>

              <Card className={SETTINGS_CARD_CLASS} testID="settings-card">
                <SettingsRow label="데이터 삭제" onPress={noop} danger showChevron={false} />
                <SettingsRow label="계정 삭제" onPress={noop} danger showChevron={false} />
              </Card>
            </View>
          </View>
        </View>
      </ScreenScroll>

      <SignOutConfirm isOpen={scene.overlay === 'signOut'} isSigningOut={false} onCancel={noop} onConfirm={noop} />
      <CacheClearConfirm isOpen={scene.overlay === 'cacheClear'} isClearing={false} counts={scene.counts ?? null} onConfirm={noop} onCancel={noop} />
      <DeleteAccountConfirm isOpen={scene.overlay === 'deleteAccount'} isDeleting={false} onConfirm={noop} onCancel={noop} />
    </>
  )
}
