/**
 * MASPI 목록의 브라우저 판. 위에 MASPI 카드, 그 아래 장비 · 소비 세그먼트와 아이템 줄이다. 태블릿은 고른 아이템의 상세가 목록 옆에 선다.
 *
 * 앱은 지수와 목록을 서버에서 받고 장비 · 소비를 core `useMarketBoard` 로 고른다. 브라우저 판은 받은 값과 고른 것을 장면 값으로 받는다
 */
import { MASPI_TOOL_NAME } from '@maple-routine/core/constants/tool-cards'
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import { formatBasisDate, MARKET_EMPTY_TITLE } from '@maple-routine/core/features/market/format'
import { MARKET_KINDS, type MarketKind } from '@maple-routine/core/features/market/use-market-board'
import type { MarketEntry, MaspiResponse } from '@maple-routine/core/server/market'

import { maspiListWidth } from '../../../src/app/utility/tablet-columns'
import { useDesignLayout } from '../../device'
import { View } from '../../native'
import { Badge } from '../../parts/atoms/Badge'
import { ChartLineIcon } from '../../parts/atoms/Icon'
import { Text } from '../../parts/atoms/Text'
import { BackButton } from '../../parts/molecules/BackButton'
import { EmptyState } from '../../parts/molecules/EmptyState'
import { LoadingState } from '../../parts/molecules/LoadingState'
import { Segment } from '../../parts/molecules/Segment'
import { FaqButton } from '../../parts/organisms/FaqSheet'
import { PageHeader, PageHeaderTitleRow } from '../../parts/templates/PageHeader'
import { ScreenScroll } from '../../parts/templates/ScreenScroll'
import { MarketRow } from './maspi/MarketRow'
import { MaspiCard } from './maspi/MaspiCard'
import { MaspiItemDetail, type MaspiItemScene } from './maspi/MaspiItemDetail'
import { TabletColumn } from './TabletColumn'

/** MASPI 목록 장면 하나의 값. 앱이 서버에서 받고 고르는 것을 장면이 준다 */
export interface MaspiScene {
  readonly maspi: MaspiResponse | undefined
  readonly kind: MarketKind
  /** 고른 목록. 기준가가 높은 차례이고 `undefined` 는 아직 받는 중이다 */
  readonly entries: readonly MarketEntry[] | undefined
  /** 목록 값의 날짜 */
  readonly date: string | null
  /** 태블릿의 오른쪽 열에 연 상세 */
  readonly detail?: MaspiItemScene
}

function noop(): void {}

/**
 * MASPI 목록 화면
 * @example <MaspiScreen scene={{ maspi, kind: '장비', entries, date: '2026-11-25' }} />
 */
export function MaspiScreen(props: { readonly scene: MaspiScene }): React.JSX.Element {
  const { scene } = props
  const faq = useFaqSheet('utility-maspi')
  const listWidth = maspiListWidth(useDesignLayout())
  const beside = listWidth !== undefined

  return (
    <ScreenScroll
      hasTabBar={false}
      header={
        <PageHeader>
          <PageHeaderTitleRow className="gap-2" freshnessLabel={formatBasisDate(scene.date ?? scene.maspi?.date ?? null)}>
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
      <View className={beside ? 'flex-row items-start gap-4 px-4 pb-4' : 'gap-3 px-4 pb-4'} testID="screen-UtilityMaspi">
        <TabletColumn testID="maspi-list" className="gap-3" width={listWidth}>
          <MaspiCard maspi={scene.maspi} />

          <View className="flex-row px-0.5">
            <Segment options={MARKET_KINDS} selected={scene.kind} onSelect={noop} size="md" />
          </View>

          {scene.entries === undefined ? (
            <LoadingState message="불러오고 있어요" />
          ) : scene.entries.length === 0 ? (
            <EmptyState icon={ChartLineIcon} title={MARKET_EMPTY_TITLE} />
          ) : (
            <View className="gap-1.5">
              {scene.entries.map((entry) => (
                <MarketRow key={entry.itemKey} entry={entry} selected={beside ? entry.itemKey === scene.detail?.itemKey : undefined} onPress={noop} />
              ))}
            </View>
          )}
        </TabletColumn>
        {beside && scene.detail !== undefined && (
          <View testID="maspi-detail" className="min-w-0 flex-1 gap-3.5">
            <MaspiItemDetail scene={scene.detail} />
          </View>
        )}
      </View>
    </ScreenScroll>
  )
}
