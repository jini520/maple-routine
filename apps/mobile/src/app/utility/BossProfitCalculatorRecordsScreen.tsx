/**
 * 주간 보스 수입 계산기의 계산 기록. 저장 시각이 늦은 기록부터 늘어놓는다. 넓은 폭은 한 줄에 둘이다.
 *
 * 금액은 저장할 때의 값이 아니라 지금 결정석 가격으로 다시 센 값이다. 기록이 금액 없이 보스 · 난이도 · 파티 값만 들기
 * 때문이다. 기록을 누르면 그 값으로 계산기가 열리고, 지운 기록은 되살리지 못한다.
 */
import { useState } from 'react'
import { Pressable, View } from 'react-native'

import { FileTextIcon, Spinner, Text, Trash2Icon } from '../../components/atoms'
import { BackButton } from '../../components/molecules/BackButton/BackButton'
import { ColumnGrid } from '../../components/molecules/ColumnGrid/ColumnGrid'
import { EmptyState } from '../../components/molecules/EmptyState/EmptyState'
import { PageHeader } from '../../components/templates/PageHeader/PageHeader'
import { PageHeaderTitleRow } from '../../components/templates/PageHeader/PageHeaderTitleRow'
import { FaqButton } from '../../components/organisms/FaqSheet/FaqButton'
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import { ScreenScroll } from '../../components/templates/ScreenScroll/ScreenScroll'
import { TABULAR_NUMS } from '../../constants/style/text-styles'
import { recordRowOf, type CalculatorRecordRow } from '@maple-routine/core/features/boss-profit-calculator/records-view'
import { removeCalculatorRecord } from '@maple-routine/core/features/boss-profit-calculator/save'
import { useBossProfitCalculatorStore } from '@maple-routine/core/features/boss-profit-calculator/store'
import { useBossSchedule } from '@maple-routine/core/features/boss-scheduler/use-boss-schedule'
import { autoFeeFrom, useMvpGradeContext } from '@maple-routine/core/features/mvp-grade/store'
import { useScreenNavigation } from '../../hooks/useScreenNavigation'
import { useScreenLayout } from '../../lib/screen-layout'
import { formatMesoUnits } from '@maple-routine/core/lib/drop/drop-price'
import { getCurrentKstDateKey } from '@maple-routine/core/lib/scheduler/reset-clock'
import { TutorialAnchor } from '../../lib/tutorial-anchor'

export function BossProfitCalculatorRecordsScreen(): React.JSX.Element {
  const navigation = useScreenNavigation()
  const { records, openedId, openRecord } = useBossProfitCalculatorStore()
  const { characters } = useBossSchedule()
  const [now] = useState(() => new Date())
  const gradeContext = useMvpGradeContext()
  // 계산기와 같이 오늘을 센다. 수수료 자동은 캐릭터마다의 오늘 등급 요율이다.
  const todayKey = getCurrentKstDateKey(now)
  const autoFeePercentOf = (ocid: string): number | null =>
    gradeContext === null ? null : autoFeeFrom(gradeContext, ocid, todayKey).percent

  /** 서버 답을 기다리는 삭제의 기록. 그동안 다른 기록의 휴지통도 잠근다 */
  const [removingId, setRemovingId] = useState<string | null>(null)

  async function remove(id: string): Promise<void> {
    setRemovingId(id)
    await removeCalculatorRecord(id)
    setRemovingId(null)
  }

  return (
    <BossProfitCalculatorRecordsView
      records={records.map((record) => recordRowOf(record, characters, now, autoFeePercentOf))}
      openedId={openedId}
      removingId={removingId}
      onBack={() => navigation.goBack()}
      onOpen={(id) => {
        openRecord(id)
        navigation.goBack()
      }}
      onRemove={(id) => void remove(id)}
    />
  )
}

export interface BossProfitCalculatorRecordsViewProps {
  records: readonly CalculatorRecordRow[]
  openedId: string | null
  /** 서버 답을 기다리는 삭제의 기록 */
  removingId: string | null
  onBack: () => void
  onOpen: (id: string) => void
  onRemove: (id: string) => void
}

/** 값을 받아 그리기만 하는 계산 기록 화면. 실제 화면과 튜토리얼의 데모 화면이 함께 쓴다 */
export function BossProfitCalculatorRecordsView(props: BossProfitCalculatorRecordsViewProps): React.JSX.Element {
  const faq = useFaqSheet('utility-boss-profit-calculator-records')
  const { records, openedId, removingId } = props
  const kind = useScreenLayout((layout) => layout.kind)

  return (
    <ScreenScroll
      hasTabBar={false}
      header={
        <PageHeader>
          <PageHeaderTitleRow className="gap-2">
            <BackButton onPress={props.onBack} />
            <View className="flex-row items-center">
              <Text className="text-lg font-bold text-text">계산 기록</Text>
              <FaqButton sheet={faq} />
            </View>
          </PageHeaderTitleRow>
        </PageHeader>
      }
    >
      <View testID="screen-UtilityBossProfitCalculatorRecords" className="gap-2.5 px-4 pb-4">
        {records.length === 0 ? (
          <EmptyState icon={FileTextIcon} title="저장한 기록이 없어요" description="계산기에서 결과 저장을 누르면 여기에 남아요." />
        ) : (
          <>
            <Text className="px-1 pb-1.5 text-xs text-text-muted">금액은 지금 결정석 가격으로 다시 센 값입니다</Text>
            <ColumnGrid testID="calculator-record-grid" columns={kind === 'wide' ? 2 : 1} gapPx={10}>
              {records.map((record) => {
                const opened = record.id === openedId
                return (
                  <TutorialAnchor
                    key={record.id}
                    name="calculator-record"
                    testID={`calculator-record-${record.id}`}
                    className={`flex-row items-center gap-1 rounded-[14px] py-1.5 pr-1.5 ${opened ? 'bg-primary-tint' : 'bg-surface'}`}
                  >
                    <Pressable
                      role="button"
                      aria-label={`${record.date} ${record.time} 기록 열기`}
                      onPress={() => props.onOpen(record.id)}
                      className="flex-1 gap-2 py-2.5 pl-[18px] pr-2"
                    >
                      <View className="flex-row items-baseline gap-2">
                        <Text className="text-sm font-bold text-text">{record.date}</Text>
                        <Text className="text-xs text-text-muted" style={TABULAR_NUMS}>
                          {record.time}
                        </Text>
                        {opened && (
                          <View className="h-5 justify-center self-center rounded-full bg-primary px-2">
                            <Text className="text-chip-sm font-bold text-on-primary">열려 있음</Text>
                          </View>
                        )}
                      </View>
                      <View className="flex-row items-center justify-between gap-2">
                        {/* 얼굴을 늘어놓지 않는다. 캐릭터가 여럿이면 날짜와 금액 사이에 얼굴이 설 폭이 모자란다. */}
                        <Text numberOfLines={1} className="min-w-0 shrink text-xs text-text-muted">
                          {record.characters}
                        </Text>
                        <Text className="text-lg font-bold text-text" style={TABULAR_NUMS}>
                          {formatMesoUnits(record.totalMeso)}
                        </Text>
                      </View>
                    </Pressable>
                    <Pressable
                      role="button"
                      aria-label={`${record.date} ${record.time} 기록 지우기`}
                      aria-busy={removingId === record.id}
                      disabled={removingId !== null}
                      onPress={() => props.onRemove(record.id)}
                      className="h-11 w-11 items-center justify-center rounded-full"
                    >
                      {removingId === record.id ? (
                        <View testID={`calculator-record-${record.id}-busy`}>
                          <Spinner size={16} />
                        </View>
                      ) : (
                        <Trash2Icon className="h-[18px] w-[18px] text-text-muted" strokeWidth={2} aria-hidden />
                      )}
                    </Pressable>
                  </TutorialAnchor>
                )
              })}
            </ColumnGrid>
          </>
        )}
      </View>
    </ScreenScroll>
  )
}
