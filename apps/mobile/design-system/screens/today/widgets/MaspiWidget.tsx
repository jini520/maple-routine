/**
 * MASPI 한 줄 위젯의 브라우저 판. 왼쪽에 `MASPI` 와 `beta` 배지, 오른쪽에 종가와 전일 대비 화살표, 바탕 전체에 최근 30일 꺾은선과
 * 옅은 채움이다.
 *
 * 꺾은선 색은 30일 흐름, 화살표 색은 그날 등락이라 두 색이 엇갈리는 날이 있다. 값이 없으면 `0.00` 둘과 가운데의 평평한 회색 선을
 * 그린다. 위젯은 사라지지 않는다.
 *
 * 태블릿은 빠른 이동 옆의 카드다. 제목 줄 아래 왼쪽에 종가와 전일 대비, 오른쪽에 꺾은선을 둔다. 값과 색의 규칙은 폰과 같다.
 */
import { formatIndex, formatIndexArrow, toneOf, trendOf } from '@maple-routine/core/features/market/format'

import type { WidgetProps } from '../../../../src/app/today/widgets/types'
import { TONE_TEXT, toneColor } from '../../../../src/app/utility/maspi/tone'
import { TABULAR_NUMS } from '../../../../src/constants/style/text-styles'
import { isTabletLayout } from '../../../../src/lib/resolve-screen-layout'
import { useDesignLayout } from '../../../device'
import { View } from '../../../native'
import { Badge } from '../../../parts/atoms/Badge'
import { Text } from '../../../parts/atoms/Text'
import { SparkLine } from '../../../parts/molecules/SparkLine'
import { useThemeAppearance } from '../../../theme'

/** 위젯 높이. 다른 위젯보다 낮은 한 줄이라 아래 위젯을 크게 밀어내지 않는다 */
const HEIGHT = 44

export function MaspiWidget({ data }: WidgetProps): React.JSX.Element {
  const { definition } = useThemeAppearance()
  const { maspi } = data
  const values = maspi?.series.map((point) => point.value) ?? []
  const change = maspi?.change ?? null
  const drawn = values.length >= 2
  const lineColor = toneColor(trendOf(values), definition)
  const tablet = isTabletLayout(useDesignLayout())

  if (tablet) {
    return (
      <View testID="widget-maspi" className="grow justify-center gap-2 p-3">
        <View className="flex-row items-center gap-1">
          <Text className="text-11 font-bold text-text-muted">MASPI</Text>
          <Badge variant="primary" size="xs">
            beta
          </Badge>
        </View>
        <View className="flex-row items-center gap-4">
          <View className="shrink-0">
            <Text testID="widget-maspi-close" className="text-2xl font-bold text-text" style={TABULAR_NUMS}>
              {formatIndex(maspi?.close ?? null)}
            </Text>
            <Text testID="widget-maspi-change" className={`text-xs font-semibold ${TONE_TEXT[toneOf(change)]}`} style={TABULAR_NUMS}>
              {formatIndexArrow(change)}
            </Text>
          </View>
          <View className="min-w-0 flex-1">
            <SparkLine
              values={values}
              color={lineColor}
              height={48}
              strokeWidth={2}
              inset={5}
              fillOpacity={drawn ? 0.12 : undefined}
              endDotRadius={3}
            />
          </View>
        </View>
      </View>
    )
  }

  return (
    <View testID="widget-maspi" className="justify-center overflow-hidden rounded-[14px]" style={{ height: HEIGHT }}>
      <View className="absolute inset-0">
        <SparkLine
          values={values}
          color={lineColor}
          height={HEIGHT}
          strokeWidth={1.5}
          inset={8}
          fillOpacity={drawn ? 0.1 : undefined}
          lineOpacity={0.4}
        />
      </View>
      <View className="flex-row items-center gap-2 px-3">
        <View className="flex-1 flex-row items-center gap-1">
          <Text className="text-11 font-bold text-text-muted">MASPI</Text>
          <Badge variant="primary" size="xs">
            beta
          </Badge>
        </View>
        <Text testID="widget-maspi-close" className="text-sm font-bold text-text" style={TABULAR_NUMS}>
          {formatIndex(maspi?.close ?? null)}
        </Text>
        <Text testID="widget-maspi-change" className={`text-xs font-semibold ${TONE_TEXT[toneOf(change)]}`} style={TABULAR_NUMS}>
          {formatIndexArrow(change)}
        </Text>
      </View>
    </View>
  )
}
