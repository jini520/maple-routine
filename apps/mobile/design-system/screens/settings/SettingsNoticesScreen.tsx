/**
 * 소식 목록의 브라우저 판. 더보기의 분류 제목 `전체` 가 연 분류만 그린다. 이벤트 · 캐시샵은 그림 · 제목 · 기간 카드를 쌓고 나머지는 글 줄이다.
 *
 * 앱은 분류마다의 목록을 쿼리 캐시에서 읽는다. 브라우저 판은 연 분류 · 제목과 분류마다의 목록을 장면 값으로 받고, 아직 모르는 목록(`null`)이면
 * 스켈레톤, 받아 봤는데 없으면 빈 상태를 세운다
 */
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import { useEmptyNoticeText } from '@maple-routine/core/features/notice/use-empty-notice-text'
import { NOTICE_KINDS, type Notice, type NoticeKind } from '@maple-routine/core/types/notice'

import { View } from '../../native'
import { ScrollTextIcon } from '../../parts/atoms/Icon'
import { Text } from '../../parts/atoms/Text'
import { BackButton } from '../../parts/molecules/BackButton'
import { EmptyState } from '../../parts/molecules/EmptyState'
import { FaqButton } from '../../parts/organisms/FaqSheet'
import { PageHeader, PageHeaderTitleRow } from '../../parts/templates/PageHeader'
import { ScreenScroll } from '../../parts/templates/ScreenScroll'
import { NexonMaintenanceBanner } from '../NexonMaintenanceBanner'
import { NoticeBannerCard } from './NoticeBannerCard'
import { NoticeLines } from './NoticeLines'
import { NoticeBannerCardSkeleton, NoticeLinesSkeleton } from './NoticeSkeleton'

/** 소식 목록 장면 하나의 값. 앱의 이동 인자와 쿼리 캐시가 드는 것이다 */
export interface SettingsNoticesScene {
  /** 연 분류. 주지 않으면 다섯 분류 전부다 */
  readonly kinds?: readonly NoticeKind[]
  /** 머리 제목. 주지 않으면 `소식` 이다 */
  readonly title?: string
  /** 분류마다의 목록. `null` 이나 빠진 분류는 아직 모르는 분류다 */
  readonly byKind: Readonly<Partial<Record<NoticeKind, readonly Notice[] | null>>>
}

/** 조회 중 세우는 자리의 개수. 한 화면을 덮을 만큼이고, 카드가 줄보다 훨씬 높아 수가 다르다 */
const SKELETON_CARDS = 3
const SKELETON_LINES = 6

function noop(): void {}

function newestFirst(a: Notice, b: Notice): number {
  return b.publishedAt.localeCompare(a.publishedAt)
}

/** 조회 중 자리. 배너로 보이는 분류면 카드 모양, 아니면 줄 모양 */
function NoticesSkeleton(props: { bannerKind: NoticeKind | null }): React.JSX.Element {
  const { bannerKind } = props
  if (bannerKind === null) return <NoticeLinesSkeleton lines={SKELETON_LINES} />

  return (
    <>
      {Array.from({ length: SKELETON_CARDS }, (_, index) => (
        <NoticeBannerCardSkeleton key={index} kind={bannerKind} />
      ))}
    </>
  )
}

/**
 * 소식 목록 화면
 * @example <SettingsNoticesScreen scene={{ kinds: ['event'], title: '진행 중인 이벤트', byKind: { event: notices } }} />
 */
export function SettingsNoticesScreen(props: { readonly scene: SettingsNoticesScene }): React.JSX.Element {
  const { scene } = props
  const faq = useFaqSheet('settings-notices')
  const kinds = scene.kinds
  const title = scene.title ?? '소식'
  const bannerKind = kinds?.length === 1 && (kinds[0] === 'event' || kinds[0] === 'cashshop') ? kinds[0] : null
  const shown = kinds ?? NOTICE_KINDS
  const emptyText = useEmptyNoticeText(shown, title)

  const lists = shown.map((kind) => scene.byKind[kind] ?? null)
  const merged = lists.flatMap((list) => list ?? [])
  const notices: readonly Notice[] | null = lists.every((list) => list === null)
    ? null
    : shown.length === 1
      ? merged
      : [...merged].sort(newestFirst)

  return (
    <ScreenScroll
      hasTabBar={false}
      header={
        <PageHeader>
          <PageHeaderTitleRow className="gap-2">
            <BackButton onPress={noop} />
            <View className="flex-row items-center">
              <Text className="text-lg font-bold text-text">{title}</Text>
              <FaqButton sheet={faq} />
            </View>
          </PageHeaderTitleRow>
        </PageHeader>
      }
    >
      <NexonMaintenanceBanner testID="notices-maintenance-banner" />
      <View className="gap-3 px-4 pb-4" testID="screen-SettingsNotices">
        {notices === null ? (
          <NoticesSkeleton bannerKind={bannerKind} />
        ) : notices.length === 0 ? (
          <EmptyState icon={ScrollTextIcon} title={emptyText} />
        ) : bannerKind !== null ? (
          notices.map((notice) => <NoticeBannerCard key={notice.id} notice={notice} onPress={noop} />)
        ) : (
          <NoticeLines notices={notices} onPress={noop} />
        )}
      </View>
    </ScreenScroll>
  )
}
