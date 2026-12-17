import { tradeDateLabel } from '@maple-routine/core/features/trade-history/rows'

import { DateSelect } from '../../../src/components/molecules/DateSelect'
import type { Cards } from '../../card'

const noop = () => undefined
const DATE = '2026-12-08'

export const cards = {
  DateSelect: {
    height: 70,
    render: () => (
      <div className="flex items-center gap-3">
        <DateSelect dateKey={DATE} label="적는 날" expanded={false} onClick={noop} />
        <DateSelect dateKey={DATE} label="적는 날" expanded onClick={noop} />
        <DateSelect dateKey={DATE} label="시작일" text={tradeDateLabel(DATE, DATE, false)} expanded={false} onClick={noop} />
        <DateSelect readOnly dateKey={DATE} label="거래한 날" text={tradeDateLabel(DATE, DATE, true)} />
      </div>
    ),
  },
} satisfies Cards
