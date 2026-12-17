/**
 * MASPI 목록 화면. 위에 MASPI 카드, 그 아래 장비 · 소비 세그먼트와 아이템 줄이다. 줄을 누르면 상세 화면이 열린다.
 *
 * 장비 · 소비와 소비 월드는 웹 페이지와 같은 core `useMarketBoard` 가 낸다. 소비일 때만 세그먼트 줄 오른쪽에 월드 고르개가 선다.
 * 값은 서버가 하루 한 번 낸 전날 것이라 머리 아래 줄에 값의 날짜를 적는다.
 */
import { View } from 'react-native'

import { Badge, ChartLineIcon, Text } from '../../components/atoms'
import { BackButton } from '../../components/molecules/BackButton/BackButton'
import { FaqButton } from '../../components/organisms/FaqSheet/FaqButton'
import { EmptyState } from '../../components/molecules/EmptyState/EmptyState'
import { LoadingState } from '../../components/molecules/LoadingState/LoadingState'
import { Segment } from '../../components/molecules/Segment/Segment'
import { WidgetSelect } from '../../components/organisms/WidgetSelect/WidgetSelect'
import { PageHeader } from '../../components/templates/PageHeader/PageHeader'
import { PageHeaderTitleRow } from '../../components/templates/PageHeader/PageHeaderTitleRow'
import { ScreenScroll } from '../../components/templates/ScreenScroll/ScreenScroll'
import { formatBasisDate, MARKET_EMPTY_TITLE } from '@maple-routine/core/features/market/format'
import { useMaspi } from '@maple-routine/core/features/market/query'
import { MARKET_KINDS, useMarketBoard } from '@maple-routine/core/features/market/use-market-board'
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import { useScreenNavigation } from '../../hooks/useScreenNavigation'
import { worldEmblemUrl } from '@maple-routine/core/lib/assets/asset-lookup'
import { MarketRow } from './maspi/MarketRow'
import { MaspiCard } from './maspi/MaspiCard'
import { MASPI_TOOL_NAME } from './tool-names'

/**
 * 월드 목록의 최대 높이. 줄 38(위아래 9 · 글자 20)로 여섯 줄 반과 위 여백 6 이다.
 * 반 줄이 잘려 보여야 아래에 월드가 더 있다는 것이 드러난다.
 */
const WORLD_LIST_MAX_HEIGHT = 6 + 38 * 6.5

export function MaspiScreen(): React.JSX.Element {
  const navigation = useScreenNavigation()
  const faq = useFaqSheet('utility-maspi')
  const maspi = useMaspi()
  const board = useMarketBoard()
  const { kind, world, worlds, entries } = board

  return (
    <ScreenScroll
      hasTabBar={false}
      header={
        <PageHeader>
          <PageHeaderTitleRow className="gap-2" freshnessLabel={formatBasisDate(board.date ?? maspi?.date ?? null)}>
            <BackButton onPress={() => navigation.goBack()} />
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
        <MaspiCard maspi={maspi} />

        <View className="flex-row items-center justify-between px-0.5">
          <Segment options={MARKET_KINDS} selected={kind} onSelect={board.selectKind} size="md" />
          {kind === '소비' && world !== null && (
            <WidgetSelect
              label="월드"
              testID="maspi-world"
              options={worlds.map((entry) => ({ value: entry.key, label: entry.name, icon: worldEmblemUrl(entry.key) }))}
              selected={world}
              onSelect={board.selectWorld}
              onPage
              listMaxHeight={WORLD_LIST_MAX_HEIGHT}
            />
          )}
        </View>

        {entries === undefined ? (
          <LoadingState message="불러오고 있어요" />
        ) : entries.length === 0 ? (
          <EmptyState icon={ChartLineIcon} title={MARKET_EMPTY_TITLE} />
        ) : (
          <View className="gap-1.5">
            {entries.map((entry) => (
              <MarketRow
                key={entry.itemKey}
                entry={entry}
                onPress={() => navigation.navigate('UtilityMaspiItem', { itemKey: entry.itemKey, world: board.scope })}
              />
            ))}
          </View>
        )}
      </View>
    </ScreenScroll>
  )
}
