/**
 * MVP 등급 목록의 브라우저 판. 메이플 ID 마다 카드 하나에 ID 표시 · `변경` · 지금 등급 한 줄 · `이력 N건 보기` 가 서고, 맨 아래가
 * `매주 등급 확인` 스위치다.
 *
 * 앱은 목록과 스위치를 MVP 등급 설정 스토어에서 읽는다. 브라우저 판은 그 값을 장면 값으로 받는다. 등급 변경 시트는 열지 않는다
 */
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import { useMapleIdNameOf } from '@maple-routine/core/features/maple-id/names'
import { MVP_GRADE_LOAD_FAILED } from '@maple-routine/core/features/mvp-grade/settings-copy'
import type { MvpGradeAccountView } from '@maple-routine/core/features/mvp-grade/settings-store'

import { SETTINGS_CARD_CLASS, SETTINGS_SWITCH_ROW_CLASS } from '../../../src/app/settings/row-class'
import { Pressable, View } from '../../native'
import { Card } from '../../parts/atoms/Card'
import { ChevronRightIcon } from '../../parts/atoms/Icon'
import { Switch } from '../../parts/atoms/Switch'
import { Text } from '../../parts/atoms/Text'
import { BackButton } from '../../parts/molecules/BackButton'
import { ErrorState } from '../../parts/molecules/ErrorState'
import { LoadingState } from '../../parts/molecules/LoadingState'
import { AccountRow } from '../../parts/organisms/AccountSelect'
import { FaqButton } from '../../parts/organisms/FaqSheet'
import { PageHeader, PageHeaderTitleRow } from '../../parts/templates/PageHeader'
import { ScreenScroll } from '../../parts/templates/ScreenScroll'
import { GradeTimelineRow } from '../mvp-grade/GradeTimelineRow'

/** MVP 등급 목록 장면 하나의 값. 앱의 MVP 등급 설정 스토어가 드는 것이다 */
export interface SettingsMvpGradeScene {
  /** 목록을 읽은 상태. `idle` · `loading` 은 불러오는 중이다 */
  readonly status: 'idle' | 'loading' | 'ready' | 'failed'
  /** 메이플 ID 마다의 이력. 추적 캐릭터의 ID 가 앞이다 */
  readonly accounts: readonly MvpGradeAccountView[]
  /** `매주 등급 확인` 을 껐나 */
  readonly weeklyOff: boolean
}

function noop(): void {}

/**
 * MVP 등급 화면
 * @example <SettingsMvpGradeScreen scene={{ status: 'ready', accounts, weeklyOff: false }} />
 */
export function SettingsMvpGradeScreen(props: { readonly scene: SettingsMvpGradeScene }): React.JSX.Element {
  const faq = useFaqSheet('settings-mvp-grade')
  const { status, accounts, weeklyOff } = props.scene

  return (
    <ScreenScroll
      hasTabBar={false}
      header={
        <PageHeader>
          <PageHeaderTitleRow className="gap-2">
            <BackButton onPress={noop} />
            <View className="flex-row items-center">
              <Text className="text-lg font-bold text-text">MVP 등급</Text>
              <FaqButton sheet={faq} />
            </View>
          </PageHeaderTitleRow>
        </PageHeader>
      }
    >
      <View className="gap-4 px-4 pb-4" testID="screen-SettingsMvpGrade">
        {(status === 'idle' || status === 'loading') && <LoadingState size="page" message="불러오고 있어요" />}
        {status === 'failed' && (
          <ErrorState
            title={MVP_GRADE_LOAD_FAILED.title}
            description={MVP_GRADE_LOAD_FAILED.description}
            action={{ label: '다시 시도', onClick: noop }}
          />
        )}
        {status === 'ready' && accounts.map((account) => <AccountCard key={account.accountId} account={account} />)}

        <Card className={SETTINGS_CARD_CLASS}>
          <View className={SETTINGS_SWITCH_ROW_CLASS}>
            <Text className="shrink text-sm font-semibold text-text">매주 등급 확인</Text>
            <Switch on={!weeklyOff} label="매주 등급 확인" className="ml-auto" onToggle={noop} />
          </View>
        </Card>
      </View>
    </ScreenScroll>
  )
}

/** ID 카드 하나. 목록을 못 받은 ID 는 표시 없이 선다 */
function AccountCard(props: { account: MvpGradeAccountView }): React.JSX.Element {
  const nameOf = useMapleIdNameOf()
  const { account } = props
  const current = account.history[account.history.length - 1]
  const change = (
    <Pressable role="button" aria-label="변경" onPress={noop} hitSlop={8} className="shrink-0 py-1">
      <Text className="text-xs font-semibold text-primary-ink">변경</Text>
    </Pressable>
  )

  return (
    <Card className="gap-1.5 p-3" testID={`mvp-grade-account-${account.accountId}`}>
      <View className="px-1 pb-1 pt-0.5">
        {account.summary === null ? (
          <View className="flex-row items-center justify-between gap-2.5">
            <Text className="text-sm font-semibold text-text">{nameOf(account.accountId)}</Text>
            {change}
          </View>
        ) : (
          <AccountRow summary={account.summary} portraitUrl={account.portraitUrl} trailing={change} />
        )}
      </View>
      {current !== undefined && (
        <View className="rounded-[10px] bg-card-inset px-3">
          <GradeTimelineRow entry={current} isNow connector={false} plateHeight={16} />
        </View>
      )}
      <Pressable role="button" onPress={noop} className="flex-row items-center justify-between rounded-[10px] bg-card-inset px-3 py-2.5">
        <Text className="text-xs font-semibold text-text-muted">이력 {account.history.length}건 보기</Text>
        <ChevronRightIcon className="h-4 w-4 text-text-muted" strokeWidth={2} aria-hidden />
      </Pressable>
    </Card>
  )
}
