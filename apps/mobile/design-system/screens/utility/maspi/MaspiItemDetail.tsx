/**
 * MASPI 상세 내용의 브라우저 판. 카드 밖 위에 아이템 그림 · 이름 · 큰 기준가 · 전일 대비 칩, 그 아래 그래프 카드와 범위 · 거래 칸이다.
 *
 * 폰은 상세 화면이, 태블릿은 목록 화면의 오른쪽 열이 그린다. 고른 기간은 장면이 준다
 */
import { marketItemFace } from '@maple-routine/core/features/market/catalog'
import {
  formatChangePct,
  formatMarketRange,
  MARKET_EMPTY_TITLE,
  MARKET_GRADE_LABELS,
  MARKET_PERIODS,
  sliceSeries,
  toneOf,
  type MarketPeriod,
} from '@maple-routine/core/features/market/format'
import { formatMesoUnits } from '@maple-routine/core/lib/drop/drop-price'
import type { MarketItemResponse } from '@maple-routine/core/server/market'

import { TONE_BADGE } from '../../../../src/app/utility/maspi/tone'
import { TABULAR_NUMS } from '../../../../src/constants/style/text-styles'
import { View } from '../../../native'
import { Badge } from '../../../parts/atoms/Badge'
import { ChartLineIcon } from '../../../parts/atoms/Icon'
import { Text } from '../../../parts/atoms/Text'
import { EmptyState } from '../../../parts/molecules/EmptyState'
import { InsetRow } from '../../../parts/molecules/InsetRow'
import { LoadingState } from '../../../parts/molecules/LoadingState'
import { Segment } from '../../../parts/molecules/Segment'
import { MarketChart } from './MarketChart'
import { MarketItemIcon } from './MarketRow'

/** MASPI 상세 하나의 값 */
export interface MaspiItemScene {
  readonly itemKey: string
  /** 받은 시세. `undefined` 는 아직 받는 중이고 `null` 은 신뢰 시세가 없는 것이다 */
  readonly market: MarketItemResponse | null | undefined
  readonly period: MarketPeriod
}

function noop(): void {}

/**
 * MASPI 상세의 내용
 * @example <MaspiItemDetail scene={{ itemKey: 'faith_whetstone', market, period: '30일' }} />
 */
export function MaspiItemDetail(props: { readonly scene: MaspiItemScene }): React.JSX.Element {
  const { itemKey, market, period } = props.scene
  const face = marketItemFace(itemKey)

  return (
    <>
      <View className="gap-1.5 px-0.5 pt-1">
        <View className="flex-row items-center gap-2">
          <MarketItemIcon iconAssetId={face.iconAssetId} />
          <Text className="min-w-0 flex-1 text-base font-bold text-text">{face.name}</Text>
        </View>
        {market !== undefined && market !== null && (
          <>
            <Text testID="maspi-item-price" className="text-2xl font-bold text-text" style={TABULAR_NUMS}>
              {formatMesoUnits(market.price)}
            </Text>
            <View className="flex-row">
              <Badge variant={TONE_BADGE[toneOf(market.changePct)]}>{`전일 대비 ${formatChangePct(market.changePct)}`}</Badge>
            </View>
          </>
        )}
      </View>

      {market === undefined ? (
        <LoadingState message="불러오고 있어요" />
      ) : market === null ? (
        <EmptyState icon={ChartLineIcon} title={MARKET_EMPTY_TITLE} />
      ) : (
        <>
          <View className="gap-2.5 rounded-[14px] bg-surface p-3.5">
            <Segment options={MARKET_PERIODS} selected={period} onSelect={noop} size="md" fill />
            <MarketChart series={sliceSeries(market.series, period)} />
          </View>
          <View className="gap-1 rounded-[14px] bg-surface p-1.5">
            <InsetRow label="범위" value={formatMarketRange(market.low, market.high)} />
            <InsetRow label="거래" value={MARKET_GRADE_LABELS[market.grade]} />
          </View>
        </>
      )}
    </>
  )
}
