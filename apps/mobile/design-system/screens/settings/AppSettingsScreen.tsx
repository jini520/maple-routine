/**
 * 설정 화면의 브라우저 판. 더보기 머리의 톱니바퀴가 여는 화면이고, 제목을 단 카드 여섯과 맨 아래 출처 표기다. 태블릿은 카드를 두 열로 놓는다.
 *
 * 앱은 추적 캐릭터 · 테마 · 글자 크기 · 스케줄 관리 방법 · 기록 시작일 · 도는 번들의 버전을 스토어와 쿼리에서 읽는다. 브라우저 판은 그 값을
 * 장면 값으로 받고, 저작권 표기의 해는 장면의 시각이다. 스케줄 관리 방법 창과 기록 시작일 창은 장면이 열면 화면 위에 선다
 */
import type { DataStartChoiceRange } from '@maple-routine/core/features/cashbook/range'
import { DATA_START_LABEL, dataStartDateText } from '@maple-routine/core/features/data-start-date/copy'
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import { TRACKING_MODE_LABELS } from '@maple-routine/core/features/tracking-mode/copy'
import { formatAppVersion } from '@maple-routine/core/lib/app-version'
import { TEXT_SIZE_LABELS } from '@maple-routine/core/lib/text-size'
import type { TrackingMode } from '@maple-routine/core/storage/tracking-mode'
import type { TextSize } from '@maple-routine/core/types/text-size'

import { SETTINGS_CARD_CLASS } from '../../../src/app/settings/row-class'
import { TABULAR_NUMS } from '../../../src/constants/style/text-styles'
import { isTabletLayout } from '../../../src/lib/resolve-screen-layout'
import type { ThemeName } from '../../../src/types/theme'
import { useSceneNow } from '../../clock'
import { useDesignLayout } from '../../device'
import { DataStartDateModal } from '../data-start-date/DataStartDateModal'
import { View } from '../../native'
import { Card } from '../../parts/atoms/Card'
import { Text } from '../../parts/atoms/Text'
import { BackButton } from '../../parts/molecules/BackButton'
import { FaqButton } from '../../parts/organisms/FaqSheet'
import { PageHeader, PageHeaderTitleRow } from '../../parts/templates/PageHeader'
import { ScreenScroll } from '../../parts/templates/ScreenScroll'
import { SectionTitle } from './SectionTitle'
import { SettingsRow } from './SettingsRow'
import { TrackingModeModal } from './TrackingModeModal'
import { ValueBadge } from './ValueBadge'

/** 설정 화면 장면 하나의 값. 앱의 스토어 · 쿼리가 드는 것이다 */
export interface AppSettingsScene {
  /** 추적 캐릭터 수. 아직 못 읽었으면 `null` 이고 배지가 서지 않는다 */
  readonly trackedCount: number | null
  readonly theme: ThemeName
  readonly textSize: TextSize
  readonly trackingMode: TrackingMode
  /** 기록 시작일. 앱은 기록 시작일 스토어의 값이고, 없으면 18개월 하한이다 */
  readonly dataStartDate: string
  /** 기록 시작일 창에서 고를 수 있는 날 */
  readonly dataStartRange: DataStartChoiceRange
  /** 도는 번들의 버전. `1.0.14+1` 처럼 `package.json` 표기이고 화면에는 `1.0.14(1)` 로 선다 */
  readonly version: string
  /** 화면 위에 연 창 */
  readonly overlay?: 'tracking-mode' | 'data-start-date'
}

function noop(): void {}

/** 이동 행의 대표값. 고를 수 있는 값이 아니라 안을 미리 보여주는 값이라 평문이다 */
function SummaryValue(props: { children: React.ReactNode }): React.JSX.Element {
  return (
    <Text style={TABULAR_NUMS} className="text-sm text-text-muted">
      {props.children}
    </Text>
  )
}

/**
 * 설정 화면
 * @example <AppSettingsScreen scene={{ trackedCount: 6, theme: '머쉬맘', textSize: 'default', trackingMode: 'auto', dataStartDate, dataStartRange, version: '1.0.14+1' }} />
 */
export function AppSettingsScreen(props: { readonly scene: AppSettingsScene }): React.JSX.Element {
  const { scene } = props
  const faq = useFaqSheet('app-settings')
  const displayedVersion = formatAppVersion(scene.version)
  const year = new Date(useSceneNow()).getFullYear()
  const isTablet = isTabletLayout(useDesignLayout())

  const alertSection = (
    <View className="gap-2">
      <SectionTitle>알림</SectionTitle>
      <Card className={SETTINGS_CARD_CLASS} testID="app-settings-card">
        <SettingsRow label="알림 설정" onPress={noop} />
      </Card>
    </View>
  )

  const accountSection = (
    <View className="gap-2">
      <SectionTitle>계정 · 캐릭터 · 보스</SectionTitle>
      <Card className={SETTINGS_CARD_CLASS} testID="app-settings-card">
        <SettingsRow label="계정 관리" onPress={noop} />
        <SettingsRow
          label="캐릭터 관리"
          onPress={noop}
          rightContent={scene.trackedCount === null ? undefined : <ValueBadge>{scene.trackedCount}개</ValueBadge>}
        />
        <SettingsRow label="보스 관리" onPress={noop} />
      </Card>
    </View>
  )

  const appearanceSection = (
    <View className="gap-2">
      <SectionTitle>테마 · 글자 크기 · 하단 탭</SectionTitle>
      <Card className={SETTINGS_CARD_CLASS} testID="app-settings-card">
        <SettingsRow label="테마" onPress={noop} rightContent={<ValueBadge>{scene.theme}</ValueBadge>} />
        <SettingsRow label="글자 크기" onPress={noop} rightContent={<ValueBadge>{TEXT_SIZE_LABELS[scene.textSize]}</ValueBadge>} />
        <SettingsRow label="하단 탭 순서" onPress={noop} />
      </Card>
    </View>
  )

  const mvpSection = (
    <View className="gap-2">
      <SectionTitle>MVP 등급</SectionTitle>
      <Card className={SETTINGS_CARD_CLASS} testID="app-settings-card">
        <SettingsRow label="MVP 등급" onPress={noop} />
      </Card>
    </View>
  )

  const scheduleSection = (
    <View className="gap-2">
      <SectionTitle>스케줄</SectionTitle>
      <Card className={SETTINGS_CARD_CLASS} testID="app-settings-card">
        <SettingsRow
          label="스케줄 관리 방법"
          onPress={noop}
          rightContent={<ValueBadge>{TRACKING_MODE_LABELS[scene.trackingMode]}</ValueBadge>}
        />
      </Card>
    </View>
  )

  const dataSection = (
    <View className="gap-2">
      <SectionTitle>앱 데이터</SectionTitle>
      <Card className={SETTINGS_CARD_CLASS} testID="app-settings-card">
        <SettingsRow label={DATA_START_LABEL} onPress={noop} rightContent={<ValueBadge>{dataStartDateText(scene.dataStartDate)}</ValueBadge>} />
        <SettingsRow label="앱 정보 및 계정" onPress={noop} rightContent={<SummaryValue>{displayedVersion}</SummaryValue>} />
      </Card>
    </View>
  )

  return (
    <View className="flex-1">
      <ScreenScroll
        hasTabBar={false}
        header={
          <PageHeader>
            <PageHeaderTitleRow className="gap-2">
              <BackButton onPress={noop} />
              <View className="flex-row items-center">
                <Text className="text-lg font-bold text-text">설정</Text>
                <FaqButton sheet={faq} />
              </View>
            </PageHeaderTitleRow>
          </PageHeader>
        }
      >
        <View className="gap-4 px-4 pb-4" testID="screen-AppSettings">
          {isTablet ? (
            <View className="flex-row items-start gap-4">
              <View testID="app-settings-left" className="min-w-0 flex-1 gap-4">
                {alertSection}
                {accountSection}
                {scheduleSection}
              </View>
              <View testID="app-settings-right" className="min-w-0 flex-1 gap-4">
                {appearanceSection}
                {mvpSection}
                {dataSection}
              </View>
            </View>
          ) : (
            <>
              {alertSection}
              {accountSection}
              {appearanceSection}
              {mvpSection}
              {scheduleSection}
              {dataSection}
            </>
          )}

          <View className="gap-1 pt-4" testID="settings-footer">
            <Text className="text-center text-xs text-text-disabled">v{displayedVersion}</Text>
            <Text className="text-center text-xs text-text-disabled">© {year} 메이플 루틴</Text>
            <Text className="text-center text-xs text-text-disabled">Data based on NEXON Open API</Text>
            <Text className="text-center text-xs text-text-disabled">Maple Routine is not associated with NEXON Korea</Text>
          </View>
        </View>
      </ScreenScroll>

      {scene.overlay === 'tracking-mode' && <TrackingModeModal mode={scene.trackingMode} onClose={noop} />}
      {scene.overlay === 'data-start-date' && (
        <DataStartDateModal onClose={noop} current={scene.dataStartDate} scene={{ selected: scene.dataStartDate, range: scene.dataStartRange }} />
      )}
    </View>
  )
}
