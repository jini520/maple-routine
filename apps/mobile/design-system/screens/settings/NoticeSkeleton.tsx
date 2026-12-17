/**
 * 소식 분류의 조회 중 자리의 브라우저 판. 결과(배너 그림 · 글 줄 · 목록 카드)와 같은 치수로 서는 회색 상자
 */
import { noticeBannerRatio } from '@maple-routine/core/features/notice/notice-display'
import type { NoticeKind } from '@maple-routine/core/types/notice'

import { NOTICE_LINE_CLASS, SETTINGS_CARD_CLASS } from '../../../src/app/settings/row-class'
import { View } from '../../native'
import { Card } from '../../parts/atoms/Card'
import { Skeleton } from '../../parts/atoms/Skeleton'

/** `NoticeLines` 한 줄의 글자 줄 높이(px). `typography.cjs` 의 `sm` · `xs` 와 다르면 카드 높이가 결과와 달라진다 */
const TITLE_HEIGHT = 20
const DATE_HEIGHT = 17

/** 배너로 보이는 분류(진행 중인 이벤트 · 캐시샵 업데이트)의 자리. 화면 양끝까지 닿는 한 칸 */
export function NoticeBannerSkeleton(props: { kind: NoticeKind }): React.JSX.Element {
  return (
    <View
      testID="notice-banner-skeleton"
      role="status"
      aria-busy
      className="w-full overflow-hidden"
      style={{ aspectRatio: noticeBannerRatio(props.kind) }}
    >
      <Skeleton className="flex-1" fillClassName="rounded-none" />
    </View>
  )
}

/** 한 줄. 제목과 날짜가 각자 자기 글자의 줄 높이를 상자로 든 것 */
function SkeletonRow(): React.JSX.Element {
  return (
    <View testID="notice-skeleton-row" className={NOTICE_LINE_CLASS}>
      <View testID="notice-skeleton-title" style={{ height: TITLE_HEIGHT }} className="justify-center">
        <Skeleton className="h-3 w-4/5" />
      </View>
      <View testID="notice-skeleton-date" style={{ height: DATE_HEIGHT }} className="justify-center">
        <Skeleton className="h-2.5 w-16" />
      </View>
    </View>
  )
}

/**
 * 글로 보이는 분류(NOTICE · 공지 사항 · 업데이트)의 자리
 * @param props.lines 그 분류가 보여 줄 줄 수
 */
export function NoticeLinesSkeleton(props: { lines: number }): React.JSX.Element {
  return (
    <Card testID="notice-lines-skeleton" role="status" aria-busy className={SETTINGS_CARD_CLASS}>
      {Array.from({ length: props.lines }, (_, index) => (
        <SkeletonRow key={index} />
      ))}
    </Card>
  )
}

/** `NoticeBannerCard` 의 제목 · 기간 줄 높이(px). `typography.cjs` 의 `sm` · `xs` 와 다르면 카드 높이가 결과와 달라진다 */
const CARD_TITLE_HEIGHT = 20
const CARD_PERIOD_HEIGHT = 17

/** `전체` 목록 화면의 이벤트 · 캐시샵 카드 한 장의 자리. 제목은 한 줄로 잡는다 */
export function NoticeBannerCardSkeleton(props: { kind: NoticeKind }): React.JSX.Element {
  return (
    <Card testID="notice-card-skeleton" role="status" aria-busy className="overflow-hidden">
      <Skeleton
        testID="notice-card-skeleton-art"
        className="w-full"
        fillClassName="rounded-none"
        style={{ aspectRatio: noticeBannerRatio(props.kind) }}
      />
      <View className="gap-1 px-3.5 pb-3 pt-2.5">
        <View testID="notice-card-skeleton-title" style={{ height: CARD_TITLE_HEIGHT }} className="justify-center">
          <Skeleton className="h-3 w-40" />
        </View>
        <View testID="notice-card-skeleton-period" style={{ height: CARD_PERIOD_HEIGHT }} className="justify-center">
          <Skeleton className="h-2.5 w-28" />
        </View>
      </View>
    </Card>
  )
}
