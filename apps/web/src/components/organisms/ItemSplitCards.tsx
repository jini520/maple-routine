'use client'

import { MESO_QUICK_ADDS } from '@maple-routine/core/constants/domain/meso-quick-adds'
import { FEE_PERCENTS, SPLIT_MODES, type ItemSplit } from '@maple-routine/core/features/item-split/use-item-split'
import { MAX_PARTY_SIZE, type FeePercent } from '@maple-routine/core/lib/cashbook/item-split'
import { formatMesoUnits } from '@maple-routine/core/lib/drop/drop-price'
import { caretAfterDigits, digitsBefore } from '@maple-routine/core/lib/meso-input/meso-caret'
import { MESO_UNIT_LABELS, MESO_UNITS, shownUnitText } from '@maple-routine/core/lib/meso-input/meso-unit'
import { Copy } from 'lucide-react'
import { useLayoutEffect, useRef, type KeyboardEvent } from 'react'

import { NumberStepper } from '../molecules/NumberStepper'
import { Segment } from '../molecules/Segment'

/** 입력 카드. 테두리 없이 `panel` 판만 칠하고 안의 줄은 12 띄운다 */
const CARD_CLASS = 'flex flex-col gap-3 rounded-[14px] bg-panel p-4'
const TITLE_CLASS = 'text-xs font-bold text-text'

const FEE_OPTIONS = FEE_PERCENTS.map((percent) => `${percent}%` as const)

/** Enter 로 칸을 빠져나온다. 계산은 칠 때마다 하므로 Enter 가 할 일은 초점을 놓는 것뿐이다 */
function blurOnEnter(event: KeyboardEvent<HTMLInputElement>): void {
  if (event.key === 'Enter') event.currentTarget.blur()
}

/**
 * 판매가 카드. 머리에 `초기화`(판매가가 있을 때만)와 단위 세그먼트, 값 상자, 단위 칩 다섯이다. 값은 상자 안의 칸에서 바로 친다.
 *
 * @example <ItemSplitSaleCard split={split} />
 */
export function ItemSplitSaleCard({ split }: { readonly split: ItemSplit }) {
  const field = useRef<HTMLInputElement>(null)
  /** 다시 그린 뒤 커서를 둘 자리. 쉼표가 끼면 브라우저가 커서를 끝으로 보내서 숫자 개수로 되짚는다 */
  const caretDigits = useRef<number | null>(null)
  const shown = shownUnitText(split.saleText)
  useLayoutEffect(() => {
    if (caretDigits.current === null || field.current === null) return
    const at = caretAfterDigits(shown, caretDigits.current)
    field.current.setSelectionRange(at, at)
    caretDigits.current = null
  }, [shown])

  return (
    <section aria-label="판매가" className={CARD_CLASS}>
      <div className="flex h-6 items-center justify-between">
        <h2 className={TITLE_CLASS}>판매가</h2>
        {/* 단위는 값 상자 바로 위 오른쪽이다. `초기화` 는 그 왼쪽에 붙어 서서 세그먼트가 움직이지 않는다. */}
        <div className="flex items-center gap-3">
          {split.salePriceMeso > 0 ? (
            <button type="button" onClick={split.clearSale} className="text-xs font-semibold text-text-muted hover:text-text">
              초기화
            </button>
          ) : null}
          <Segment
            label="판매가 단위"
            size="xs"
            options={MESO_UNITS}
            selected={split.unit}
            onSelect={split.selectUnit}
            labelOf={(unit) => MESO_UNIT_LABELS[unit]}
          />
        </div>
      </div>
      {/* 억 · 만 읽기는 상자 안 위 오른쪽에 겹쳐 두어, 값을 치기 시작해도 상자 높이가 안 바뀐다. 초점을 든 상자는 가계부 칸과 같은
          `accent` 2px 그림자다. 테두리를 쓰지 않는 원칙이라 그림자로 그린다. */}
      <label className="relative flex h-14 cursor-maple-text items-center gap-2 rounded-xl bg-field px-3.5 pt-[18px] pb-1 focus-within:shadow-[0_0_0_2px_var(--color-accent)]">
        <span className="absolute top-1.5 right-3.5 text-11 text-text-muted tabular-nums">
          {split.salePriceMeso > 0 ? formatMesoUnits(split.salePriceMeso) : ''}
        </span>
        <input
          ref={field}
          aria-label="판매가"
          inputMode={split.unit === 'base' ? 'numeric' : 'decimal'}
          placeholder="0"
          value={shown}
          onChange={(event) => {
            caretDigits.current = digitsBefore(event.target.value, event.target.selectionStart ?? event.target.value.length)
            split.typeSale(event.target.value)
          }}
          onKeyDown={blurOnEnter}
          className="h-[25px] min-w-0 flex-1 bg-transparent text-right text-lg font-bold text-text tabular-nums outline-none placeholder:text-text-subtle"
        />
        <span className="shrink-0 text-xs text-text-muted">{split.unit === 'base' ? '메소' : `${MESO_UNIT_LABELS[split.unit]} 메소`}</span>
      </label>
      <div className="flex flex-wrap justify-end gap-1.5">
        {MESO_QUICK_ADDS.map((chip) => (
          <button
            key={chip.label}
            type="button"
            // 칩은 메소를 더한다. 억 단위에서 `+1억` 은 칸의 수를 1 올린다.
            onClick={() => split.addSale(chip.value)}
            className="h-6 rounded-full bg-field px-2 text-11 font-semibold text-text-muted tabular-nums hover:text-text"
          >
            {chip.label}
          </button>
        ))}
      </div>
    </section>
  )
}

/**
 * 분배 방식 카드. `기본` 이면 파티 인원 스테퍼, `비율` 이면 내 몫 % 칸이다. 두 줄의 높이를 36 으로 못박아 세그먼트를 누를 때 아래 카드가
 * 뛰지 않는다.
 *
 * @example <ItemSplitShareCard split={split} />
 */
export function ItemSplitShareCard({ split }: { readonly split: ItemSplit }) {
  return (
    <section aria-label="분배 방식" className={CARD_CLASS}>
      <div className="flex items-center justify-between gap-2.5">
        <h2 className={TITLE_CLASS}>분배 방식</h2>
        <Segment label="분배 방식" size="card" options={SPLIT_MODES} selected={split.mode} onSelect={split.selectMode} />
      </div>
      {split.mode === '기본' ? (
        <div className="flex h-9 items-center gap-2">
          <span className="text-xs tracking-[.04em] text-text-muted">파티 인원</span>
          <span className="rounded-full bg-accent-soft px-1.5 py-0.5 text-chip-xs font-semibold text-accent-ink tabular-nums">{`최대 ${MAX_PARTY_SIZE}명`}</span>
          <span className="flex-1" />
          <NumberStepper size="md" label="분배 파티원 수" value={split.partySize} max={MAX_PARTY_SIZE} onChange={split.setPartySize} />
        </div>
      ) : (
        // 받는 사람들의 비율은 나머지를 고르게 나눈 것으로 본다. 파는 사람이 아는 것은 자기 몫뿐이다. 숫자는 25 높이라 줄 전체가 % 칸이다.
        <label className="flex h-9 cursor-maple-text items-center gap-2">
          <span className="flex-1 text-xs tracking-[.04em] text-text-muted">분배 비율</span>
          <input
            aria-label="분배 비율 내 몫"
            inputMode="decimal"
            value={split.percentText}
            onChange={(event) => split.typePercent(event.target.value)}
            onKeyDown={blurOnEnter}
            className="h-[25px] w-16 rounded-md bg-transparent text-right text-lg font-bold text-text tabular-nums outline-none focus:shadow-[0_0_0_2px_var(--color-accent)]"
          />
          <span className="text-xs text-text-muted">%</span>
        </label>
      )}
    </section>
  )
}

/** 수수료 한 줄. 이름과 `3%` · `5%` 세그먼트다 */
function FeeLine({
  label,
  value,
  onChange,
}: {
  readonly label: '판매' | '분배'
  readonly value: FeePercent
  readonly onChange: (percent: FeePercent) => void
}) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-xs text-text">{label}</span>
      <Segment
        label={`${label} 수수료`}
        size="card"
        options={FEE_OPTIONS}
        selected={`${value}%`}
        onSelect={(option) => onChange(Number.parseInt(option, 10) as FeePercent)}
      />
    </div>
  )
}

/**
 * 경매장 수수료 카드. 판매와 분배의 수수료를 따로 고른다. MVP 실버 등급 이상이면 3%, 아니면 5% 다.
 *
 * @example <ItemSplitFeeCard split={split} />
 */
export function ItemSplitFeeCard({ split }: { readonly split: ItemSplit }) {
  return (
    <section aria-label="경매장 수수료" className={CARD_CLASS}>
      <h2 className={TITLE_CLASS}>경매장 수수료</h2>
      <FeeLine label="판매" value={split.saleFeePercent} onChange={split.setSaleFeePercent} />
      <FeeLine label="분배" value={split.splitFeePercent} onChange={split.setSplitFeePercent} />
    </section>
  )
}

/**
 * 정산 금액 카드. 판매가가 없으면 입력을 청하고, 혼자면 나눌 것이 없다고 말한다. 금액이 서면 오른쪽에 복사 아이콘이 붙는다.
 *
 * @example <ItemSplitResultCard salePriceMeso={split.salePriceMeso} transfer={split.transfer} onCopy={copy} />
 */
export function ItemSplitResultCard({
  salePriceMeso,
  transfer,
  onCopy,
}: {
  readonly salePriceMeso: number
  /** 한 명에게 보낼 금액. 혼자면 `null` 이다 */
  readonly transfer: number | null
  readonly onCopy: (transfer: number) => void
}) {
  return (
    <section aria-label="정산 금액" className="flex flex-col items-center gap-1 rounded-[14px] bg-panel px-4 py-5">
      <h2 className="text-xs text-text-muted">정산 금액</h2>
      {salePriceMeso === 0 ? (
        <p className="pt-1 text-sm text-text-muted">판매가를 입력하세요</p>
      ) : transfer === null ? (
        <p className="pt-1 text-sm text-text-muted">혼자서는 나눌 것이 없습니다</p>
      ) : (
        <>
          <div className="flex items-baseline gap-1">
            <span className="text-2xl font-bold text-text tabular-nums">{transfer.toLocaleString()}</span>
            <span className="text-xs text-text-muted">메소</span>
            <button
              type="button"
              aria-label="정산 금액 복사"
              onClick={() => onCopy(transfer)}
              className="self-center pl-1 text-text-muted hover:text-text"
            >
              <Copy aria-hidden="true" size={16} strokeWidth={2} />
            </button>
          </div>
          <p className="text-xs text-text-muted tabular-nums">{formatMesoUnits(transfer)}</p>
        </>
      )}
    </section>
  )
}
