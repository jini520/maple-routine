/**
 * 메이플 ID 하나의 MVP 등급 이력 브라우저 판. 위 카드가 지금 등급과 `등급 변경` 이고, 아래가 이력 전체의 타임라인이다. 해가 바뀌는 자리에
 * 연도 줄이 선다.
 *
 * 앱은 그 ID 의 이력을 MVP 등급 설정 스토어에서 찾는다. 브라우저 판은 그 ID 를 장면 값으로 받는다. 등급 변경 · 기록 고치기 시트와 기록
 * 삭제 물음은 열지 않는다
 */
import { Fragment } from 'react'

import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import { useMapleIdNameOf } from '@maple-routine/core/features/maple-id/names'
import { MVP_GRADE_DELETE_COPY, mvpGradeDeleteNoteOf } from '@maple-routine/core/features/mvp-grade/settings-copy'
import type { MvpGradeAccountView } from '@maple-routine/core/features/mvp-grade/settings-store'
import { formatDayLabel } from '@maple-routine/core/lib/calendar'
import { mvpBenefitText } from '@maple-routine/core/lib/mvp/grades'
import type { MvpGradeEntry } from '@maple-routine/core/lib/mvp/history'

import { Pressable, View } from '../../native'
import { Card } from '../../parts/atoms/Card'
import { AlertTriangleIcon } from '../../parts/atoms/Icon'
import { Text } from '../../parts/atoms/Text'
import { BackButton } from '../../parts/molecules/BackButton'
import { MvpPlate } from '../../parts/molecules/MvpPlate'
import { AccountRow } from '../../parts/organisms/AccountSelect'
import { FaqButton } from '../../parts/organisms/FaqSheet'
import { NoticeModal } from '../../parts/organisms/NoticeModal'
import { PageHeader, PageHeaderTitleRow } from '../../parts/templates/PageHeader'
import { ScreenScroll } from '../../parts/templates/ScreenScroll'
import { GradeTimelineRow } from '../mvp-grade/GradeTimelineRow'

/** MVP 등급 이력 장면 하나의 값 */
export interface SettingsMvpGradeHistoryScene {
  /** 연 메이플 ID 의 이력. `undefined` 는 목록에 없는 ID 라 빈 화면이다 */
  readonly account: MvpGradeAccountView | undefined
}

function noop(): void {}

/**
 * MVP 등급 이력 화면
 * @example <SettingsMvpGradeHistoryScreen scene={{ account }} />
 */
export function SettingsMvpGradeHistoryScreen(props: { readonly scene: SettingsMvpGradeHistoryScene }): React.JSX.Element {
  const nameOf = useMapleIdNameOf()
  const faq = useFaqSheet('settings-mvp-grade-history')
  const { account } = props.scene

  const history = account?.history ?? []
  const current = history[history.length - 1]
  const newestFirst = [...history].reverse()

  return (
    <ScreenScroll
      hasTabBar={false}
      header={
        <PageHeader>
          <PageHeaderTitleRow className="gap-2">
            <BackButton onPress={noop} />
            <View className="flex-row items-center">
              <Text className="text-lg font-bold text-text">MVP 등급 이력</Text>
              <FaqButton sheet={faq} />
            </View>
          </PageHeaderTitleRow>
        </PageHeader>
      }
    >
      <View className="gap-4 px-4 pb-4" testID="screen-SettingsMvpGradeHistory">
        {account !== undefined && (
          <>
            <Card className="gap-2 p-3">
              <View className="px-1 pt-0.5">
                {account.summary === null ? (
                  <Text className="text-sm font-semibold text-text">{nameOf(account.accountId)}</Text>
                ) : (
                  <AccountRow summary={account.summary} portraitUrl={account.portraitUrl} />
                )}
              </View>
              {current !== undefined && (
                <View testID="mvp-grade-now" className="gap-1.5 rounded-[10px] bg-card-inset px-3 py-2.5">
                  <View className="flex-row items-center justify-between gap-2">
                    <Text className="text-xs text-text-muted">지금 등급</Text>
                    <MvpPlate grade={current.grade} height={18} />
                  </View>
                  <Text className="self-end text-xs text-text-muted">{mvpBenefitText(current.grade)}</Text>
                  <Text className="self-end text-11 text-text-muted">{formatDayLabel(current.startDate)}부터</Text>
                </View>
              )}
              <Pressable role="button" onPress={noop} className="items-center rounded-full bg-card-inset px-4 py-2">
                <Text className="text-xs font-semibold text-text">등급 변경</Text>
              </Pressable>
            </Card>

            <View className="gap-2">
              <View className="flex-row items-center justify-between px-1">
                <Text className="text-sm font-bold text-text">이력 {history.length}건</Text>
              </View>
              <Card className="px-5" testID="mvp-grade-timeline">
                <View className="py-1.5">
                  {newestFirst.map((entry, index) => {
                    const year = entry.startDate.slice(0, 4)
                    const newYear = index === 0 || newestFirst[index - 1]?.startDate.slice(0, 4) !== year
                    return (
                      <Fragment key={entry.startDate}>
                        {newYear && (
                          <Text className={`pl-[22px] text-11 font-bold text-text-muted ${index === 0 ? 'pb-0.5 pt-1' : 'pb-0.5 pt-3'}`}>{year}</Text>
                        )}
                        <GradeTimelineRow
                          entry={entry}
                          isNow={index === 0}
                          connector={index < newestFirst.length - 1}
                          plateHeight={15}
                          onPress={noop}
                        />
                      </Fragment>
                    )
                  })}
                </View>
              </Card>
            </View>
          </>
        )}
      </View>
    </ScreenScroll>
  )
}

/**
 * 기록 고치기 시트의 `이 기록 지우기` 가 띄우는 물음. 창 섹션이 그리게 창만 따로 내보낸다
 * @param props.entry 지울 기록
 * @example <MvpGradeDeleteNotice entry={{ startDate: '2026-07-30', grade: 'black' }} />
 */
export function MvpGradeDeleteNotice(props: { readonly entry: MvpGradeEntry }): React.JSX.Element {
  return (
    <NoticeModal
      testId="mvp-grade-delete"
      icon={AlertTriangleIcon}
      tone="error"
      title={MVP_GRADE_DELETE_COPY.title}
      description={mvpGradeDeleteNoteOf(props.entry)}
      action={{ label: MVP_GRADE_DELETE_COPY.keep, onPress: noop }}
      secondaryAction={{ label: MVP_GRADE_DELETE_COPY.remove, danger: true, onPress: noop }}
      onClose={noop}
    />
  )
}
