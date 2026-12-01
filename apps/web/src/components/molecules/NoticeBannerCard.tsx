import { noticeBannerRatio, noticeDisplayTitle, noticePeriodLabel } from '@maple-routine/core/features/notice/notice-display'
import type { Notice, NoticeKind } from '@maple-routine/core/types/notice'
import { CalendarCheck } from 'lucide-react'

import { isWebLink } from '../../features/notices/notice-open'
import { NoticeLink } from './NoticeLink'

/**
 * 배너 그림. 그림이 없거나 웹 주소가 아니면 바탕만 칠한다. 칸 크기는 부모가 정한다.
 *
 * @example <NoticeBannerArt notice={notice} />
 */
export function NoticeBannerArt({ notice }: { readonly notice: Notice }) {
  const src = notice.thumbnailUrl
  if (src === undefined || !isWebLink(src)) return null
  // 넥슨 그림 서버의 주소라 빌드 때 줄이는 next/image 를 쓸 수 없다. 정적 내보내기에는 그림을 줄일 서버가 없다.
  return <img src={src} alt="" className="size-full object-cover" loading="lazy" />
}

/**
 * 이벤트 · 캐시샵 목록 창의 카드. 그림 · 제목 · 기간이고, 누르면 넥슨 페이지를 새 탭으로 연다.
 *
 * 그림 칸은 분류의 넥슨 썸네일 비율이다. 그림이 들어오기 전과 뒤의 높이가 같아 목록이 흔들리지 않는다.
 *
 * @example <NoticeBannerCard notice={notice} onOpenDetail={openDetail} />
 */
export function NoticeBannerCard({ notice, onOpenDetail }: { readonly notice: Notice; readonly onOpenDetail: (notice: Notice) => void }) {
  const period = noticePeriodLabel(notice)
  return (
    <NoticeLink
      notice={notice}
      onOpenDetail={onOpenDetail}
      className="flex w-full flex-col overflow-hidden rounded-[14px] bg-field hover:bg-hover"
    >
      <span className="block w-full overflow-hidden bg-hover" style={{ aspectRatio: noticeBannerRatio(notice.kind) }}>
        <NoticeBannerArt notice={notice} />
      </span>
      <span className="flex w-full flex-col gap-1 px-3.5 pt-2.5 pb-3">
        <span className="w-full truncate text-sm font-bold text-text">{noticeDisplayTitle(notice)}</span>
        {period === null ? null : (
          <span className="flex items-center gap-1 text-xs text-text-muted">
            <CalendarCheck size={12} strokeWidth={2} aria-hidden="true" />
            {period}
          </span>
        )}
      </span>
    </NoticeLink>
  )
}

/** 받는 동안의 카드. 카드와 같은 크기다 */
export function NoticeBannerCardSkeleton({ kind }: { readonly kind: NoticeKind }) {
  return (
    <div className="flex flex-col overflow-hidden rounded-[14px] bg-field" aria-hidden="true">
      <span className="block w-full bg-hover" style={{ aspectRatio: noticeBannerRatio(kind) }} />
      <span className="flex flex-col gap-1 px-3.5 pt-2.5 pb-3">
        <span className="flex h-5 items-center">
          <span className="h-3 w-[200px] rounded bg-line" />
        </span>
        <span className="flex h-[17px] items-center">
          <span className="h-2.5 w-[140px] rounded bg-line" />
        </span>
      </span>
    </div>
  )
}
