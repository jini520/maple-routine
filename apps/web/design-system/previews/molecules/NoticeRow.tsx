import { ProfitIcon } from '../../../src/components/atoms/icons'
import { FailedNotice, NoticeRow } from '../../../src/components/molecules/NoticeRow'
import type { Cards } from '../../card'

const noop = () => undefined

export const cards = {
  NoticeRow: {
    height: 130,
    render: () => (
      <NoticeRow icon={ProfitIcon} tone="accent" title="아직 처치한 보스가 없습니다" description="보스를 처치하면 수입이 자동으로 집계됩니다" />
    ),
  },
  FailedNotice: {
    height: 130,
    render: () => <FailedNotice title="이 기간을 불러오지 못했습니다" onRetry={noop} />,
  },
} satisfies Cards
