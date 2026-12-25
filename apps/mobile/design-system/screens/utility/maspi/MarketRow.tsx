/**
 * MASPI 목록 아이템 줄의 브라우저 판. 카드 하나에 그림 · 이름 · 기준가와 전일 대비 · 범위, 오른쪽에 최근 30일 작은 꺾은선이다.
 *
 * Figma 는 줄 안의 작은 꺾은선을 아이템마다 따로 그렸다. 그래서 그 조각을 `MarketSpark` 로도 내보낸다
 */
import { marketItemFace } from '@maple-routine/core/features/market/catalog'
import { formatChangePct, formatMarketRange, toneOf, trendOf } from '@maple-routine/core/features/market/format'
import { getAssetImage } from '@maple-routine/core/lib/assets/asset-lookup'
import { formatMesoUnits } from '@maple-routine/core/lib/drop/drop-price'

import type { MarketItemIcon as AppMarketItemIcon, MarketRow as AppMarketRow } from '../../../../src/app/utility/maspi/MarketRow'
import { TONE_TEXT, toneColor } from '../../../../src/app/utility/maspi/tone'
import { TABULAR_NUMS } from '../../../../src/constants/style/text-styles'
import { imageUri } from '../../../image'
import { Pressable, View } from '../../../native'
import { Text } from '../../../parts/atoms/Text'
import { SparkLine } from '../../../parts/molecules/SparkLine'
import { useThemeAppearance } from '../../../theme'

/** 아이템 그림 한 변 */
const ICON_SIZE = 32
/** 작은 꺾은선의 폭 */
const SPARK_WIDTH = 64

/**
 * 아이템 그림. 그림이 없으면 자리만 지켜 이름의 시작점이 줄마다 갈리지 않게 한다
 * @example <MarketItemIcon iconAssetId={face.iconAssetId} />
 */
export function MarketItemIcon(props: Parameters<typeof AppMarketItemIcon>[0]): React.JSX.Element {
  const icon = getAssetImage(props.iconAssetId)
  const size = { width: ICON_SIZE, height: ICON_SIZE }
  return icon === null ? <View style={size} /> : <img src={imageUri(icon)} alt="" aria-hidden style={{ ...size, objectFit: 'contain' }} />
}

/**
 * 줄 오른쪽의 최근 30일 작은 꺾은선. 색은 30일 동안의 흐름이다
 * @example <MarketSpark spark={entry.spark} />
 */
export function MarketSpark(props: { spark: readonly number[] }): React.JSX.Element {
  const { definition } = useThemeAppearance()
  return (
    <View style={{ width: SPARK_WIDTH }}>
      <SparkLine values={props.spark} color={toneColor(trendOf(props.spark), definition)} height={32} strokeWidth={1.5} inset={3} />
    </View>
  )
}

/**
 * MASPI 목록의 아이템 줄
 * @example <MarketRow entry={entry} onPress={noop} />
 */
export function MarketRow(props: Parameters<typeof AppMarketRow>[0]): React.JSX.Element {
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
      <MarketSpark spark={entry.spark} />
    </Pressable>
  )
}
