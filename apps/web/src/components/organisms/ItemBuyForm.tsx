'use client'

import { MESO_QUICK_ADDS } from '@maple-routine/core/constants/domain/meso-quick-adds'
import { COUNT_QUICK_ADDS } from '@maple-routine/core/constants/domain/quick-adds'
import { tariffOptions, useItemBuyForm } from '@maple-routine/core/features/cashbook/item-buy-form'
import type { SpendDraft } from '@maple-routine/core/features/cashbook/records'
import { useSpendSubmit } from '@maple-routine/core/features/cashbook/use-spend-submit'
import { itemKindNameOf, itemKinds } from '@maple-routine/core/lib/cashbook/categories'
import type { SpendRecord } from '@maple-routine/core/storage/spend'

import { AmountFigure } from '../molecules/AmountFigure'
import {
  AmountRow,
  CharacterSelectRow,
  CheckLine,
  FieldCard,
  ItemNameRow,
  MemoField,
  SaveFooter,
  SegmentRow,
  characterSelectOptions,
  type CashbookCharacter,
} from './CashbookFields'

/**
 * 지출 아이템 구매 폼. 앱 시트의 아이템 구매 폼과 같은 줄 차례이고, 값과 저장할 기록은 core `useItemBuyForm` 이 낸다.
 *
 * 종류가 장비면 금액 줄이 `구매 비용` 이고, 소비 · 기타 · 캐시면 `단가` 와 수량 줄이 선다. 관세 줄은 관세가 있는 종류에 선다. 관세는 친 금액을
 * 안 바꾸고 바닥의 큰 숫자에 더한다. 목록에서 고른 아이템은 메모 아래 체크로 인벤토리에 보관할 수 있다.
 *
 * @example <ItemBuyForm editing={record} dateKey={dateKey} characters={characters} loadStoreOwnerOf={load} onSave={save} onClose={close} />
 */
export function ItemBuyForm(props: {
  readonly editing?: SpendRecord
  readonly dateKey: string
  readonly characters: readonly CashbookCharacter[]
  /** 캐릭터의 메이플 ID · 월드를 찾는 함수를 읽는 콜백. 인벤토리에 보관할 주인이다 */
  readonly loadStoreOwnerOf?: () => Promise<(ocid: string) => { accountId: string; worldKey: string } | null>
  readonly onSave: (draft: SpendDraft) => void | Promise<void>
  readonly onDelete?: () => void | Promise<void>
  readonly onClose: () => void
}) {
  const form = useItemBuyForm(props.editing, { dateKey: props.dateKey, loadStoreOwnerOf: props.loadStoreOwnerOf })
  const { saving, removing, submit, remove } = useSpendSubmit(props)
  const { item } = form
  const [noTariff, withTariff] = tariffOptions()

  return (
    <>
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-[22px] pb-0.5">
        <FieldCard>
          <CharacterSelectRow optionCount={props.characters.length} options={characterSelectOptions(props.characters)} selected={form.owner} onSelect={form.setOwner} />
          <ItemNameRow label="구매 아이템" placeholder="아이템 명" picked={item.picked} name={item.name} onPick={item.pick} onType={item.type} />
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
            unitKey="itemBuy"
            chips={MESO_QUICK_ADDS}
          />
          {form.showsTariff ? (
            <SegmentRow
              label="관세"
              options={[noTariff, withTariff]}
              selected={form.hasTariff ? withTariff : noTariff}
              onSelect={(option) => form.setHasTariff(option !== noTariff)}
            />
          ) : null}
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
        </FieldCard>
        <MemoField value={form.memo} onChange={form.setMemo} />
        {/* 직접 친 이름과 캐릭터를 고르기 전에는 보관할 곳이 없어 흐린 채 꺼져 있다 */}
        <div className="flex px-1">
          <CheckLine label="인벤토리에 보관" checked={form.stored} disabled={!form.canStore} onToggle={form.toggleStore} />
        </div>
      </div>
      <SaveFooter
        editing={props.editing !== undefined}
        canSave={form.canSave}
        saving={saving}
        removing={removing}
        onSave={() => void submit(form.draft)}
        onDelete={props.onDelete === undefined ? undefined : () => void remove()}
      >
        {/* 관세를 더한 값이고 앱이 세므로 못 친다 */}
        <AmountFigure value={form.amount} unit="메소" />
      </SaveFooter>
    </>
  )
}
