import { formatRosterError } from '@maple-routine/core/features/schedule-sync/format'

import { ErrorState } from '../../../src/components/molecules/ErrorState'
import type { Cards } from '../../card'

const noop = () => undefined

export const cards = {
  ErrorState: {
    height: 330,
    render: () => {
      const rateLimited = formatRosterError({ kind: 'rateLimited' }, 'characterSetup')
      return (
        <div className="flex w-[360px] flex-col gap-4">
          <ErrorState
            title="게임 데이터를 받지 못했습니다"
            description="네트워크 연결을 확인한 뒤 다시 시도해주세요."
            action={{ label: '다시 시도', onClick: noop }}
          />
          <ErrorState title={rateLimited.title} description={rateLimited.description} />
        </div>
      )
    },
  },
} satisfies Cards
