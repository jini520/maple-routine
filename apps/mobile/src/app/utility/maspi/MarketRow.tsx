/**
 * MASPI 목록의 아이템 줄. 카드 하나에 그림 · 이름 · 기준가와 전일 대비 · 범위, 오른쪽에 최근 30일 작은 꺾은선이다.
 */
import { Image, Pressable, View } from 'react-native'

import { Text } from '../../../components/atoms'
import { SparkLine } from '../../../components/molecules/SparkLine/SparkLine'
import { TABULAR_NUMS } from '../../../constants/style/text-styles'
import { marketItemFace } from '@maple-routine/core/features/market/catalog'
import { formatChangePct, formatMarketRange, toneOf, trendOf } from '@maple-routine/core/features/market/format'
import { getAssetImage } from '@maple-routine/core/lib/assets/asset-lookup'
import { formatMesoUnits } from '@maple-routine/core/lib/drop/drop-price'
import type { MarketEntry } from '@maple-routine/core/server/market'
import { useThemeAppearance } from '../../../theme/context'
import { TONE_TEXT, toneColor } from './tone'

/** 아이템 그림 한 변 */
const ICON_SIZE = 32

/**
 * 아이템 그림. 그림이 없으면 자리만 지켜 이름의 시작점이 줄마다 갈리지 않게 한다.
 * 원본 비율 그대로 둔다. 상자에 맞춰 늘리면 도트가 뭉갠다.
 */
export function MarketItemIcon(props: { iconAssetId: string | null }): React.JSX.Element {
  const icon = getAssetImage(props.iconAssetId)
  const size = { width: ICON_SIZE, height: ICON_SIZE }
  return icon === null ? <View style={size} /> : <Image source={icon} style={size} resizeMode="contain" aria-hidden />
}

export function MarketRow(props: {
  entry: MarketEntry
  /** 오른쪽 열이 이 줄의 상세를 그리고 있는가. 줄이 상세 화면을 여는 폰은 주지 않는다 */
  selected?: boolean
  onPress: () => void
}): React.JSX.Element {
  const { definition } = useThemeAppearance()
  const { entry } = props
  const face = marketItemFace(entry.itemKey)

  return (
    <Pressable
      testID={`market-row-${entry.itemKey}`}
      role="button"
      aria-label={face.name}
      aria-selected={props.selected}
      onPress={props.onPress}
      className={`flex-row items-center gap-2.5 rounded-[14px] py-3 pl-3 pr-2.5 ${props.selected === true ? 'bg-primary-tint' : 'bg-surface'}`}
    >
      <MarketItemIcon iconAssetId={face.iconAssetId} />
      <View className="min-w-0 flex-1">
        <Text className="text-sm font-semibold text-text">{face.name}</Text>
        <View className="flex-row items-baseline gap-1.5">
          <Text className="text-sm font-bold text-text" style={TABULAR_NUMS}>
            {formatMesoUnits(entry.price)}
          </Text>
          <Text className={`text-xs font-semibold ${TONE_TEXT[toneOf(entry.changePct)]}`} style={TABULAR_NUMS}>
            {formatChangePct(entry.changePct)}
          </Text>
        </View>
        <Text className="text-xs text-text-muted" style={TABULAR_NUMS}>
          범위 {formatMarketRange(entry.low, entry.high)}
        </Text>
      </View>
      <View style={{ width: 64 }}>
        <SparkLine values={entry.spark} color={toneColor(trendOf(entry.spark), definition)} height={32} strokeWidth={1.5} inset={3} />
      </View>
    </Pressable>
  )
}
