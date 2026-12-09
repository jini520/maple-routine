import type { Cards } from '../../card'
import { MegaphoneIcon } from '../../parts/atoms/Icon'
import { EmptyState } from '../../parts/molecules/EmptyState'

const ACTION = { label: '추가하기', onClick: () => undefined }

export const cards: Cards = {
  EmptyState: {
    height: 270,
    width: 1160,
    render: () => (
      <div className="flex flex-row items-start gap-6">
        {[undefined, ACTION].map((action) => (
          <div key={action === undefined ? 'inline' : 'inline-action'} className="flex w-[320px] flex-col">
            <EmptyState icon={MegaphoneIcon} title="기록이 없어요" description="설명 한 줄" action={action} />
          </div>
        ))}
        {[undefined, ACTION].map((action) => (
          <div key={action === undefined ? 'page' : 'page-action'} className="flex w-[220px] flex-col">
            <EmptyState size="page" icon={MegaphoneIcon} title="기록이 없어요" description="설명 한 줄" action={action} />
          </div>
        ))}
      </div>
    ),
  },
}
