'use client'

import { MESO_QUICK_ADDS, FRAGMENT_PRICE_QUICK_ADDS } from '@maple-routine/core/constants/domain/meso-quick-adds'
import { COUNT_QUICK_ADDS } from '@maple-routine/core/constants/domain/quick-adds'
import {
  ALL_CHARACTERS,
  HUNT_LOOT_KIND_NAMES,
  heldNotesOf,
  isHeldLootKind,
  settleItemsOf,
  useHeldLoot,
  useHuntLootKinds,
  useLootForm,
  useSettleForm,
  type HeldLoot,
  type HeldLootLoaders,
  type HeldStandIn,
  type SettleItem,
} from '@maple-routine/core/features/cashbook/hunt-loot-sale-form'
import type { IncomeDraft } from '@maple-routine/core/features/cashbook/records'
import { useSheetSubmit } from '@maple-routine/core/features/cashbook/use-sheet-submit'
import type { HuntLoot, HuntLootKind } from '@maple-routine/core/lib/cashbook/hunt-loot'
import type { IncomeRecord } from '@maple-routine/core/storage/income'
import { useState, type ReactNode } from 'react'

import { AmountFigure } from '../molecules/AmountFigure'
import { Segment } from '../molecules/Segment'
import { CharacterSelectRow, FeeFieldRow, FieldCard, FieldRow, SaveFooter, characterSelectOptions, type CashbookCharacter } from './CashbookFields'
import { LootBlock, LootLine, NpcLootRow } from './HuntFields'

/** 사냥 전리품 판매 폼이 받는 것. 앱 시트가 이 폼에 넘기는 값이다 */
export interface HuntLootSaleFormProps extends HeldLootLoaders {
  /** 어느 분류로 열었나. 솔 에르다 조각이면 조각 칸 하나뿐이다. 옛 조각 정산 기록이 그 분류다 */
  readonly category: 'sol_erda_fragment' | 'hunt_loot_sale'
  /** 처음에 골라진 칸. 인벤토리의 코어 칸에서 열면 `core` 다 */
  readonly startLootKind?: HuntLootKind
  /** 대표 캐릭터 줄이 함께 세는 뺀 캐릭터. 인벤토리의 사냥 칸에서 열면 있다 */
  readonly standIn?: HeldStandIn
  /** 저장을 기다리는 동안. `분류` 를 막는다. 바꾸면 폼이 새로 서서 실패했을 때 친 값이 사라진다 */
  readonly locked?: boolean
  readonly editing?: IncomeRecord
  /** 새 기록 폼에 미리 적어 둘 값. 튜토리얼의 데모 화면이 준다 */
  readonly seed?: IncomeRecord
  readonly dateKey: string
  readonly characters: readonly CashbookCharacter[]
  readonly onSave: (draft: IncomeDraft) => void | Promise<void>
  /** 여러 줄을 한 번에. 아이템마다 · 캐릭터마다 한 줄씩 적는다 */
  readonly onSaveMany: (drafts: readonly IncomeDraft[]) => void | Promise<void>
  readonly onDelete?: () => void | Promise<void>
  readonly onClose: () => void
}

/**
 * 수입 사냥 전리품 판매 폼. 맨 위 `분류` 세그먼트로 조각 · 코어 · 소비 · 이벤트 칸을 가른다. 앱 시트의 같은 폼과 줄 차례가 같고, 아이템 · 분류 칸 ·
 * 보유 개수 · 저장할 기록은 core `hunt-loot-sale-form` 이 낸다.
 *
 * 열린 이벤트가 없으면 `이벤트` 칸이 없다. 한 번에 여러 아이템을 치고 저장은 아이템마다 한 줄이다. 고쳐 열면 그 줄의 아이템 하나만 서고
 * 분류 줄이 없다. 캐릭터 줄은 분류를 바꿔도 남는다.
 *
 * @example <HuntLootSaleForm category="hunt_loot_sale" dateKey={dateKey} characters={characters} loadFragmentStorage={loadFragmentStorage} loadHuntCoreStorage={loadHuntCoreStorage} onSave={save} onSaveMany={saveMany} onClose={close} />
 */
export function HuntLootSaleForm(props: HuntLootSaleFormProps) {
  const [ocid, setOcid] = useState<string | null>((props.editing ?? props.seed)?.ocid ?? null)
  const held = useHeldLoot(props)
  const { items, kinds, kind, setKind } = useHuntLootKinds(props.editing, props.category, props.dateKey, props.startLootKind)
  const notesOf = heldNotesOf(kind, held, props.standIn)
  const characters = characterSelectOptions(props.characters, { notesOf })

  const head = (
    <>
      <CharacterSelectRow
        optionCount={props.characters.length}
        // 모든 캐릭터는 보유를 세어 파는 새 기록에만 있다. 고치기는 기록 한 줄을 고치는 일이다.
        options={
          isHeldLootKind(kind) && props.editing === undefined
            ? [{ value: ALL_CHARACTERS, label: '모든 캐릭터', notes: notesOf(ALL_CHARACTERS) }, ...characters]
            : characters
        }
        selected={ocid}
        onSelect={setOcid}
      />
      {kinds.length > 1 ? (
        <FieldRow label="분류">
          <Segment label="분류" size="xs" options={kinds} selected={kind} labelOf={(each) => HUNT_LOOT_KIND_NAMES[each]} onSelect={(next) => {
              if (props.locked !== true) setKind(next)
            }}
          />
        </FieldRow>
      ) : null}
    </>
  )

  if (isHeldLootKind(kind)) {
    return <SettleForm key={kind} {...props} ocid={ocid} head={head} held={held} items={settleItemsOf(kind, { ocid, held, editing: props.editing, standIn: props.standIn })} />
  }
  return (
    <LootForm
      key={kind}
      {...props}
      // 조각 · 코어 칸에서 고른 모든 캐릭터는 이 칸에 없는 보기라 안 고른 것이다.
      ocid={ocid === ALL_CHARACTERS ? null : ocid}
      head={head}
      items={items.filter((item) => item.type === kind)}
      auction={kind === 'event'}
    />
  )
}

/**
 * 조각 · 코어 칸. 사냥에서 가격을 비워 보관한 것을 판 날에 적는다. 보유는 캐릭터별이라 캐릭터가 있어야 하고, 개수 칩 `모두` 가 그 보유다.
 * `모든 캐릭터` 를 고르면 개수를 못 치고 보유가 있는 캐릭터와 아이템마다 한 줄씩 저장한다.
 */
function SettleForm(
  props: HuntLootSaleFormProps & {
    readonly ocid: string | null
    readonly head: ReactNode
    /** 블록으로 서는 아이템. 조각 칸은 조각 하나, 코어 칸은 보유한 코어이고 아무도 없으면 코어 전부다 */
    readonly items: readonly SettleItem[]
    readonly held: HeldLoot | null
  },
) {
  const form = useSettleForm(props.editing ?? props.seed, props)
  const { all, drafts } = form
  const { saving, removing, submit, submitMany, remove } = useSheetSubmit(props)

  function save(): void {
    if (all || drafts.length > 1) {
      void submitMany(drafts)
      return
    }
    if (drafts[0] !== undefined) void submit(drafts[0])
  }

  return (
    <>
      <div className="min-h-0 flex-1 overflow-y-auto px-[22px]">
        <FieldCard>
          {props.head}
          {form.lines.map((line) => (
            // 개수를 치면서 상한인 보유 개수를 같은 블록 머리에서 본다
            <LootBlock
              key={line.id}
              iconAssetId={line.iconAssetId}
              name={line.name}
              right={
                <>
                  <span className="text-11 text-text-muted">보유</span>
                  <span className="text-xs font-bold text-text tabular-nums">{line.storage === null ? '-' : `${line.storage.toLocaleString()}개`}</span>
                </>
              }
            >
              <LootLine
                item={line.name}
                label="개당 가격"
                unit="메소"
                input={{
                  value: line.priceText,
                  onChange: (next) => form.type(line.id, 'price', next),
                  reading: true,
                  unitWord: '메소',
                  chips: FRAGMENT_PRICE_QUICK_ADDS,
                }}
              />
              {all ? (
                // 모든 캐릭터는 보유를 전부 판다. 칠 값이 없어 칸이 아니다.
                <LootLine item={line.name} label="개수" unit="개" text={line.count.toLocaleString()} />
              ) : (
                <LootLine
                  item={line.name}
                  label="개수"
                  unit="개"
                  input={{ value: line.countText, onChange: (next) => form.type(line.id, 'count', next), chips: line.countChips }}
                />
              )}
            </LootBlock>
          ))}
          <FeeFieldRow {...form.fee.row} />
        </FieldCard>
      </div>
      <SaveFooter
        editing={props.editing !== undefined}
        canSave={form.canSave}
        saving={saving}
        removing={removing}
        onSave={save}
        onDelete={props.onDelete === undefined ? undefined : () => void remove()}
      >
        <AmountFigure value={form.amount} unit="메소" />
      </SaveFooter>
    </>
  )
}

/**
 * 소비 · 이벤트 칸. 아이템마다 친 값을 들고 개수를 친 아이템만 한 줄씩 저장한다. 이벤트는 경매장에 팔아 단가를 치고 수수료를 아이템마다 떼며,
 * 소비는 NPC 가격이 정해져 개수만 친다.
 */
function LootForm(
  props: HuntLootSaleFormProps & { readonly ocid: string | null; readonly head: ReactNode; readonly items: readonly HuntLoot[]; readonly auction: boolean },
) {
  const editing = props.editing !== undefined
  const form = useLootForm(props.editing, { ocid: props.ocid, dateKey: props.dateKey, items: props.items, auction: props.auction })
  const { saving, removing, submit, submitMany, remove } = useSheetSubmit(props)

  function save(): void {
    // 고치기는 그 줄 하나다.
    if (editing) {
      if (form.drafts[0] !== undefined) void submit(form.drafts[0])
      return
    }
    void submitMany(form.drafts)
  }

  return (
    <>
      <div className="min-h-0 flex-1 overflow-y-auto px-[22px]">
        <FieldCard>
          {props.head}
          {props.items.map((item) => {
            const count = { value: form.typedOf(item.key).count, onChange: (next: string) => form.type(item.key, 'count', next), chips: COUNT_QUICK_ADDS }
            if (!props.auction) {
              return <NpcLootRow key={item.key} iconAssetId={item.iconAssetId} name={item.name} npcPriceMeso={item.npcPriceMeso ?? 0} input={count} />
            }
            return (
              <LootBlock key={item.key} iconAssetId={item.iconAssetId} name={item.name}>
                <LootLine
                  item={item.name}
                  label="개당 가격"
                  unit="메소"
                  input={{
                    value: form.typedOf(item.key).price,
                    onChange: (next) => form.type(item.key, 'price', next),
                    reading: true,
                    unitWord: '메소',
                    chips: MESO_QUICK_ADDS,
                  }}
                />
                <LootLine item={item.name} label="개수" unit="개" input={count} />
              </LootBlock>
            )
          })}
          {props.auction ? <FeeFieldRow {...form.fee.row} /> : null}
        </FieldCard>
      </div>
      <SaveFooter
        editing={editing}
        canSave={form.canSave}
        saving={saving}
        removing={removing}
        onSave={save}
        onDelete={props.onDelete === undefined ? undefined : () => void remove()}
      >
        <AmountFigure value={form.total} unit="메소" />
      </SaveFooter>
    </>
  )
}
