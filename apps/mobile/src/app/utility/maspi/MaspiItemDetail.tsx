/**
 * MASPI 상세의 내용. 카드 밖 위에 아이템 그림 · 이름 · 큰 기준가 · 전일 대비 칩, 그 아래 그래프 카드와 범위 · 거래 칸이다.
 *
 * 폰은 상세 화면이, 태블릿은 목록 화면의 오른쪽 열이 그린다. 사이 간격과 좌우 여백은 두르는 상자가 준다.
 *
 * @example <MaspiItemDetail itemKey={itemKey} market={market} />
 */
import { useState } from 'react'
import { View } from 'react-native'

import { Badge, ChartLineIcon, Text } from '../../../components/atoms'
import { EmptyState } from '../../../components/molecules/EmptyState/EmptyState'
import { InsetRow } from '../../../components/molecules/InsetRow/InsetRow'
import { LoadingState } from '../../../components/molecules/LoadingState/LoadingState'
import { Segment } from '../../../components/molecules/Segment/Segment'
import { TABULAR_NUMS } from '../../../constants/style/text-styles'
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
import { MarketChart } from './MarketChart'
import { MarketItemIcon } from './MarketRow'
import { TONE_BADGE } from './tone'

export function MaspiItemDetail(props: {
  itemKey: string
  /** 받은 시세. `undefined` 는 아직 받는 중이고 `null` 은 신뢰 시세가 없는 것이다 */
  market: MarketItemResponse | null | undefined
}): React.JSX.Element {
  const { market } = props
  // 아이템을 바꿔도 남는다. 같은 기간으로 아이템끼리 견준다.
  const [period, setPeriod] = useState<MarketPeriod>('30일')
  const face = marketItemFace(props.itemKey)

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
            <Segment options={MARKET_PERIODS} selected={period} onSelect={setPeriod} size="md" fill />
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
