import { NoticeDetailModal } from '../../../src/components/organisms/NoticeDetailModal'
import type { Cards } from '../../card'
import { DEMO_UPDATE_BLOCKS, demoNotice } from '../../notices'

const noop = () => undefined

const NOTICE = demoNotice('app')

export const cards = {
  NoticeDetailModal: {
    height: 560,
    width: 800,
    render: () => <NoticeDetailModal notice={NOTICE} lookup={{ status: 'found', notice: { ...NOTICE, blocks: [...DEMO_UPDATE_BLOCKS] } }} onClose={noop} />,
  },
} satisfies Cards
