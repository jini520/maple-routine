/**
 * MASPI 목록의 브라우저 판. 위에 MASPI 카드, 그 아래 장비 · 소비 세그먼트와 아이템 줄이다.
 *
 * 앱은 지수와 목록을 서버에서 받고 장비 · 소비와 소비 월드를 core `useMarketBoard` 로 고른다. 브라우저 판은 받은 값과 고른 것을 장면 값으로
 * 받는다. 소비 월드 고르개의 월드는 앱처럼 장면의 오늘 열린 월드다
 */
import { MASPI_TOOL_NAME } from '@maple-routine/core/constants/tool-cards'
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import { openWorlds } from '@maple-routine/core/features/market/catalog'
import { formatBasisDate, MARKET_EMPTY_TITLE } from '@maple-routine/core/features/market/format'
import { MARKET_KINDS, type MarketKind } from '@maple-routine/core/features/market/use-market-board'
import { worldEmblemUrl } from '@maple-routine/core/lib/assets/asset-lookup'
import { getCurrentKstDateKey } from '@maple-routine/core/lib/scheduler/reset-clock'
import type { MarketEntry, MaspiResponse } from '@maple-routine/core/server/market'

import { useSceneNow } from '../../clock'
import { View } from '../../native'
import { Badge } from '../../parts/atoms/Badge'
import { ChartLineIcon } from '../../parts/atoms/Icon'
import { Text } from '../../parts/atoms/Text'
import { BackButton } from '../../parts/molecules/BackButton'
import { EmptyState } from '../../parts/molecules/EmptyState'
import { LoadingState } from '../../parts/molecules/LoadingState'
import { Segment } from '../../parts/molecules/Segment'
import { FaqButton } from '../../parts/organisms/FaqSheet'
import { WidgetSelect } from '../../parts/organisms/WidgetSelect'
import { PageHeader, PageHeaderTitleRow } from '../../parts/templates/PageHeader'
import { ScreenScroll } from '../../parts/templates/ScreenScroll'
import { MarketRow } from './maspi/MarketRow'
import { MaspiCard } from './maspi/MaspiCard'

/** MASPI 목록 장면 하나의 값. 앱이 서버에서 받고 고르는 것을 장면이 준다 */
export interface MaspiScene {
  readonly maspi: MaspiResponse | undefined
  readonly kind: MarketKind
  /** 소비 월드. 소비일 때만 고르개가 선다 */
  readonly world: string | null
  /** 고른 목록. 기준가가 높은 차례이고 `undefined` 는 아직 받는 중이다 */
  readonly entries: readonly MarketEntry[] | undefined
  /** 목록 값의 날짜 */
  readonly date: string | null
}

/**
 * 월드 목록의 최대 높이. 줄 38(위아래 9 · 글자 20)로 여섯 줄 반과 위 여백 6 이다.
 * 반 줄이 잘려 보여야 아래에 월드가 더 있다는 것이 드러난다
 */
const WORLD_LIST_MAX_HEIGHT = 6 + 38 * 6.5

function noop(): void {}

/**
 * MASPI 목록 화면
 * @example <MaspiScreen scene={{ maspi, kind: '장비', world: 'scania', entries, date: '2026-11-25' }} />
 */
export function MaspiScreen(props: { readonly scene: MaspiScene }): React.JSX.Element {
  const { scene } = props
  const faq = useFaqSheet('utility-maspi')
  const worlds = openWorlds(getCurrentKstDateKey(new Date(useSceneNow())))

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
      <View className="gap-3 px-4 pb-4" testID="screen-UtilityMaspi">
        <MaspiCard maspi={scene.maspi} />

        <View className="flex-row items-center justify-between px-0.5">
          <Segment options={MARKET_KINDS} selected={scene.kind} onSelect={noop} size="md" />
          {scene.kind === '소비' && scene.world !== null && (
            <WidgetSelect
              label="월드"
              testID="maspi-world"
              options={worlds.map((entry) => ({ value: entry.key, label: entry.name, icon: worldEmblemUrl(entry.key) }))}
              selected={scene.world}
              onSelect={noop}
              onPage
              listMaxHeight={WORLD_LIST_MAX_HEIGHT}
            />
          )}
        </View>

        {scene.entries === undefined ? (
          <LoadingState message="불러오고 있어요" />
        ) : scene.entries.length === 0 ? (
          <EmptyState icon={ChartLineIcon} title={MARKET_EMPTY_TITLE} />
        ) : (
          <View className="gap-1.5">
            {scene.entries.map((entry) => (
              <MarketRow key={entry.itemKey} entry={entry} onPress={noop} />
            ))}
          </View>
        )}
      </View>
    </ScreenScroll>
  )
}
