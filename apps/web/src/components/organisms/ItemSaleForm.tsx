'use client'

import { MESO_QUICK_ADDS } from '@maple-routine/core/constants/domain/meso-quick-adds'
import { COUNT_QUICK_ADDS } from '@maple-routine/core/constants/domain/quick-adds'
import { useItemSaleForm } from '@maple-routine/core/features/cashbook/item-sale-form'
import type { IncomeDraft } from '@maple-routine/core/features/cashbook/records'
import { useSheetSubmit } from '@maple-routine/core/features/cashbook/use-sheet-submit'
import { itemKindNameOf, itemKinds } from '@maple-routine/core/lib/cashbook/categories'
import type { IncomeRecord } from '@maple-routine/core/storage/income'

import { AmountFigure } from '../molecules/AmountFigure'
import {
  AmountRow,
  CharacterSelectRow,
  FeeFieldRow,
  FieldCard,
  ItemNameRow,
  MemoField,
  SaveFooter,
  SegmentRow,
  characterSelectOptions,
  type CashbookCharacter,
} from './CashbookFields'

/**
 * 수입 아이템 판매 폼. 경매장에서 판 것이다. 앱 시트의 아이템 판매 폼과 같은 줄 차례이고, 값과 저장할 기록은 core `useItemSaleForm` 이 낸다.
 *
 * 경매장이 수수료를 가져가 판 값과 번 돈이 다르다. 그래서 치는 자리는 금액 줄이고, 바닥의 큰 숫자는 수수료를 뗀 못 치는 합계다. 종류가
 * 장비면 금액 줄이 `판매 대금` 이고, 소비 · 기타면 `단가` 와 수량 줄이 선다.
 *
 * @example <ItemSaleForm editing={record} dateKey={dateKey} characters={characters} onSave={save} onDelete={remove} onClose={close} />
 */
export function ItemSaleForm(props: {
  readonly editing?: IncomeRecord
  readonly dateKey: string
  readonly characters: readonly CashbookCharacter[]
  readonly onSave: (draft: IncomeDraft) => void | Promise<void>
  readonly onDelete?: () => void | Promise<void>
  readonly onClose: () => void
}) {
  const form = useItemSaleForm(props.editing, props.dateKey)
  const { saving, removing, submit, remove } = useSheetSubmit(props)
  const { item } = form

  return (
    <>
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-[22px] pb-0.5">
        <FieldCard>
          <CharacterSelectRow optionCount={props.characters.length} options={characterSelectOptions(props.characters)} selected={form.ocid} onSelect={form.setOcid} />
          <ItemNameRow label="판매 아이템" placeholder="아이템 명" picked={item.picked} name={item.name} onPick={item.pick} onType={item.type} />
          {/* 목록에서 고른 아이템은 종류가 정해져 있어 칸이 없고, 목록에 없는 이름을 쳤을 때만 선다 */}
          {form.showsKind ? (
            <SegmentRow label="종류" options={itemKinds().map((each) => each.name)} selected={itemKindNameOf(form.itemKind)} onSelect={form.selectItemKind} />
          ) : null}
          <AmountRow
            label={form.amountLabel}
            value={form.typedText}
            onChange={form.setTypedText}
            unitWord="메소"
            reading
            unitKey="itemSale"
            chips={MESO_QUICK_ADDS}
          />
          {form.counts ? (
            <AmountRow
              label="수량"
              value={form.quantity.text}
              onChange={form.quantity.set}
              unitWord="개"
              chips={COUNT_QUICK_ADDS}
              pristine={form.quantity.pristine}
              count
            />
          ) : null}
          <FeeFieldRow {...form.fee.row} />
        </FieldCard>
        <MemoField value={form.memo} onChange={form.setMemo} />
      </div>
      <SaveFooter
        editing={props.editing !== undefined}
        canSave={form.canSave}
        saving={saving}
        removing={removing}
        onSave={() => void submit(form.draft)}
        onDelete={props.onDelete === undefined ? undefined : () => void remove()}
      >
        {/* 수수료를 뗀 합계이고 앱이 세므로 못 친다 */}
        <AmountFigure value={form.net} unit="메소" />
      </SaveFooter>
    </>
  )
}
