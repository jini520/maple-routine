/**
 * 첫 화면 today 의 브라우저 판. 받은 뷰모델 하나로 머리 · 배너 · 위젯 격자를 그린 멈춘 장면이고, 탭 셸(배경 그림 · 하단 바)과 스크롤 자리는
 * 부르는 쪽이 감싼다
 */
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import { SETTLEMENT_BANNER_DETAIL_TODAY } from '@maple-routine/core/features/settlement/banner-text'
import type { TodayViewModel } from '@maple-routine/core/features/today/view-model'

import { View } from '../../native'
import { Text } from '../../parts/atoms/Text'
import { FaqButton } from '../../parts/organisms/FaqSheet'
import { PageHeader, PageHeaderTitleRow } from '../../parts/templates/PageHeader'
import { ScreenScroll } from '../../parts/templates/ScreenScroll'
import { NexonMaintenanceBanner } from '../NexonMaintenanceBanner'
import { SettlementBanner } from '../SettlementBanner'
import { CharacterManageButton } from './CharacterManageButton'
import { ManualCompletionBanner } from './ManualCompletionBanner'
import { NexonLinkButton } from './NexonLinkButton'
import { NoticeBanner } from './NoticeBanner'
import { TodayLoadingModal } from './TodayLoadingModal'
import { WidgetGrid } from './WidgetGrid'

export function TodayScreen(props: {
  /** 화면이 그리는 값 전부 */
  data: TodayViewModel
  /** 머리 아래 갱신 시각 줄의 받은 시각(ISO) */
  fetchedAt: string
  /** 첫 회차를 불러오는 장면의 진행. 주면 불러오는 중 모달이 선다 */
  loading?: { done: number; total: number }
}): React.JSX.Element {
  const faq = useFaqSheet('today')

  return (
    <View testID="screen-Today" className="flex-1">
      <ScreenScroll
        header={
          <PageHeader>
            <PageHeaderTitleRow
              fetchedAt={props.fetchedAt}
              trailing={
                <View className="flex-row items-center gap-2">
                  <NexonLinkButton />
                  <CharacterManageButton portrait={props.data.representative} />
                </View>
              }
            >
              <Text className="shrink-0 text-lg font-bold text-text">today</Text>
              <FaqButton sheet={faq} />
            </PageHeaderTitleRow>
          </PageHeader>
        }
      >
        <SettlementBanner testID="today-settlement-banner" detail={SETTLEMENT_BANNER_DETAIL_TODAY} />
        <NexonMaintenanceBanner testID="today-maintenance-banner" />
        <ManualCompletionBanner />
        <NoticeBanner />
        {/* 좌우 16 은 앱 공통 `px-4` 라 화면의 래퍼가 준다. 격자가 또 주면 두 겹이 되는데, 칸 폭 계산은 `창폭 − 32` 를 전제로 서 있다 */}
        <View className="px-4 pb-4 pt-2">
          <WidgetGrid data={props.data} />
        </View>
      </ScreenScroll>
      {/* 모달은 스크롤 셸 뒤에 둔다. 상자가 모두 같은 쌓임 순서라, 앞에 두면 뒤에 그린 스크롤 셸이 모달을 덮는다 */}
      <TodayLoadingModal loading={props.loading} />
    </View>
  )
}
