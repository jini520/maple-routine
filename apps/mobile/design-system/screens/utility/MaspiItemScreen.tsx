/**
 * MASPI 상세의 브라우저 판. 카드 밖 위에 아이템 그림 · 이름 · 큰 기준가 · 전일 대비 칩, 그 아래 그래프 카드와 범위 · 거래 칸이다.
 *
 * 앱은 아이템의 날마다 값을 서버에서 받는다. 브라우저 판은 받은 값과 고른 기간을 장면 값으로 받고, 앱처럼 고른 기간만큼 마지막 날부터 잘라 그린다
 */
import { MASPI_TOOL_NAME } from '@maple-routine/core/constants/tool-cards'
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import { formatBasisDate } from '@maple-routine/core/features/market/format'

import { View } from '../../native'
import { Badge } from '../../parts/atoms/Badge'
import { Text } from '../../parts/atoms/Text'
import { BackButton } from '../../parts/molecules/BackButton'
import { FaqButton } from '../../parts/organisms/FaqSheet'
import { PageHeader, PageHeaderTitleRow } from '../../parts/templates/PageHeader'
import { ScreenScroll } from '../../parts/templates/ScreenScroll'
import { MaspiItemDetail, type MaspiItemScene } from './maspi/MaspiItemDetail'

function noop(): void {}

/**
 * MASPI 상세 화면
 * @example <MaspiItemScreen scene={{ itemKey: 'faith_whetstone', market, period: '30일' }} />
 */
export function MaspiItemScreen(props: { readonly scene: MaspiItemScene }): React.JSX.Element {
  // 목록과 제목이 같은 화면이라 FAQ 묶음도 목록과 같이 쓴다
  const faq = useFaqSheet('utility-maspi')

  return (
    <ScreenScroll
      hasTabBar={false}
      header={
        <PageHeader>
          <PageHeaderTitleRow className="gap-2" freshnessLabel={formatBasisDate(props.scene.market?.date ?? null)}>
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
        <MaspiItemDetail scene={props.scene} />
      </View>
    </ScreenScroll>
  )
}
