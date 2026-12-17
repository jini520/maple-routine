/**
 * MASPI 목록 맨 위 지수 카드의 브라우저 판. `MASPI` 라벨, 큰 종가와 그 오른쪽 전일 대비, 폭 전체의 최근 30일 꺾은선이다
 */
import { formatIndex, formatIndexSigned, toneOf, trendOf } from '@maple-routine/core/features/market/format'

import type { MaspiCard as AppMaspiCard } from '../../../../src/app/utility/maspi/MaspiCard'
import { TONE_TEXT, toneColor } from '../../../../src/app/utility/maspi/tone'
import { TABULAR_NUMS } from '../../../../src/constants/style/text-styles'
import { View } from '../../../native'
import { Text } from '../../../parts/atoms/Text'
import { SparkLine } from '../../../parts/molecules/SparkLine'
import { useThemeAppearance } from '../../../theme'

/**
 * MASPI 지수 카드
 * @example <MaspiCard maspi={maspi} />
 */
export function MaspiCard(props: Parameters<typeof AppMaspiCard>[0]): React.JSX.Element {
  const { definition } = useThemeAppearance()
  const values = props.maspi?.series.map((point) => point.value) ?? []
  const change = props.maspi?.change ?? null

  return (
    <View testID="maspi-card" className="rounded-[14px] bg-surface px-3.5 pb-3.5 pt-3">
      <Text className="text-11 font-bold text-text-muted">MASPI</Text>
      <View className="flex-row items-baseline gap-2">
        <Text testID="maspi-card-close" className="text-2xl font-bold text-text" style={TABULAR_NUMS}>
          {formatIndex(props.maspi?.close ?? null)}
        </Text>
        <Text testID="maspi-card-change" className={`text-sm font-bold ${TONE_TEXT[toneOf(change)]}`} style={TABULAR_NUMS}>
          {formatIndexSigned(change)}
        </Text>
      </View>
      <View className="mt-2.5">
        <SparkLine
          values={values}
          color={toneColor(trendOf(values), definition)}
          height={48}
          strokeWidth={2}
          inset={5}
          fillOpacity={0.12}
          endDotRadius={3}
        />
      </View>
    </View>
  )
}
