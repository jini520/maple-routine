import { LandingNotices } from '../../../src/components/organisms/LandingNotices'
import { LOADING_FEED, type NoticeFeed } from '../../../src/features/notices/notice-feed'
import type { Cards } from '../../card'
import { DEMO_NOTICE_FEED } from '../../notices'

const noop = () => undefined

const SETTLED_FEED: NoticeFeed = {
  ...LOADING_FEED,
  app: { status: 'ready', notices: [] },
  game: { status: 'failed' },
  update: { status: 'ready', notices: [] },
}

export const cards = {
  LandingNotices: {
    height: 360,
    width: 1232,
    render: () => (
      <div className="flex flex-col gap-8">
        <LandingNotices feed={DEMO_NOTICE_FEED} onOpenDetail={noop} onOpenList={noop} />
        <LandingNotices feed={LOADING_FEED} onOpenDetail={noop} onOpenList={noop} />
        <LandingNotices feed={SETTLED_FEED} onOpenDetail={noop} onOpenList={noop} />
      </div>
    ),
  },
} satisfies Cards
