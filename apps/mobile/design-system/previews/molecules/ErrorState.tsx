import type { Cards } from '../../card'
import { ErrorState, StaleBanner } from '../../parts/molecules/ErrorState'

const RETRY = { label: '다시 시도', onClick: () => undefined }

export const cards: Cards = {
  ErrorState: {
    height: 330,
    width: 680,
    render: () => (
      <div className="flex flex-col gap-6">
        <div className="flex flex-row gap-6">
          {[undefined, RETRY].map((action) => (
            <div key={action === undefined ? 'plain' : 'action'} className="flex w-[320px] flex-col">
              <ErrorState title="불러오지 못했어요" description="설명 한 줄" action={action} />
            </div>
          ))}
        </div>
        <div className="flex w-[320px] flex-col">
          <StaleBanner message="최신 데이터를 받지 못했어요" />
          <StaleBanner message="최신 데이터를 받지 못했어요" action={RETRY} />
        </div>
      </div>
    ),
  },
}
