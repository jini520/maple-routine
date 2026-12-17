import { noticeBannerRatio } from '@maple-routine/core/features/notice/notice-display'

import { NoticeBannerArt, NoticeBannerCard, NoticeBannerCardSkeleton } from '../../../src/components/molecules/NoticeBannerCard'
import type { Cards } from '../../card'
import { demoNotice } from '../../notices'

const noop = () => undefined

export const cards = {
  NoticeBannerArt: {
    height: 180,
    render: () => (
      <span className="block w-[332px] overflow-hidden rounded-[14px] bg-hover" style={{ aspectRatio: noticeBannerRatio('event') }}>
        <NoticeBannerArt notice={demoNotice('event')} />
      </span>
    ),
  },
  NoticeBannerCard: {
    height: 240,
    render: () => (
      <div className="grid w-[676px] grid-cols-2 items-start gap-3">
        <NoticeBannerCard notice={demoNotice('event')} onOpenDetail={noop} />
        <NoticeBannerCard notice={demoNotice('cashshop', 2)} onOpenDetail={noop} />
      </div>
    ),
  },
  NoticeBannerCardSkeleton: {
    height: 240,
    render: () => (
      <div className="grid w-[676px] grid-cols-2 items-start gap-3">
        <NoticeBannerCardSkeleton kind="event" />
        <NoticeBannerCardSkeleton kind="cashshop" />
      </div>
    ),
  },
} satisfies Cards
