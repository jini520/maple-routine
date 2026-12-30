/**
 * 메이플 ID 하나의 MVP 등급 이력. 위 카드가 지금 등급과 `등급 변경` 이고, 아래가 이력 전체의 타임라인이다.
 * 해가 바뀌는 자리에 연도 줄이 서서 길어져도 어디쯤인지 읽힌다. 줄을 누르면 그 기록을 고친다.
 *
 * @see docs/features/mvp-grade.md 설정
 */
import { Fragment, useState } from 'react'
import { Pressable, View } from 'react-native'

import { AlertTriangleIcon, Card, Text } from '../../components/atoms'
import { BackButton } from '../../components/molecules/BackButton/BackButton'
import { MvpPlate } from '../../components/molecules/MvpPlate/MvpPlate'
import { AccountRow } from '../../components/organisms/AccountSelect/AccountSelect'
import { useMapleIdNameOf } from '@maple-routine/core/features/maple-id/names'
import { NoticeModal } from '../../components/organisms/NoticeModal/NoticeModal'
import { PageHeader } from '../../components/templates/PageHeader/PageHeader'
import { PageHeaderTitleRow } from '../../components/templates/PageHeader/PageHeaderTitleRow'
import { FaqButton } from '../../components/organisms/FaqSheet/FaqButton'
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import { isSaveRejected } from '@maple-routine/core/features/manual-save/run'
import { ScreenScroll } from '../../components/templates/ScreenScroll/ScreenScroll'
import { MVP_GRADE_DELETE_COPY, mvpGradeDeleteNoteOf } from '@maple-routine/core/features/mvp-grade/settings-copy'
import { saveMvpGradeHistory } from '@maple-routine/core/features/mvp-grade/save-history'
import { useMvpGradeSettingsStore } from '@maple-routine/core/features/mvp-grade/settings-store'
import { useSettingsNavigation } from '../../hooks/useSettingsNavigation'
import { formatDayLabel } from '@maple-routine/core/lib/calendar'
import { mvpBenefitText } from '@maple-routine/core/lib/mvp/grades'
import { removeGradeEntry, type MvpGradeEntry } from '@maple-routine/core/lib/mvp/history'
import { getCurrentKstDateKey } from '@maple-routine/core/lib/scheduler/reset-clock'
import { GradeChangeSheet, GradeEditSheet } from '../mvp-grade/MvpGradeSheets'
import { GradeTimelineRow } from '../mvp-grade/GradeTimelineRow'

type Sheet = { kind: 'change' } | { kind: 'edit'; startDate: string }

export function SettingsMvpGradeHistoryScreen(props: {
  route?: { params?: { accountId?: string } }
}): React.JSX.Element {
  const nameOf = useMapleIdNameOf()
  const faq = useFaqSheet('settings-mvp-grade-history')
  const navigation = useSettingsNavigation()
  const accountId = props.route?.params?.accountId
  const account = useMvpGradeSettingsStore((state) => state.accounts.find((entry) => entry.accountId === accountId))
  const [sheet, setSheet] = useState<Sheet | null>(null)
  const [deleting, setDeleting] = useState<MvpGradeEntry | null>(null)
  const [removing, setRemoving] = useState(false)

  const history = account?.history ?? []
  const current = history[history.length - 1]
  const newestFirst = [...history].reverse()
  const today = getCurrentKstDateKey(new Date())

  function save(next: MvpGradeEntry[]): Promise<void> {
    return saveMvpGradeHistory(accountId as string, next, new Date())
  }

  /** 기록을 지우고 서버가 받은 뒤에 확인 창을 닫는 함수. 실패하면 창을 지키고, 다른 기기 때문에 거절된 저장만 닫는다. */
  async function remove(entry: MvpGradeEntry): Promise<void> {
    if (removing) return
    setRemoving(true)
    try {
      await save(removeGradeEntry(history, entry.startDate))
    } catch (error) {
      if (!isSaveRejected(error)) return
    } finally {
      setRemoving(false)
    }
    setDeleting(null)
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
                {/* 테두리 알약 대신 칸 색으로 칠한다. 테두리를 쓰지 않는 원칙이 버튼에도 같다. */}
                <Pressable
                  role="button"
                  onPress={() => setSheet({ kind: 'change' })}
                  className="items-center rounded-full bg-card-inset px-4 py-2"
                >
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
                            <Text
                              className={`pl-[22px] text-11 font-bold text-text-muted ${index === 0 ? 'pb-0.5 pt-1' : 'pb-0.5 pt-3'}`}
                            >
                              {year}
                            </Text>
                          )}
                          <GradeTimelineRow
                            entry={entry}
                            isNow={index === 0}
                            connector={index < newestFirst.length - 1}
                            plateHeight={15}
                            onPress={() => setSheet({ kind: 'edit', startDate: entry.startDate })}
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

      {sheet?.kind === 'change' && (
        <GradeChangeSheet history={history} todayDateKey={today} onSave={save} onClose={() => setSheet(null)} />
      )}
      {sheet?.kind === 'edit' && (
        <GradeEditSheet
          history={history}
          startDate={sheet.startDate}
          todayDateKey={today}
          onSave={save}
          onDelete={() => {
            // 시트를 먼저 닫는다. 확인 창이 시트 위에 서면 두 겹이 되고 되돌릴 수 없는 일을 묻는 자리가 가린다.
            setDeleting(history.find((entry) => entry.startDate === sheet.startDate) ?? null)
            setSheet(null)
          }}
          onClose={() => setSheet(null)}
        />
      )}

      {deleting !== null && (
        <NoticeModal
          testId="mvp-grade-delete"
          icon={AlertTriangleIcon}
          tone="error"
          title={MVP_GRADE_DELETE_COPY.title}
          description={mvpGradeDeleteNoteOf(deleting)}
          action={{ label: MVP_GRADE_DELETE_COPY.keep, onPress: () => setDeleting(null), disabled: removing }}
          secondaryAction={{
            label: MVP_GRADE_DELETE_COPY.remove,
            danger: true,
            busy: removing,
            onPress: () => void remove(deleting),
          }}
          closeDisabled={removing}
          onClose={() => setDeleting(null)}
        />
      )}
    </>
  )
}
