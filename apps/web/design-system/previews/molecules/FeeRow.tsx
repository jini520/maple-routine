import { FEE_OPTIONS } from '@maple-routine/core/features/cashbook/sale-fee-choice'
import { auctionFeePercentOf } from '@maple-routine/core/lib/mvp/grades'

import { FeeRow } from '../../../src/components/molecules/FeeRow'
import type { Cards } from '../../card'
import { DEMO_MVP_GRADE } from '../../demo'

const noop = () => undefined
const ROW_CLASS = 'flex min-h-11 items-center gap-3 rounded-[10px] bg-field px-3 py-2'

export const cards = {
  FeeRow: {
    height: 240,
    render: () => {
      const autoFee = { grade: DEMO_MVP_GRADE, percent: auctionFeePercentOf(DEMO_MVP_GRADE) }
      return (
        <div className="flex w-[420px] flex-col gap-2">
          <div className={ROW_CLASS}>
            <FeeRow label="판매 수수료" auto onAutoChange={noop} autoFee={autoFee} options={FEE_OPTIONS} selected="없음" onSelect={noop} />
          </div>
          <div className={ROW_CLASS}>
            <FeeRow
              label="수수료"
              auto
              onAutoChange={noop}
              autoFee={null}
              autoPlaceholder="캐릭터를 선택해 주세요"
              options={FEE_OPTIONS}
              selected="없음"
              onSelect={noop}
            />
          </div>
          <div className={ROW_CLASS}>
            <FeeRow label="수수료" auto={false} onAutoChange={noop} autoFee={autoFee} options={FEE_OPTIONS} selected="3%" onSelect={noop} />
          </div>
          <div className={ROW_CLASS}>
            <FeeRow label="분배 수수료" auto onAutoChange={noop} autoFee={autoFee} options={FEE_OPTIONS} selected="없음" onSelect={noop} disabled />
          </div>
        </div>
      )
    },
  },
} satisfies Cards
