import { NoticeBlocks } from '../../../src/components/molecules/NoticeBlocks'
import type { Cards } from '../../card'
import { DEMO_SURVEY_BLOCKS, DEMO_UPDATE_BLOCKS } from '../../notices'

export const cards = {
  NoticeBlocks: {
    height: 340,
    render: () => (
      <div className="flex w-[676px] flex-col gap-8">
        <NoticeBlocks blocks={[...DEMO_UPDATE_BLOCKS]} />
        <NoticeBlocks blocks={[...DEMO_SURVEY_BLOCKS]} />
      </div>
    ),
  },
} satisfies Cards
