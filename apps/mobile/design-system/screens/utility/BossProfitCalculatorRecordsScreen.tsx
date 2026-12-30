/**
 * 계산 기록의 브라우저 판. 저장 시각이 늦은 기록부터 날짜 · 시간 · 캐릭터 · 합계를 늘어놓는다.
 *
 * 앱은 기록과 연 기록을 계산기 스토어가 든다. 브라우저 판은 그 값을 장면 값으로 받고, 합계는 앱과 같은 core `recordTotalMeso` 로 장면의
 * 시각에 다시 센다. 기록이 금액 없이 보스 · 난이도 · 파티 값만 들기 때문이다. Figma 가 기록 줄을 따로 그려 그 조각을 `CalcRecordRow` 로도
 * 내보낸다
 */
import { recordCharactersLabel, recordTitle, recordTotalMeso } from '@maple-routine/core/features/boss-profit-calculator/records-view'
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import { formatMesoUnits } from '@maple-routine/core/lib/drop/drop-price'
import { auctionFeePercentOf, type MvpGradeKey } from '@maple-routine/core/lib/mvp/grades'
import type { BossProfitCalculatorRecord } from '@maple-routine/core/storage/boss-profit-calculator-records'

import { TABULAR_NUMS } from '../../../src/constants/style/text-styles'
import { useSceneNow } from '../../clock'
import type { DemoCharacter } from '../../demo'
import { useDesignLayout } from '../../device'
import { Pressable, View } from '../../native'
import { FileTextIcon, Trash2Icon } from '../../parts/atoms/Icon'
import { Spinner } from '../../parts/atoms/Spinner'
import { Text } from '../../parts/atoms/Text'
import { BackButton } from '../../parts/molecules/BackButton'
import { ColumnGrid } from '../../parts/molecules/ColumnGrid'
import { EmptyState } from '../../parts/molecules/EmptyState'
import { FaqButton } from '../../parts/organisms/FaqSheet'
import { PageHeader, PageHeaderTitleRow } from '../../parts/templates/PageHeader'
import { ScreenScroll } from '../../parts/templates/ScreenScroll'

/** 계산 기록 장면 하나의 값 */
export interface CalculatorRecordsScene {
  /** 저장 시각이 늦은 기록부터 */
  readonly records: readonly BossProfitCalculatorRecord[]
  /** 계산기에 열려 있는 기록 */
  readonly openedId: string | null
  /** 삭제가 서버 답을 기다리는 기록. 그 줄의 휴지통 자리에 스피너가 서고 다른 줄의 휴지통도 눌리지 않는다 */
  readonly removingId?: string | null
  /** 기록 줄의 이름을 찾는 추적 캐릭터 */
  readonly characters: readonly DemoCharacter[]
  /** 캐릭터들의 오늘 MVP 등급. 수수료 자동이 이 등급의 요율이다 */
  readonly mvpGrade: MvpGradeKey
}

function noop(): void {}

/**
 * 기록 줄 하나. 연 기록은 바탕이 `primary-tint` 이고 날짜 옆에 `열려 있음` 칩이 선다
 * @example <CalcRecordRow record={record} opened characters={characters} mvpGrade="black" />
 */
export function CalcRecordRow(props: {
  record: BossProfitCalculatorRecord
  opened: boolean
  /** 이 기록의 삭제가 서버 답을 기다리는 중 */
  removing?: boolean
  /** 어느 기록이든 삭제를 기다리는 중이라 휴지통이 눌리지 않는다 */
  locked?: boolean
  characters: readonly DemoCharacter[]
  mvpGrade: MvpGradeKey
}): React.JSX.Element {
  const { record, opened } = props
  const now = new Date(useSceneNow())
  const title = recordTitle(record.savedAt)
  const feePercent = auctionFeePercentOf(props.mvpGrade)
  const names = props.characters.map((character) => ({ ocid: character.ocid, characterName: character.name }))

  return (
    <View
      testID={`calculator-record-${record.id}`}
      className={`flex-row items-center gap-1 rounded-[14px] py-1.5 pr-1.5 ${opened ? 'bg-primary-tint' : 'bg-surface'}`}
    >
      <Pressable role="button" aria-label={`${title.date} ${title.time} 기록 열기`} onPress={noop} className="flex-1 gap-2 py-2.5 pl-[18px] pr-2">
        <View className="flex-row items-baseline gap-2">
          <Text className="text-sm font-bold text-text">{title.date}</Text>
          <Text className="text-xs text-text-muted" style={TABULAR_NUMS}>
            {title.time}
          </Text>
          {opened && (
            <View className="h-5 justify-center self-center rounded-full bg-primary px-2">
              <Text className="text-chip-sm font-bold text-on-primary">열려 있음</Text>
            </View>
          )}
        </View>
        <View className="flex-row items-center justify-between gap-2">
          <Text numberOfLines={1} className="min-w-0 shrink text-xs text-text-muted">
            {recordCharactersLabel(record, names)}
          </Text>
          <Text testID={`calculator-record-total-${record.id}`} className="text-lg font-bold text-text" style={TABULAR_NUMS}>
            {formatMesoUnits(recordTotalMeso(record, now, () => feePercent))}
          </Text>
        </View>
      </Pressable>
      <Pressable
        role="button"
        aria-label={`${title.date} ${title.time} 기록 지우기`}
        aria-busy={props.removing === true}
        disabled={props.locked === true}
        onPress={noop}
        className="h-11 w-11 items-center justify-center rounded-full"
      >
        {props.removing === true ? (
          <View testID={`calculator-record-${record.id}-busy`}>
            <Spinner size={16} />
          </View>
        ) : (
          <Trash2Icon className="h-[18px] w-[18px] text-text-muted" strokeWidth={2} aria-hidden />
        )}
      </Pressable>
    </View>
  )
}

/**
 * 계산 기록 화면
 * @example <BossProfitCalculatorRecordsScreen scene={scene} />
 */
export function BossProfitCalculatorRecordsScreen(props: { readonly scene: CalculatorRecordsScene }): React.JSX.Element {
  const { scene } = props
  const faq = useFaqSheet('utility-boss-profit-calculator-records')
  const wide = useDesignLayout().kind === 'wide'

  return (
    <ScreenScroll
      hasTabBar={false}
      header={
        <PageHeader>
          <PageHeaderTitleRow className="gap-2">
            <BackButton onPress={noop} />
            <View className="flex-row items-center">
              <Text className="text-lg font-bold text-text">계산 기록</Text>
              <FaqButton sheet={faq} />
            </View>
          </PageHeaderTitleRow>
        </PageHeader>
      }
    >
      <View testID="screen-UtilityBossProfitCalculatorRecords" className="gap-2.5 px-4 pb-4">
        {scene.records.length === 0 ? (
          <EmptyState icon={FileTextIcon} title="저장한 기록이 없어요" description="계산기에서 결과 저장을 누르면 여기에 남아요." />
        ) : (
          <>
            <Text className="px-1 pb-1.5 text-xs text-text-muted">금액은 지금 결정석 가격으로 다시 센 값입니다</Text>
            <ColumnGrid testID="calculator-record-grid" columns={wide ? 2 : 1} gapPx={10}>
              {scene.records.map((record) => (
                <CalcRecordRow
                  key={record.id}
                  record={record}
                  opened={record.id === scene.openedId}
                  removing={record.id === scene.removingId}
                  locked={scene.removingId != null}
                  characters={scene.characters}
                  mvpGrade={scene.mvpGrade}
                />
              ))}
            </ColumnGrid>
          </>
        )}
      </View>
    </ScreenScroll>
  )
}
