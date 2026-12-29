/**
 * MVP 등급 목록. 메이플 ID 마다 카드 하나에 ID 표시 · `변경` · 지금 등급 한 줄 · `이력 N건 보기` 가 서고, 맨 아래가
 * `매주 등급 확인` 스위치다. 이력을 다 펼치지 않는 것은 이력이 쌓이면 페이지가 끝없이 길어져서다.
 *
 * @see docs/features/mvp-grade.md 설정
 */
import { useEffect, useState } from 'react'
import { Pressable, View } from 'react-native'

import { Card, ChevronRightIcon, Switch, Text } from '../../components/atoms'
import { BackButton } from '../../components/molecules/BackButton/BackButton'
import { ErrorState } from '../../components/molecules/ErrorState/ErrorState'
import { LoadingState } from '../../components/molecules/LoadingState/LoadingState'
import { AccountRow } from '../../components/organisms/AccountSelect/AccountSelect'
import { useMapleIdNameOf } from '@maple-routine/core/features/maple-id/names'
import { PageHeader } from '../../components/templates/PageHeader/PageHeader'
import { PageHeaderTitleRow } from '../../components/templates/PageHeader/PageHeaderTitleRow'
import { FaqButton } from '../../components/organisms/FaqSheet/FaqButton'
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import { ScreenScroll } from '../../components/templates/ScreenScroll/ScreenScroll'
import { MVP_GRADE_LOAD_FAILED } from '@maple-routine/core/features/mvp-grade/settings-copy'
import { saveMvpGradeHistory } from '@maple-routine/core/features/mvp-grade/save-history'
import { useMvpGradeSettingsStore, type MvpGradeAccountView } from '@maple-routine/core/features/mvp-grade/settings-store'
import { useSettingsNavigation } from '../../hooks/useSettingsNavigation'
import { getCurrentKstDateKey } from '@maple-routine/core/lib/scheduler/reset-clock'
import { GradeChangeSheet } from '../mvp-grade/MvpGradeSheets'
import { GradeTimelineRow } from '../mvp-grade/GradeTimelineRow'
import { SETTINGS_CARD_CLASS, SETTINGS_SWITCH_ROW_CLASS } from './row-class'

export function SettingsMvpGradeScreen(): React.JSX.Element {
  const faq = useFaqSheet('settings-mvp-grade')
  const navigation = useSettingsNavigation()
  const status = useMvpGradeSettingsStore((state) => state.status)
  const accounts = useMvpGradeSettingsStore((state) => state.accounts)
  // 누른 값을 저장된 값 위에 덮는다. 스위치가 서버 답을 기다리지 않고 넘어간다.
  const weeklyOff = useMvpGradeSettingsStore((state) => state.weeklyOffPending ?? state.weeklyOff)
  const [changing, setChanging] = useState<MvpGradeAccountView | null>(null)

  useEffect(() => {
    void useMvpGradeSettingsStore.getState().load()
  }, [])

  return (
    <>
      <ScreenScroll
        hasTabBar={false}
        header={
          <PageHeader>
            <PageHeaderTitleRow className="gap-2">
              <BackButton onPress={() => navigation.goBack()} />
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
              action={{ label: '다시 시도', onClick: () => void useMvpGradeSettingsStore.getState().load() }}
            />
          )}
          {status === 'ready' &&
            accounts.map((account) => (
              <AccountCard
                key={account.accountId}
                account={account}
                onChange={() => setChanging(account)}
                onOpenHistory={() => navigation.navigate('SettingsMvpGradeHistory', { accountId: account.accountId })}
              />
            ))}

          <Card className={SETTINGS_CARD_CLASS}>
            <View className={SETTINGS_SWITCH_ROW_CLASS}>
              <Text className="shrink text-sm font-semibold text-text">매주 등급 확인</Text>
              <Switch
                on={!weeklyOff}
                label="매주 등급 확인"
                className="ml-auto"
                onToggle={() => void useMvpGradeSettingsStore.getState().setWeeklyCheck(weeklyOff)}
              />
            </View>
          </Card>
        </View>
      </ScreenScroll>

      {changing !== null && (
        <GradeChangeSheet
          history={changing.history}
          todayDateKey={getCurrentKstDateKey(new Date())}
          onSave={(history) => saveMvpGradeHistory(changing.accountId, history, new Date())}
          onClose={() => setChanging(null)}
        />
      )}
    </>
  )
}

/** ID 카드 하나. 목록을 못 받은 ID 는 표시 없이 선다. */
function AccountCard(props: {
  account: MvpGradeAccountView
  onChange: () => void
  onOpenHistory: () => void
}): React.JSX.Element {
  const nameOf = useMapleIdNameOf()
  const { account } = props
  const current = account.history[account.history.length - 1]
  const change = (
    <Pressable role="button" aria-label="변경" onPress={props.onChange} hitSlop={8} className="shrink-0 py-1">
      <Text className="text-xs font-semibold text-primary-ink">변경</Text>
    </Pressable>
  )

  return (
    <Card className="gap-1.5 p-3" testID={`mvp-grade-account-${account.accountId}`}>
      {/* ID 표시는 칸 없이 카드 머리다. 아래 두 칸이 이 ID 의 것이라는 것을 머리가 말한다. */}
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
      <Pressable
        role="button"
        onPress={props.onOpenHistory}
        className="flex-row items-center justify-between rounded-[10px] bg-card-inset px-3 py-2.5"
      >
        <Text className="text-xs font-semibold text-text-muted">이력 {account.history.length}건 보기</Text>
        <ChevronRightIcon className="h-4 w-4 text-text-muted" strokeWidth={2} aria-hidden />
      </Pressable>
    </Card>
  )
}
