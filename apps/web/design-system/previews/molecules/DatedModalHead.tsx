import { DatedModalHead } from '../../../src/components/molecules/DatedModalHead'
import { DateSelect } from '../../../src/components/molecules/DateSelect'
import { ModalBackButton } from '../../../src/components/atoms/ModalBackButton'
import type { Cards } from '../../card'

const noop = () => undefined
const DATE = '2026-12-08'

export const cards = {
  DatedModalHead: {
    height: 150,
    render: () => (
      <div className="flex w-[436px] flex-col gap-6">
        <DatedModalHead
          titleId="dated-modal-head-edit"
          title="강화 비용 보정"
          date={<DateSelect readOnly dateKey={DATE} label="강화한 날" />}
          onClose={noop}
          className=""
        />
        <DatedModalHead
          titleId="dated-modal-head-step"
          title="사냥"
          back={<ModalBackButton onClick={noop} />}
          date={<DateSelect dateKey={DATE} label="적는 날" expanded={false} onClick={noop} />}
          onClose={noop}
          className=""
        />
      </div>
    ),
  },
} satisfies Cards
