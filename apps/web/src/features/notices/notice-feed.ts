/**
 * 웹이 서버에서 받은 공지 목록의 모양과, 화면이 그 목록에서 그릴 글을 고르는 순수 함수.
 *
 * 분류마다 받는 중 · 받음 · 실패를 따로 둔다. 빈 목록과 실패를 가르지 않으면 서버가 죽은 날 `아직 받은 공지가 없습니다` 가 선다.
 */
import { NOTICE_KINDS, type Notice, type NoticeKind } from '@maple-routine/core/types/notice'

/** 분류 하나의 조회 결과 */
export type KindFeed =
  | { readonly status: 'loading' }
  | { readonly status: 'ready'; readonly notices: readonly Notice[] }
  | { readonly status: 'failed' }

export type NoticeFeed = Readonly<Record<NoticeKind, KindFeed>>

/** 그림 배너로 보이는 분류. 끝난 글을 빼고, 목록 창이 두 열 카드다 */
export const BANNER_NOTICE_KINDS: readonly NoticeKind[] = ['event', 'cashshop']

/** 받지 못한 분류의 글. 빈 목록의 글과 갈라야 서버가 죽은 날 `아직 받은 … 없습니다` 가 서지 않는다 */
export const NOTICE_FAILED_TEXT = '소식을 불러오지 못했습니다'

/** 분류마다 받는 글 수. 목록 창이 이만큼 보이고, 비로그인 홈 · 공지 줄은 그 앞부분을 쓴다 */
export const FEED_LIMIT = 20

/** 사이트를 처음 열었을 때. 다섯 분류 모두 받는 중이다 */
export const LOADING_FEED: NoticeFeed = Object.fromEntries(
  NOTICE_KINDS.map((kind) => [kind, { status: 'loading' }]),
) as Record<NoticeKind, KindFeed>

/** 서버 조회의 답을 분류의 결과로. `null` 은 실패다 */
export function kindFeedOf(notices: readonly Notice[] | null): KindFeed {
  return notices === null ? { status: 'failed' } : { status: 'ready', notices }
}

/** 못 읽는 발행일은 맨 뒤로. 서버가 이상한 값을 보내도 읽히는 공지가 앞에 선다 */
function publishedAtMs(notice: Notice): number {
  const ms = new Date(notice.publishedAt).getTime()
  return Number.isNaN(ms) ? Number.NEGATIVE_INFINITY : ms
}

/**
 * 최근 발행순으로 앞의 `count` 개. 서버가 최근순으로 주지만 그 차례에 기대지 않는다.
 *
 * @example latestNotices(feed.notices, 3)
 */
export function latestNotices(notices: readonly Notice[], count: number): Notice[] {
  return [...notices].sort((a, b) => publishedAtMs(b) - publishedAtMs(a)).slice(0, count)
}

/**
 * 배너로 보일 이벤트 · 캐시샵. 끝난 것을 뺀다.
 *
 * 넥슨 목록은 게시 중인 글만 주지만, 서버에 남은 옛 글이 목록에 섞여 올 수 있다. `진행 중인 이벤트` 칸에 끝난 이벤트가
 * 서면 안 된다. 기간이 없는 글(캐시샵 상시 판매)은 끝나지 않은 것으로 본다.
 *
 * @param now 지금 시각(ms)
 */
export function ongoingBanners(notices: readonly Notice[], now: number): Notice[] {
  return notices.filter((notice) => {
    if (notice.endsAt === undefined) return true
    const end = new Date(notice.endsAt).getTime()
    return Number.isNaN(end) || end >= now
  })
}
