import { NoticeLine, NoticeLineSkeleton } from '../../../src/components/molecules/NoticeLine'
import type { Cards } from '../../card'
import { demoNotice } from '../../notices'

const noop = () => undefined

export const cards = {
  NoticeLine: {
    height: 160,
    render: () => (
      <div className="flex w-[676px] flex-col gap-1">
        {[demoNotice('app'), demoNotice('game'), demoNotice('update')].map((notice) => (
          <NoticeLine key={notice.id} notice={notice} onOpenDetail={noop} />
        ))}
      </div>
    ),
  },
  NoticeLineSkeleton: {
    height: 220,
    render: () => (
      <div className="flex w-[676px] flex-col gap-1">
        {[0, 1, 2].map((index) => (
          <NoticeLineSkeleton key={index} index={index} />
        ))}
      </div>
    ),
  },
} satisfies Cards
