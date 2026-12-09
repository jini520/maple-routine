import { cardWidth, type Cards } from '../../card'
import { MegaphoneIcon } from '../../parts/atoms/Icon'
import { EmptyState } from '../../parts/molecules/EmptyState'

/** 화면 안 칸과 화면 한 장에 선 빈 상태의 폭 */
const INLINE_WIDTH = 320
const PAGE_WIDTH = 220

const ACTION = { label: '추가하기', onClick: () => undefined }

export const cards: Cards = {
  EmptyState: {
    height: 270,
    width: cardWidth(INLINE_WIDTH * 2 + PAGE_WIDTH * 2 + 24 * 3),
    render: () => (
      <div className="flex flex-row items-start gap-6">
        {[undefined, ACTION].map((action) => (
          <div key={action === undefined ? 'inline' : 'inline-action'} className="flex flex-col" style={{ width: INLINE_WIDTH }}>
            <EmptyState icon={MegaphoneIcon} title="기록이 없어요" description="설명 한 줄" action={action} />
          </div>
        ))}
        {[undefined, ACTION].map((action) => (
          <div key={action === undefined ? 'page' : 'page-action'} className="flex flex-col" style={{ width: PAGE_WIDTH }}>
            <EmptyState size="page" icon={MegaphoneIcon} title="기록이 없어요" description="설명 한 줄" action={action} />
          </div>
        ))}
      </div>
    ),
  },
}
