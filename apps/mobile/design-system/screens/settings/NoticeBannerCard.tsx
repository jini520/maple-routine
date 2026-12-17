/**
 * `전체` 목록 화면의 이벤트 · 캐시샵 카드 한 장의 브라우저 판. 그림 · 제목 · 기간
 */
import { noticeDisplayTitle, noticePeriodLabel } from '@maple-routine/core/features/notice/notice-display'
import type { Notice } from '@maple-routine/core/types/notice'

import { Pressable, View } from '../../native'
import { Card } from '../../parts/atoms/Card'
import { CalendarCheckIcon } from '../../parts/atoms/Icon'
import { Text } from '../../parts/atoms/Text'
import { NoticeBannerArt } from './NoticeBannerArt'

export function NoticeBannerCard(props: { notice: Notice; onPress: () => void }): React.JSX.Element {
  const title = noticeDisplayTitle(props.notice)
  const period = noticePeriodLabel(props.notice)

  return (
    <Pressable role="button" aria-label={title} testID="notice-banner-card" onPress={props.onPress}>
      <Card className="overflow-hidden">
        <NoticeBannerArt key={props.notice.thumbnailUrl ?? ''} notice={props.notice} />
        <View className="gap-1 px-3.5 pb-3 pt-2.5">
          <Text numberOfLines={2} className="text-sm font-semibold text-text">
            {title}
          </Text>
          {period !== null && (
            <View className="flex-row items-center gap-1">
              <CalendarCheckIcon className="h-3 w-3 text-text-muted" strokeWidth={2} aria-hidden />
              <Text testID="notice-banner-period" className="text-xs text-text-muted">
                {period}
              </Text>
            </View>
          )}
        </View>
      </Card>
    </Pressable>
  )
}
