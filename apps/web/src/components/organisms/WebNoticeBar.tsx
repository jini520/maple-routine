import { formatIndex, formatIndexArrow, toneOf, trendOf } from '@maple-routine/core/features/market/format'
import { formatNoticeDate } from '@maple-routine/core/features/notice/format'
import type { MaspiResponse } from '@maple-routine/core/server/market'
import type { Notice } from '@maple-routine/core/types/notice'
import { ChevronRight, Megaphone } from 'lucide-react'
import Link from 'next/link'

import { TONE_TEXT } from '../../lib/market-tone'
import { SparkLine } from '../atoms/SparkLine'
import { NoticeLink } from '../molecules/NoticeLink'

export interface WebNoticeBarProps {
  /** 받지 못했으면 `null`. 칩은 사라지지 않고 `0.00` 과 평평한 선을 그린다 */
  readonly maspi: MaspiResponse | null
  /** 가장 최근 앱 공지. 없으면 공지 칸을 그리지 않는다 */
  readonly notice: Notice | null
  readonly onNoticePress: (notice: Notice) => void
}

/**
 * 모든 페이지의 상단 바 아래 공지 줄. 왼쪽은 MASPI 칩, 오른쪽은 가장 최근 앱 공지다. 공지는 그 공지의 페이지로 가고, 빌드 뒤에 올라와
 * 페이지가 없는 공지만 `onNoticePress` 로 상세 창을 연다.
 *
 * 높이는 늘 54 다. 공지가 없어도 줄의 자리를 지켜 본문이 위로 올라오지 않는다. 줄이 652(창 폭 700)보다 좁으면 공지 제목이 잘리지 않게
 * 발행일을 뺀다.
 *
 * @example
 * <WebNoticeBar maspi={maspi} notice={notice} onNoticePress={openDetail} />
 */
export function WebNoticeBar({ maspi, notice, onNoticePress }: WebNoticeBarProps) {
  return (
    <div className="@container flex h-[54px] items-stretch gap-2.5">
      <MaspiChip maspi={maspi} />
      {notice === null ? null : <NoticePill notice={notice} onPress={onNoticePress} />}
    </div>
  )
}

/**
 * MASPI 칩. 꺾은선 색은 30일 흐름, 화살표 색은 그날 등락이라 두 색이 엇갈리는 날이 있다.
 */
function MaspiChip({ maspi }: { readonly maspi: MaspiResponse | null }) {
  const values = maspi?.series.map((point) => point.value) ?? []
  const change = maspi?.change ?? null
  return (
    <Link
      href="/utility/maspi"
      aria-label="MASPI 보기"
      className="flex shrink-0 items-center gap-2.5 rounded-full bg-panel px-[18px] hover:bg-field"
    >
      <span className="text-xs font-bold text-text-muted">MASPI</span>
      <span className="rounded-full bg-accent-soft px-[5px] text-xs font-semibold text-accent-ink">beta</span>
      <SparkLine values={values} width={56} height={20} className={TONE_TEXT[trendOf(values)]} />
      <span className="flex items-baseline gap-[5px] text-xs font-bold tabular-nums">
        <span className="text-text">{formatIndex(maspi?.close ?? null)}</span>
        <span className={TONE_TEXT[toneOf(change)]}>{formatIndexArrow(change)}</span>
      </span>
    </Link>
  )
}

/** 본문의 첫 줄. 비었으면 빈 글자다 */
function firstLine(body: string): string {
  return body.split('\n').find((line) => line.trim() !== '')?.trim() ?? ''
}

function NoticePill({ notice, onPress }: { readonly notice: Notice; readonly onPress: (notice: Notice) => void }) {
  return (
    <NoticeLink
      notice={notice}
      onOpenDetail={onPress}
      className="flex min-w-0 flex-1 items-center gap-2.5 rounded-full bg-panel py-2 pr-[18px] pl-[11px] text-left hover:bg-field"
    >
      <span className="flex h-[30px] w-9 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent-ink">
        <Megaphone size={14} strokeWidth={2} aria-hidden="true" />
      </span>
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="flex min-w-0 items-center gap-1.5">
          <span className="shrink-0 rounded-full bg-accent-soft px-1.5 py-px text-xs font-semibold text-accent-ink">새 공지</span>
          <span className="truncate text-xs font-bold text-text">{notice.title}</span>
        </span>
        <span className="truncate text-xs text-text-muted">{firstLine(notice.body)}</span>
      </span>
      <span className="flex-1" />
      <span className="shrink-0 text-xs text-text-muted @max-[652px]:hidden">{formatNoticeDate(notice.publishedAt)}</span>
      <ChevronRight size={14} strokeWidth={2} className="shrink-0 text-text-subtle" aria-hidden="true" />
    </NoticeLink>
  )
}
