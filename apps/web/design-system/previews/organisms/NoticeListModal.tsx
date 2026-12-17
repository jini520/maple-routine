import { NoticeListModal } from '../../../src/components/organisms/NoticeListModal'
import type { Cards } from '../../card'
import { DEMO_NOTICE_FEED } from '../../notices'

const noop = () => undefined

export const cards = {
  NoticeListModal: {
    height: 760,
    width: 800,
    render: () => <NoticeListModal kind="app" feed={DEMO_NOTICE_FEED.app} onOpenDetail={noop} onClose={noop} />,
  },
} satisfies Cards
