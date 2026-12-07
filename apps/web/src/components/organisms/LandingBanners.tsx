'use client'

import { emptyNoticeText, NOTICE_KIND_LABELS, noticeDisplayTitle, noticePeriodLabel } from '@maple-routine/core/features/notice/notice-display'
import type { Notice, NoticeKind } from '@maple-routine/core/types/notice'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useState } from 'react'

import { NOTICE_FAILED_TEXT, type KindFeed, type NoticeFeed } from '../../features/notices/notice-feed'
import { NoticeBannerArt } from '../molecules/NoticeBannerCard'
import { NoticeLink } from '../molecules/NoticeLink'

/**
 * 블록마다의 폭. 그림 높이 203 에서 분류의 넥슨 썸네일 비율(이벤트 285:120 · 캐시샵 443:130)을 지킨 폭이다. 두 블록이 한 줄에서
 * 같은 높이로 서게 하려는 것이다.
 */
const BLOCKS = [
  { kind: 'event', width: 482 },
  { kind: 'cashshop', width: 692 },
] as const satisfies readonly { kind: NoticeKind; width: number }[]

export interface LandingBannersProps {
  readonly feed: NoticeFeed
  readonly onOpenDetail: (notice: Notice) => void
  readonly onOpenList: (kind: NoticeKind) => void
}

/**
 * 비로그인 홈의 진행 중인 이벤트 · 캐시샵 업데이트 블록. 배너 한 장과 그 제목 · 기간이고, 머리의 화살표로 넘긴다.
 *
 * @example
 * <LandingBanners feed={feed} onOpenDetail={openDetail} onOpenList={openList} />
 */
export function LandingBanners({ feed, onOpenDetail, onOpenList }: LandingBannersProps) {
  return (
    <div className="flex gap-[26px]">
      {BLOCKS.map((block) => (
        <BannerBlock
          key={block.kind}
          kind={block.kind}
          width={block.width}
          feed={feed[block.kind]}
          onOpenDetail={onOpenDetail}
          onOpenList={onOpenList}
        />
      ))}
    </div>
  )
}

/**
 * 배너 블록 하나. 첫 장에서는 이전, 끝 장에서는 다음을 누를 수 없고 바탕을 칠하지 않는다.
 *
 * @example
 * <BannerBlock kind="event" width={482} feed={feed.event} onOpenDetail={openDetail} onOpenList={openList} />
 */
export function BannerBlock({
  kind,
  width,
  feed,
  onOpenDetail,
  onOpenList,
}: {
  readonly kind: NoticeKind
  readonly width: number
  readonly feed: KindFeed
  readonly onOpenDetail: (notice: Notice) => void
  readonly onOpenList: (kind: NoticeKind) => void
}) {
  const [index, setIndex] = useState(0)
  const label = NOTICE_KIND_LABELS[kind]
  const notices = feed.status === 'ready' ? feed.notices : []
  const shown = Math.min(index, Math.max(notices.length - 1, 0))
  const current = notices[shown]

  return (
    <section aria-label={label} aria-busy={feed.status === 'loading'} className="flex flex-col gap-[11px]" style={{ width }}>
      <div className="flex h-7 items-center gap-1.5">
        <h2 className="text-base font-bold text-text">{label}</h2>
        <span className="flex-1" />
        <button type="button" onClick={() => onOpenList(kind)} className="text-xs font-bold text-accent-ink hover:underline">
          전체
        </button>
        <PagerButton label="이전 배너" disabled={shown === 0} onPress={() => setIndex(shown - 1)}>
          <ChevronLeft size={16} strokeWidth={2} aria-hidden="true" />
        </PagerButton>
        <PagerButton label="다음 배너" disabled={shown >= notices.length - 1} onPress={() => setIndex(shown + 1)}>
          <ChevronRight size={16} strokeWidth={2} aria-hidden="true" />
        </PagerButton>
      </div>
      {current === undefined ? (
        <BannerPlaceholder text={placeholderText(feed, label)} />
      ) : (
        <>
          <NoticeLink notice={current} onOpenDetail={onOpenDetail} className="block h-[203px] overflow-hidden rounded-[20px] bg-field">
            <NoticeBannerArt notice={current} />
          </NoticeLink>
          <div className="flex h-[43px] flex-col gap-[3px]">
            <p className="truncate text-base font-bold text-text">{noticeDisplayTitle(current)}</p>
            <p className="text-xs text-text-muted">{noticePeriodLabel(current)}</p>
          </div>
        </>
      )}
    </section>
  )
}

/** 배너가 없을 때 그림 자리의 글. 받는 중이면 글 없이 자리만 칠한다 */
function placeholderText(feed: KindFeed, label: string): string | null {
  if (feed.status === 'loading') return null
  return feed.status === 'failed' ? NOTICE_FAILED_TEXT : emptyNoticeText(label)
}

/** 배너가 없을 때의 그림 자리와 설명 자리. 블록 높이가 배너가 있을 때와 같다 */
function BannerPlaceholder({ text }: { readonly text: string | null }) {
  return (
    <>
      <div className="flex h-[203px] items-center justify-center rounded-[20px] bg-field">
        {text === null ? null : <p className="text-sm text-text-muted">{text}</p>}
      </div>
      <div className="h-[43px]" />
    </>
  )
}

function PagerButton({
  label,
  disabled,
  onPress,
  children,
}: {
  readonly label: string
  readonly disabled: boolean
  readonly onPress: () => void
  readonly children: React.ReactNode
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onPress}
      className={`flex size-7 items-center justify-center rounded-full ${
        disabled ? 'text-text-subtle' : 'bg-field text-text hover:bg-hover'
      }`}
    >
      {children}
    </button>
  )
}
