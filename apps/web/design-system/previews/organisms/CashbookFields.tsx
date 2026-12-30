import { MESO_QUICK_ADDS } from '@maple-routine/core/constants/domain/meso-quick-adds'
import { COUNT_QUICK_ADDS } from '@maple-routine/core/constants/domain/quick-adds'
import { HEXA_MODES } from '@maple-routine/core/features/cashbook/hexa-matrix-form'
import { HUNT_LOOT_KIND_NAMES } from '@maple-routine/core/features/cashbook/hunt-loot-sale-form'
import { FEE_OPTIONS } from '@maple-routine/core/features/cashbook/sale-fee-choice'
import { catalogEntryOf } from '@maple-routine/core/features/inventory/catalog'
import { itemKinds } from '@maple-routine/core/lib/cashbook/categories'
import { FREE_CURRENCY_LABELS, amountChipsOf, labelOfCurrency, unitOfCurrency } from '@maple-routine/core/lib/cashbook/free-currency'
import { mesoTextOf } from '@maple-routine/core/lib/meso-input/meso-pad'
import { auctionFeePercentOf } from '@maple-routine/core/lib/mvp/grades'
import { useRef, type ReactNode, type RefObject } from 'react'

import { AmountFigure } from '../../../src/components/molecules/AmountFigure'
import { Segment } from '../../../src/components/molecules/Segment'
import {
  AmountInput,
  AmountRow,
  CharacterSelectRow,
  CheckLine,
  CountStepper,
  FeeFieldRow,
  FieldCard,
  FieldRow,
  INPUT_ROW_CLASS,
  ItemNameRow,
  MemoField,
  RateRow,
  RowLabel,
  SaveFooter,
  SegmentRow,
  SelectRow,
  TextRow,
  characterSelectOptions,
  ownerSelectOptions,
} from '../../../src/components/organisms/CashbookFields'
import type { Cards } from '../../card'
import { ADELE, DEMO_CHARACTERS, DEMO_DROP_PRICES, DEMO_MAPLE_ID_NAMES, DEMO_MVP_GRADE } from '../../demo'

const noop = () => undefined

/** 가계부 창의 칸 폭. 480 창에서 좌우 22 를 뺀 폭 */
const FORM_WIDTH = 436

const CHARACTER_OPTIONS = characterSelectOptions(DEMO_CHARACTERS)

const LEVEL_OPTIONS = characterSelectOptions(DEMO_CHARACTERS, { level: true })

const OWNER_OPTIONS = ownerSelectOptions(
  DEMO_CHARACTERS,
  Object.entries(DEMO_MAPLE_ID_NAMES).map(([accountId, label]) => ({ accountId, label })),
)

/** 데모 판매가가 가장 높은 드롭 아이템 */
const TOP_ITEM_KEY = Object.entries(DEMO_DROP_PRICES).sort(([, a], [, b]) => b - a)[0]?.[0] ?? ''
const TOP_ITEM = catalogEntryOf(TOP_ITEM_KEY, null)
const TOP_ITEM_PRICE = DEMO_DROP_PRICES[TOP_ITEM_KEY] ?? 0

const AUTO_FEE = { grade: DEMO_MVP_GRADE, percent: auctionFeePercentOf(DEMO_MVP_GRADE) }
const MANUAL_FEE = FEE_OPTIONS.find((option) => option === `${AUTO_FEE.percent}%`) ?? FEE_OPTIONS[0]

const ITEM_KIND_NAMES = itemKinds().map((kind) => kind.name)
const HUNT_LOOT_KINDS = Object.keys(HUNT_LOOT_KIND_NAMES) as (keyof typeof HUNT_LOOT_KIND_NAMES)[]

/** 안 건드린 수량 칸. 가계부 폼의 수량은 1 에서 시작 */
const FIRST_COUNT = { text: mesoTextOf(1), pristine: true, set: noop }

function Form({ children }: { readonly children: ReactNode }) {
  return <div style={{ width: FORM_WIDTH }}>{children}</div>
}

/** 숫자 칸의 판이 붙는 칸 줄 */
function InputLine({ children }: { readonly children: (anchor: RefObject<HTMLDivElement | null>) => ReactNode }) {
  const line = useRef<HTMLDivElement>(null)
  return (
    <div ref={line} className={INPUT_ROW_CLASS}>
      {children(line)}
    </div>
  )
}

export const cards = {
  FieldCard: {
    height: 260,
    render: () => (
      <Form>
        <FieldCard>
          <SelectRow label="캐릭터" placeholder="캐릭터 선택" options={OWNER_OPTIONS} selected={ADELE.ocid} onSelect={noop} />
          <TextRow label="내용" placeholder="내용" value="" onChange={noop} />
          <SegmentRow label="통화" options={FREE_CURRENCY_LABELS} selected={labelOfCurrency('meso')} onSelect={noop} />
          <AmountRow label="금액" value="" onChange={noop} unitWord={unitOfCurrency('meso')} reading chips={amountChipsOf('meso')} />
          <AmountRow label="수량" value={FIRST_COUNT.text} onChange={noop} chips={[]} pristine count />
        </FieldCard>
      </Form>
    ),
  },
  RowLabel: {
    height: 60,
    render: () => (
      <div className="flex items-center gap-6">
        <RowLabel label="시세 · 1억당" required />
        <RowLabel label="옮길 메소" />
      </div>
    ),
  },
  FieldRow: {
    height: 130,
    render: () => (
      <Form>
        <FieldCard>
          <FieldRow label="분류">
            <Segment label="분류" size="xs" options={HUNT_LOOT_KINDS} selected={HUNT_LOOT_KINDS[0] ?? null} labelOf={(kind) => HUNT_LOOT_KIND_NAMES[kind]} onSelect={noop} />
          </FieldRow>
          <FieldRow label="판매 가격">
            <span className="text-right text-sm font-bold text-text tabular-nums">{TOP_ITEM_PRICE.toLocaleString()}</span>
            <span className="shrink-0 text-xs text-text-muted">메소</span>
          </FieldRow>
        </FieldCard>
      </Form>
    ),
  },
  TextRow: {
    height: 80,
    render: () => (
      <Form>
        <FieldCard>
          <TextRow label="내용" placeholder="내용" value="" onChange={noop} />
        </FieldCard>
      </Form>
    ),
  },
  SegmentRow: {
    height: 180,
    render: () => (
      <Form>
        <FieldCard>
          <SegmentRow label="통화" options={FREE_CURRENCY_LABELS} selected={labelOfCurrency('meso')} onSelect={noop} />
          <SegmentRow label="종류" options={ITEM_KIND_NAMES} selected={null} onSelect={noop} />
          <SegmentRow label="강화 종류" options={HEXA_MODES} selected={HEXA_MODES[0]} disabled onSelect={noop} />
        </FieldCard>
      </Form>
    ),
  },
  FeeFieldRow: {
    height: 190,
    render: () => (
      <Form>
        <FieldCard>
          <FeeFieldRow auto onAutoChange={noop} autoFee={AUTO_FEE} options={FEE_OPTIONS} selected={MANUAL_FEE} onSelect={noop} />
          <FeeFieldRow auto onAutoChange={noop} autoFee={null} autoPlaceholder="캐릭터를 선택해 주세요" options={FEE_OPTIONS} selected={FEE_OPTIONS[0]} onSelect={noop} />
          <FeeFieldRow auto={false} onAutoChange={noop} autoFee={AUTO_FEE} options={FEE_OPTIONS} selected={MANUAL_FEE} onSelect={noop} />
        </FieldCard>
      </Form>
    ),
  },
  CharacterSelectRow: {
    height: 140,
    render: () => (
      <Form>
        <FieldCard>
          <CharacterSelectRow optionCount={CHARACTER_OPTIONS.length} options={CHARACTER_OPTIONS} selected={ADELE.ocid} onSelect={noop} />
          <CharacterSelectRow optionCount={CHARACTER_OPTIONS.length} options={CHARACTER_OPTIONS} selected={null} onSelect={noop} />
        </FieldCard>
      </Form>
    ),
  },
  SelectRow: {
    height: 190,
    render: () => (
      <Form>
        <FieldCard>
          <SelectRow label="캐릭터" placeholder="캐릭터 선택" options={CHARACTER_OPTIONS} selected={ADELE.ocid} onSelect={noop} />
          <SelectRow label="캐릭터" placeholder="캐릭터 선택" options={CHARACTER_OPTIONS} selected={null} onSelect={noop} />
          <SelectRow label="캐릭터" placeholder="캐릭터 선택" options={LEVEL_OPTIONS} selected={ADELE.ocid} onSelect={noop} />
        </FieldCard>
      </Form>
    ),
  },
  AmountInput: {
    height: 130,
    render: () => (
      <Form>
        <FieldCard>
          <InputLine>
            {(line) => (
              <>
                <RowLabel label="옮길 메소" />
                <CheckLine label={'이번주 보스\n수입 옮기기'} checked={false} small onToggle={noop} />
                <AmountInput anchor={line} label="옮길 메소" value="" onChange={noop} reading unitWord="메소" unitKey="bossIncomeTransfer" chips={MESO_QUICK_ADDS} />
                <span className="-ml-1.5 shrink-0 text-xs text-text-muted">메소</span>
              </>
            )}
          </InputLine>
          <InputLine>
            {(line) => (
              <>
                <RowLabel label="판매 대금" />
                <AmountInput
                  anchor={line}
                  label="판매 대금"
                  value={mesoTextOf(TOP_ITEM_PRICE)}
                  onChange={noop}
                  reading
                  unitWord="메소"
                  unitKey="itemSale"
                  chips={MESO_QUICK_ADDS}
                />
                <span className="-ml-1.5 shrink-0 text-xs text-text-muted">메소</span>
              </>
            )}
          </InputLine>
        </FieldCard>
      </Form>
    ),
  },
  AmountRow: {
    height: 170,
    render: () => (
      <Form>
        <FieldCard>
          <AmountRow label="판매 대금" value={mesoTextOf(TOP_ITEM_PRICE)} onChange={noop} unitWord="메소" reading unitKey="itemSale" chips={MESO_QUICK_ADDS} />
          <AmountRow label="금액" value="" onChange={noop} unitWord={unitOfCurrency('meso')} reading chips={amountChipsOf('meso')} />
          <AmountRow label="수량" value={FIRST_COUNT.text} onChange={noop} unitWord="개" chips={COUNT_QUICK_ADDS} pristine count />
        </FieldCard>
      </Form>
    ),
  },
  RateRow: {
    height: 130,
    render: () => (
      <Form>
        <FieldCard>
          <RateRow value="" onChange={noop} />
          <RateRow label="구매 월드 시세 · 1억당" value="" onChange={noop} required={false} />
        </FieldCard>
      </Form>
    ),
  },
  CountStepper: {
    height: 130,
    render: () => (
      <Form>
        <FieldCard>
          <InputLine>
            {(line) => (
              <>
                <RowLabel label="수량" />
                <span className="flex-1" />
                <CountStepper anchor={line} label="수량" field={FIRST_COUNT} />
              </>
            )}
          </InputLine>
          <InputLine>
            {(line) => (
              <>
                <span className="flex-1" />
                <CountStepper anchor={line} label="소재" unitWord="소재" field={FIRST_COUNT} />
              </>
            )}
          </InputLine>
        </FieldCard>
      </Form>
    ),
  },
  ItemNameRow: {
    height: 130,
    render: () => (
      <Form>
        <FieldCard>
          <ItemNameRow label="판매 아이템" placeholder="아이템 명" picked={TOP_ITEM} name={TOP_ITEM?.name ?? ''} onPick={noop} onType={noop} />
          <ItemNameRow label="구매 아이템" placeholder="아이템 명" picked={null} name="" onPick={noop} onType={noop} />
        </FieldCard>
      </Form>
    ),
  },
  MemoField: {
    height: 120,
    render: () => (
      <Form>
        <MemoField value="" onChange={noop} />
      </Form>
    ),
  },
  CheckLine: {
    height: 70,
    render: () => (
      <div className="flex flex-wrap items-center gap-6">
        <CheckLine label="인벤토리에 보관" checked onToggle={noop} />
        <CheckLine label="인벤토리에 보관" checked={false} onToggle={noop} />
        <CheckLine label="인벤토리에 보관" checked={false} disabled onToggle={noop} />
        <CheckLine label={'이번주 보스\n수입 옮기기'} checked small onToggle={noop} />
      </div>
    ),
  },
  SaveFooter: {
    height: 880,
    render: () => (
      <div className="flex flex-col gap-4">
        <div className="w-[480px] rounded-[28px] bg-panel">
          <SaveFooter editing={false} canSave={false} saving={false} onSave={noop}>
            <AmountFigure value={0} unit="메소" />
          </SaveFooter>
        </div>
        <div className="w-[480px] rounded-[28px] bg-panel">
          <SaveFooter editing canSave saving={false} onSave={noop} onDelete={noop}>
            <AmountFigure value={TOP_ITEM_PRICE} unit="메소" />
          </SaveFooter>
        </div>
        <div className="w-[480px] rounded-[28px] bg-panel">
          <SaveFooter editing={false} canSave saving onSave={noop}>
            <AmountFigure value={TOP_ITEM_PRICE} unit="메소" />
          </SaveFooter>
        </div>
        <div className="w-[480px] rounded-[28px] bg-panel">
          <SaveFooter editing canSave saving onSave={noop} onDelete={noop}>
            <AmountFigure value={TOP_ITEM_PRICE} unit="메소" />
          </SaveFooter>
        </div>
        <div className="w-[480px] rounded-[28px] bg-panel">
          <SaveFooter editing canSave saving removing onSave={noop} onDelete={noop}>
            <AmountFigure value={TOP_ITEM_PRICE} unit="메소" />
          </SaveFooter>
        </div>
      </div>
    ),
  },
} satisfies Cards
