/**
 * 기록 시작일 날짜 줄의 브라우저 판. 온보딩 단계 · 업데이트 뒤 창 · 설정 창이 함께 쓴다.
 *
 * 앱은 줄을 누르면 달력을 연다. 브라우저 판은 줄만 그리고, 달력을 연 장면은 페이지 정의가 이 줄의 날짜 칸을 재어 그 아래에 띄운다
 */
import type { DataStartChoiceRange } from '@maple-routine/core/features/cashbook/range'
import { DATA_START_LABEL, dataStartDateText } from '@maple-routine/core/features/data-start-date/copy'

import { View } from '../../native'
import { Text } from '../../parts/atoms/Text'
import { DateSelect } from '../../parts/molecules/DateSelect'

/**
 * 기록 시작일 날짜 줄
 * @example <DataStartDateRow dateKey="2025-05-29" range={{ min: '2025-05-29', max: '2026-11-26' }} onChange={noop} tone="bg-surface" />
 */
export function DataStartDateRow(props: {
  readonly dateKey: string
  /** 고를 수 있는 날. 앱은 `null` 이면 달력을 열지 않는다 */
  readonly range: DataStartChoiceRange | null
  readonly onChange: (dateKey: string) => void
  /** 줄 바탕. 화면 위 카드에서는 `bg-surface`, 창 안에서는 `bg-card-inset` */
  readonly tone: string
}): React.JSX.Element {
  return (
    <View className={`flex-row items-center justify-between gap-2 rounded-[10px] px-3 py-2.5 ${props.tone}`}>
      <Text className="text-sm font-semibold text-text">{DATA_START_LABEL}</Text>
      <DateSelect dateKey={props.dateKey} text={dataStartDateText(props.dateKey)} label={DATA_START_LABEL} onPress={() => {}} testID="data-start-date-value" />
    </View>
  )
}
