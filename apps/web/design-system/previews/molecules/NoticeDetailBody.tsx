import { NoticeDetailBody } from '../../../src/components/molecules/NoticeDetailBody'
import { detailBody } from '../../../src/features/notices/notice-detail'
import type { Cards } from '../../card'
import { DEMO_UPDATE_BLOCKS, demoNotice } from '../../notices'

/** 본문 블록이 있는 공지와, 블록 없이 평문만 있는 공지 */
const BLOCKS = demoNotice('app')
const PLAIN = demoNotice('app', 4)

export const cards = {
  NoticeDetailBody: {
    height: 560,
    render: () => (
      <div className="flex w-[676px] flex-col gap-8">
        <NoticeDetailBody body={detailBody(BLOCKS.body, { status: 'found', notice: { ...BLOCKS, blocks: [...DEMO_UPDATE_BLOCKS] } })} />
        <NoticeDetailBody body={detailBody(PLAIN.body, { status: 'found', notice: PLAIN })} />
        <NoticeDetailBody body={detailBody('', { status: 'failed' })} />
      </div>
    ),
  },
} satisfies Cards
