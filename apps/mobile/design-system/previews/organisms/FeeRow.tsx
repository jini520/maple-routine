import { auctionFeePercentOf } from '@maple-routine/core/lib/mvp/grades'

import { FEE_OPTIONS } from '../../../src/components/organisms/InputCard/input-card-values'
import type { Cards } from '../../card'
import { DEMO_MVP_GRADE } from '../../demo'
import { FeeRow } from '../../parts/organisms/FeeRow'

const noop = (): void => undefined

/** 데모 메이플 ID 의 등급(블랙)과 그 경매장 수수료 */
const AUTO_FEE = { grade: DEMO_MVP_GRADE, percent: auctionFeePercentOf(DEMO_MVP_GRADE) }

/** 가계부 시트의 줄(`field`)과 입력 카드 수수료 팝오버의 줄(`compact`). 안내 문구는 캐릭터를 고르기 전 수입 폼의 것이다 */
export const cards: Cards = {
  FeeRow: {
    height: 410,
    width: 400,
    render: () => (
      <div className="flex w-[358px] flex-col gap-4">
        <span className="text-xs text-text-muted">field · auto</span>
        <FeeRow label="수수료" auto onAutoChange={noop} autoFee={AUTO_FEE} options={FEE_OPTIONS} selected="3%" onSelect={noop} />
        <span className="text-xs text-text-muted">field · 직접 고름</span>
        <FeeRow label="수수료" auto={false} onAutoChange={noop} autoFee={AUTO_FEE} options={FEE_OPTIONS} selected="3%" onSelect={noop} />
        <span className="text-xs text-text-muted">field · auto · 등급 모름</span>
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
        <span className="text-xs text-text-muted">compact · auto · disabled</span>
        <div className="flex flex-col gap-3">
          <FeeRow variant="compact" label="판매 수수료" auto onAutoChange={noop} autoFee={AUTO_FEE} options={FEE_OPTIONS} selected="없음" onSelect={noop} />
          <FeeRow variant="compact" disabled label="분배 수수료" auto onAutoChange={noop} autoFee={AUTO_FEE} options={FEE_OPTIONS} selected="없음" onSelect={noop} />
        </div>
      </div>
    ),
  },
}
