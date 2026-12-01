/**
 * 사냥 전리품 판매 폼. 맨 위 `분류` 세그먼트로 조각 · 소비 · 이벤트 칸을 가른다.
 *
 * | 분류 | 아이템 | 치는 것 | 수수료 |
 * |---|---|---|---|
 * | 조각 | 솔 에르다 조각 | 개당 가격 · 개수(보유까지) | 뗀다 |
 * | 소비 | NPC 가격이 정해진 아이템 | 개수 | 없다 |
 * | 이벤트 | 기간 안의 이벤트 아이템 | 아이템마다 개당 가격 · 개수 | 뗀다 |
 *
 * 아이템은 서버 전리품 표가 정한다. 열린 이벤트가 없으면 세그먼트에서 `이벤트` 칸을 뺀다. 고를 수 없는 칸을 흐리게
 * 세워 두면 쓸모없는 칸이 하나 느는 것이라서다.
 *
 * 한 번에 여러 아이템을 치고, 저장은 아이템마다 한 줄이다. 한 줄로 묶으면 통계와 하루 상세에서 아이템별 수익을 못 나눈다.
 * 조각 칸은 옛 조각 정산 그대로 `sol_erda_fragment` 한 줄이다. 수정으로 열면 그 줄의 아이템 하나만 서고 분류 줄이 없다.
 */
import { useState } from 'react'

import { AmountFigure } from '../../../components/molecules/AmountFigure/AmountFigure'
import { Segment } from '../../../components/molecules/Segment/Segment'
import { FeeRow } from '../../../components/organisms/FeeRow/FeeRow'
import { COUNT_QUICK_ADDS } from '@maple-routine/core/constants/domain/quick-adds'
import { MESO_QUICK_ADDS } from '@maple-routine/core/constants/domain/meso-quick-adds'
import { cashbookCategoryOf } from '@maple-routine/core/lib/cashbook/categories'
import type { HuntLoot } from '@maple-routine/core/lib/cashbook/hunt-loot'
import {
  ALL_CHARACTERS,
  HUNT_LOOT_KIND_NAMES,
  useHeldNotes,
  useHuntLootKinds,
  useLootForm,
  type LoadFragmentStorage,
} from '@maple-routine/core/features/cashbook/hunt-loot-sale-form'
import { useSheetSubmit } from '@maple-routine/core/features/cashbook/use-sheet-submit'
import { characterDecorOf, requiredCharacterOptions } from '../character-options'
import { AmountInput, FieldCard, FieldRow, SelectRow } from '../sheet-fields'
import { FragmentSettleForm } from './FragmentSettleForm'
import { type IncomeDraft, type IncomeFormProps } from './form-shared'
import { useSaveSlot } from './form-slots'
import { LootBlock, LootLine, NpcLootRow } from './loot-block'

export function HuntLootSaleForm(
  props: IncomeFormProps & {
    /** 어느 분류로 열었나. 솔 에르다 조각이면 조각 칸 하나뿐이다. */
    category: 'sol_erda_fragment' | 'hunt_loot_sale'
    loadFragmentStorage: LoadFragmentStorage
    onSaveMany: (drafts: readonly IncomeDraft[]) => void | Promise<void>
  },
): React.JSX.Element {
  const [ocid, setOcid] = useState<string | null>(props.editing?.ocid ?? null)
  // 아이템 · 분류 칸 · 보유 개수 · 저장할 기록은 웹의 창과 같은 core 훅이 낸다.
  const { items, kinds, kind, setKind } = useHuntLootKinds(props.editing, props.category, props.dateKey)
  const heldNotes = useHeldNotes(kind === 'fragment', props)
  const characterDecor = characterDecorOf(props.characters, { notes: heldNotes })

  const head = (
    <>
      <SelectRow
        testID="income-sheet-chain"
        label="캐릭터"
        placeholder="캐릭터 선택"
        options={
          // 모든 캐릭터는 새 조각 정산에만 있다. 수정은 기록 한 줄을 고치는 일이다.
          kind === 'fragment' && props.editing === undefined
            ? [{ value: ALL_CHARACTERS, label: '모든 캐릭터' }, ...requiredCharacterOptions(props.characters)]
            : requiredCharacterOptions(props.characters)
        }
        selected={ocid}
        onSelect={setOcid}
        decorOf={(value) =>
          value === ALL_CHARACTERS
            ? { icon: null, iconSize: 0, listNote: heldNotes[ALL_CHARACTERS] ?? null }
            : characterDecor(value)
        }
      />
      {kinds.length > 1 && (
        <FieldRow label="분류" testID="income-sheet-loot-kind">
          <Segment
            size="sm"
            options={kinds}
            selected={kind}
            labelOf={(each) => HUNT_LOOT_KIND_NAMES[each]}
            onSelect={setKind}
          />
        </FieldRow>
      )}
    </>
  )

  if (kind === 'fragment') {
    // 표에 조각 줄이 없으면 분류 줄의 이름 · 그림을 쓴다. 옛 조각 정산 카드가 그 분류다.
    const fragment = items.find((item) => item.type === 'fragment')
    const category = cashbookCategoryOf('income', 'sol_erda_fragment')
    return (
      <FragmentSettleForm
        {...props}
        ocid={ocid}
        head={head}
        iconAssetId={fragment?.iconAssetId ?? category?.iconAssetId ?? ''}
        name={fragment?.name ?? category?.name ?? ''}
      />
    )
  }
  return (
    <LootForm
      key={kind}
      {...props}
      // 조각 칸에서 고른 모든 캐릭터는 이 칸에 없는 보기라 안 고른 것이다.
      ocid={ocid === ALL_CHARACTERS ? null : ocid}
      head={head}
      items={items.filter((item) => item.type === kind)}
      auction={kind === 'event'}
    />
  )
}

/**
 * 소비 · 이벤트 칸. 아이템마다 친 값을 들고, 개수를 친 아이템만 한 줄씩 저장한다.
 *
 * 이벤트(`auction`)는 경매장에 팔아 단가를 치고 수수료를 아이템마다 뗀다. 소비는 NPC 가격이 정해져 개수만 친다.
 */
function LootForm(
  props: IncomeFormProps & {
    ocid: string | null
    head: React.ReactNode
    items: readonly HuntLoot[]
    auction: boolean
    onSaveMany: (drafts: readonly IncomeDraft[]) => void | Promise<void>
  },
): React.JSX.Element {
  const editing = props.editing !== undefined
  const form = useLootForm(props.editing, { ocid: props.ocid, dateKey: props.dateKey, items: props.items, auction: props.auction })
  const { fee } = form
  const { saving, submit, submitMany, remove } = useSheetSubmit(props)

  useSaveSlot(props.setSave, {
    editing,
    canSave: form.canSave,
    saving,
    onSave: () => {
      // 수정은 그 줄 하나다.
      if (editing) {
        if (form.drafts[0] !== undefined) void submit(form.drafts[0])
        return
      }
      void submitMany(form.drafts)
    },
    onDelete: props.onDelete === undefined ? undefined : () => void remove(),
  })

  return (
    <>
      <FieldCard>
        {props.head}

        {props.items.map((item) => {
          const countInput = (
            <AmountInput
              testID={`income-sheet-loot-count-${item.key}`}
              label="개수"
              context={item.name}
              unit="개"
              chips={COUNT_QUICK_ADDS}
              value={form.typedOf(item.key).count}
              onChange={(next) => form.type(item.key, 'count', next)}
            />
          )
          if (!props.auction) {
            return (
              <NpcLootRow key={item.key} iconAssetId={item.iconAssetId} name={item.name} npcPriceMeso={item.npcPriceMeso ?? 0}>
                {countInput}
              </NpcLootRow>
            )
          }
          return (
            <LootBlock key={item.key} iconAssetId={item.iconAssetId} name={item.name}>
              <LootLine label="개당 가격" unit="메소">
                <AmountInput
                  testID={`income-sheet-loot-price-${item.key}`}
                  label="개당 가격"
                  context={item.name}
                  icon="meso"
                  unit="메소"
                  reading
                  chips={MESO_QUICK_ADDS}
                  value={form.typedOf(item.key).price}
                  onChange={(next) => form.type(item.key, 'price', next)}
                />
              </LootLine>
              <LootLine label="개수" unit="개">
                {countInput}
              </LootLine>
            </LootBlock>
          )
        })}

        {props.auction && <FeeRow testID="income-sheet-fee" label="수수료" {...fee.row} />}
      </FieldCard>

      <AmountFigure value={form.total} unit="메소" testID="income-sheet-amount" />
    </>
  )
}
