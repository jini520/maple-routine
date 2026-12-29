/**
 * MASPI 목록 화면. 위에 MASPI 카드, 그 아래 장비 · 소비 세그먼트와 아이템 줄이다. 줄을 누르면 상세 화면이 열린다.
 * 태블릿은 상세가 목록 옆에 서서, 줄을 누르면 옆의 상세가 그 아이템으로 바뀐다. 처음에는 목록의 첫 줄이다. 상세에 남는 폭이 좁으면
 * 폰과 같다.
 *
 * 장비 · 소비와 줄의 차례는 웹 페이지와 같은 core `useMarketBoard` 가 낸다.
 * 값은 서버가 하루 한 번 낸 전날 것이라 머리 아래 줄에 값의 날짜를 적는다.
 */
import { useState } from 'react'
import { View } from 'react-native'

import { Badge, ChartLineIcon, Text } from '../../components/atoms'
import { BackButton } from '../../components/molecules/BackButton/BackButton'
import { FaqButton } from '../../components/organisms/FaqSheet/FaqButton'
import { EmptyState } from '../../components/molecules/EmptyState/EmptyState'
import { LoadingState } from '../../components/molecules/LoadingState/LoadingState'
import { Segment } from '../../components/molecules/Segment/Segment'
import { PageHeader } from '../../components/templates/PageHeader/PageHeader'
import { PageHeaderTitleRow } from '../../components/templates/PageHeader/PageHeaderTitleRow'
import { ScreenScroll } from '../../components/templates/ScreenScroll/ScreenScroll'
import { formatBasisDate, MARKET_EMPTY_TITLE } from '@maple-routine/core/features/market/format'
import { useMarketItem, useMaspi } from '@maple-routine/core/features/market/query'
import { MARKET_KINDS, useMarketBoard } from '@maple-routine/core/features/market/use-market-board'
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import { useScreenNavigation } from '../../hooks/useScreenNavigation'
import { useScreenLayout } from '../../lib/screen-layout'
import { MarketRow } from './maspi/MarketRow'
import { MaspiCard } from './maspi/MaspiCard'
import { MaspiItemDetail } from './maspi/MaspiItemDetail'
import { maspiListWidth } from './tablet-columns'
import { TabletColumn } from './TabletColumn'
import { MASPI_TOOL_NAME } from './tool-names'

/** 태블릿의 오른쪽 열이 그리는 상세. 고른 아이템의 시세를 받는다 */
function SelectedItemDetail(props: { itemKey: string }): React.JSX.Element {
  return <MaspiItemDetail itemKey={props.itemKey} market={useMarketItem(props.itemKey)} />
}

export function MaspiScreen(): React.JSX.Element {
  const navigation = useScreenNavigation()
  const faq = useFaqSheet('utility-maspi')
  const maspi = useMaspi()
  const board = useMarketBoard()
  const { kind, entries } = board
  const listWidth = maspiListWidth(useScreenLayout())
  const beside = listWidth !== undefined
  const [pickedKey, setPickedKey] = useState<string | null>(null)
  // 고르기 전이거나 장비 · 소비를 바꿔 고른 아이템이 목록에 없으면 첫 줄이다. 상세 열이 빈 채로 열리지 않는다.
  const shownKey = (entries?.find((entry) => entry.itemKey === pickedKey) ?? entries?.[0])?.itemKey ?? null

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
      <View className={beside ? 'flex-row items-start gap-4 px-4 pb-4' : 'gap-3 px-4 pb-4'} testID="screen-UtilityMaspi">
        <TabletColumn testID="maspi-list" className="gap-3" width={listWidth}>
          <MaspiCard maspi={maspi} />

          <View className="flex-row px-0.5">
            <Segment options={MARKET_KINDS} selected={kind} onSelect={board.selectKind} size="md" />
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
                  selected={beside ? entry.itemKey === shownKey : undefined}
                  onPress={() =>
                    beside ? setPickedKey(entry.itemKey) : navigation.navigate('UtilityMaspiItem', { itemKey: entry.itemKey })
                  }
                />
              ))}
            </View>
          )}
        </TabletColumn>
        {beside && (
          <View testID="maspi-detail" className="min-w-0 flex-1 gap-3.5">
            {entries === undefined ? (
              <LoadingState message="불러오고 있어요" />
            ) : (
              shownKey !== null && <SelectedItemDetail itemKey={shownKey} />
            )}
          </View>
        )}
      </View>
    </ScreenScroll>
  )
}
