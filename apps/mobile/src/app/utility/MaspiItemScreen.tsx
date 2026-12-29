/**
 * MASPI 상세 화면. 내용은 `MaspiItemDetail` 이 그린다. 폰에서만 연다. 태블릿은 목록 화면의 오른쪽 열이 같은 내용을 그린다.
 *
 * 서버가 최대 1년의 날마다 값을 주고 앱은 고른 기간만큼 마지막 날부터 잘라 그린다. 범위는 마지막 날의 25% ~ 75% 지점이고
 * 그래프에서는 띠로도 보인다. 거래 수는 숫자 대신 많음 · 보통 · 적음이다.
 */
import { View } from 'react-native'

import { Badge, Text } from '../../components/atoms'
import { BackButton } from '../../components/molecules/BackButton/BackButton'
import { FaqButton } from '../../components/organisms/FaqSheet/FaqButton'
import { PageHeader } from '../../components/templates/PageHeader/PageHeader'
import { PageHeaderTitleRow } from '../../components/templates/PageHeader/PageHeaderTitleRow'
import { ScreenScroll } from '../../components/templates/ScreenScroll/ScreenScroll'
import { formatBasisDate } from '@maple-routine/core/features/market/format'
import { useMarketItem } from '@maple-routine/core/features/market/query'
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import { useScreenNavigation } from '../../hooks/useScreenNavigation'
import type { MarketItemParams } from '../../navigation/routes'
import { MaspiItemDetail } from './maspi/MaspiItemDetail'
import { MASPI_TOOL_NAME } from './tool-names'

export function MaspiItemScreen(props: { route?: { params?: Partial<MarketItemParams> } }): React.JSX.Element {
  const navigation = useScreenNavigation()
  // 목록과 제목이 같은 화면이라 FAQ 묶음도 목록과 같이 쓴다.
  const faq = useFaqSheet('utility-maspi')
  // 목록의 줄만 이 화면을 열어 값이 늘 있다. 스택이 파라미터 없이 되살린 경우에는 빈 key 로 불러 빈 상태가 선다.
  const itemKey = props.route?.params?.itemKey ?? ''
  const market = useMarketItem(itemKey)

  return (
    <ScreenScroll
      hasTabBar={false}
      header={
        <PageHeader>
          <PageHeaderTitleRow className="gap-2" freshnessLabel={formatBasisDate(market?.date ?? null)}>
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
      <View className="gap-3.5 px-4 pb-4" testID="screen-UtilityMaspiItem">
        <MaspiItemDetail itemKey={itemKey} market={market} />
      </View>
    </ScreenScroll>
  )
}
