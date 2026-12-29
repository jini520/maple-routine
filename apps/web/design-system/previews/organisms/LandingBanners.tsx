import { BannerBlock, LandingBanners } from '../../../src/components/organisms/LandingBanners'
import { LOADING_FEED, type NoticeFeed } from '../../../src/features/notices/notice-feed'
import type { Cards } from '../../card'
import { DEMO_NOTICE_FEED } from '../../notices'

const noop = () => undefined

const SETTLED_FEED: NoticeFeed = {
  ...LOADING_FEED,
  event: { status: 'ready', notices: [] },
  cashshop: { status: 'failed' },
}

export const cards = {
  LandingBanners: {
    height: 800,
    width: 1232,
    render: () => (
      <div className="flex flex-col gap-8">
        <LandingBanners feed={DEMO_NOTICE_FEED} onOpenDetail={noop} onOpenList={noop} />
        <LandingBanners feed={LOADING_FEED} onOpenDetail={noop} onOpenList={noop} />
        <LandingBanners feed={SETTLED_FEED} onOpenDetail={noop} onOpenList={noop} />
      </div>
    ),
  },
  BannerBlock: {
    height: 640,
    render: () => (
      <div className="flex flex-col gap-4">
        <BannerBlock kind="event" widthClass="w-[482px]" feed={DEMO_NOTICE_FEED.event} onOpenDetail={noop} onOpenList={noop} />
        <BannerBlock kind="event" widthClass="w-[482px]" feed={{ status: 'failed' }} onOpenDetail={noop} onOpenList={noop} />
      </div>
    ),
  },
} satisfies Cards
