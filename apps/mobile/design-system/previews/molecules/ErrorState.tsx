import { cardWidth, type Cards } from '../../card'
import { ErrorState, StaleBanner } from '../../parts/molecules/ErrorState'

/** 한 장면의 폭 */
const COLUMN_WIDTH = 320

const RETRY = { label: '다시 시도', onClick: () => undefined }

export const cards: Cards = {
  ErrorState: {
    height: 330,
    width: cardWidth(COLUMN_WIDTH * 2 + 24),
    render: () => (
      <div className="flex flex-col gap-6">
        <div className="flex flex-row gap-6">
          {[undefined, RETRY].map((action) => (
            <div key={action === undefined ? 'plain' : 'action'} className="flex flex-col" style={{ width: COLUMN_WIDTH }}>
              <ErrorState title="불러오지 못했어요" description="설명 한 줄" action={action} />
            </div>
          ))}
        </div>
        <div className="flex flex-col" style={{ width: COLUMN_WIDTH }}>
          <StaleBanner message="최신 데이터를 받지 못했어요" />
          <StaleBanner message="최신 데이터를 받지 못했어요" action={RETRY} />
        </div>
      </div>
    ),
  },
}
