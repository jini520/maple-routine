/**
 * MASPI 상세의 브라우저 판. 카드 밖 위에 아이템 그림 · 이름 · 큰 기준가 · 전일 대비 칩, 그 아래 그래프 카드와 범위 · 거래 칸이다.
 *
 * 앱은 아이템의 날마다 값을 서버에서 받는다. 브라우저 판은 받은 값과 고른 기간을 장면 값으로 받고, 앱처럼 고른 기간만큼 마지막 날부터 잘라 그린다
 */
import { MASPI_TOOL_NAME } from '@maple-routine/core/constants/tool-cards'
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import { marketItemFace } from '@maple-routine/core/features/market/catalog'
import {
  formatBasisDate,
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

import { TONE_BADGE } from '../../../src/app/utility/maspi/tone'
import { TABULAR_NUMS } from '../../../src/constants/style/text-styles'
import { View } from '../../native'
import { Badge } from '../../parts/atoms/Badge'
import { ChartLineIcon } from '../../parts/atoms/Icon'
import { Text } from '../../parts/atoms/Text'
import { BackButton } from '../../parts/molecules/BackButton'
import { EmptyState } from '../../parts/molecules/EmptyState'
import { InsetRow } from '../../parts/molecules/InsetRow'
import { LoadingState } from '../../parts/molecules/LoadingState'
import { Segment } from '../../parts/molecules/Segment'
import { FaqButton } from '../../parts/organisms/FaqSheet'
import { PageHeader, PageHeaderTitleRow } from '../../parts/templates/PageHeader'
import { ScreenScroll } from '../../parts/templates/ScreenScroll'
import { MarketChart } from './maspi/MarketChart'
import { MarketItemIcon } from './maspi/MarketRow'

/** MASPI 상세 장면 하나의 값 */
export interface MaspiItemScene {
  readonly itemKey: string
  /** 받은 시세. `undefined` 는 아직 받는 중이고 `null` 은 신뢰 시세가 없는 것이다 */
  readonly market: MarketItemResponse | null | undefined
  readonly period: MarketPeriod
}

function noop(): void {}

/**
 * MASPI 상세 화면
 * @example <MaspiItemScreen scene={{ itemKey: 'faith_whetstone', market, period: '30일' }} />
 */
export function MaspiItemScreen(props: { readonly scene: MaspiItemScene }): React.JSX.Element {
  const { market, period } = props.scene
  // 목록과 제목이 같은 화면이라 FAQ 묶음도 목록과 같이 쓴다
  const faq = useFaqSheet('utility-maspi')
  const face = marketItemFace(props.scene.itemKey)

  return (
    <ScreenScroll
      hasTabBar={false}
      header={
        <PageHeader>
          <PageHeaderTitleRow className="gap-2" freshnessLabel={formatBasisDate(market?.date ?? null)}>
            <BackButton onPress={noop} />
            <View className="flex-row items-center">
              <Text className="text-lg font-bold text-text">{MASPI_TOOL_NAME}</Text>
              <Badge variant="primary" className="ml-1.5">
                beta
              </Badge>
              <FaqButton sheet={faq} />
            </View>
          </PageHeaderTitleRow>
        </PageHeader>
      }
    >
      <View className="gap-3.5 px-4 pb-4" testID="screen-UtilityMaspiItem">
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
      </View>
    </ScreenScroll>
  )
}
