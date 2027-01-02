'use client'

import { MESO_QUICK_ADDS } from '@maple-routine/core/constants/domain/meso-quick-adds'
import type { SheetAccount } from '@maple-routine/core/features/cashbook/account-names'
import { catalogTilePrice, useCatalogSpendForm } from '@maple-routine/core/features/cashbook/catalog-spend-form'
import type { SpendDraft } from '@maple-routine/core/features/cashbook/records'
import { useSpendSubmit } from '@maple-routine/core/features/cashbook/use-spend-submit'
import { appImage, getAssetImage } from '@maple-routine/core/lib/assets/asset-lookup'
import type { SpendCategoryKey } from '@maple-routine/core/lib/cashbook/categories'
import { SPEND_REWARD_COIN, spendFormOf, type SpendCatalogChoice, type SpendCatalogGroup } from '@maple-routine/core/lib/cashbook/spend-catalog'
import { rowsOfGroups } from '@maple-routine/core/lib/cashbook/tile-rows'
import { formatMesoUnits } from '@maple-routine/core/lib/drop/drop-price'
import type { LastEpicDungeonRewards } from '@maple-routine/core/storage/last-epic-dungeon-rewards'
import type { SpendRecord } from '@maple-routine/core/storage/spend'
import { useRef, type ReactNode } from 'react'

import { imageSrc } from '../../lib/image-ref'
import { AmountFigure } from '../molecules/AmountFigure'
import {
  AmountRow,
  CharacterSelectRow,
  CountStepper,
  FieldCard,
  INPUT_ROW_CLASS,
  ROW_CLASS,
  RateRow,
  RowLabel,
  SaveFooter,
  SegmentRow,
  ownerSelectOptions,
  type CashbookCharacter,
} from './CashbookFields'

/** 항목을 골라 적는 지출 분류. 항목마다 가격이 참조표에 있다 */
export const CATALOG_SPEND_KEYS = ['content', 'event_bm', 'buff', 'scroll'] as const satisfies readonly SpendCategoryKey[]
export type CatalogSpendKey = (typeof CATALOG_SPEND_KEYS)[number]

/** 항목 타일 하나. 분류 고르기의 칸과 같은 상자이고 이름 아래에 가격이 선다. 그림이 없으면 글자가 왼쪽 끝부터 선다. 좁은 폭의 창에서는 이름과 가격의 줄을 바꿔 다 적는다 */
function ItemTile({ choice, onSelect }: { readonly choice: SpendCatalogChoice; readonly onSelect: (choice: SpendCatalogChoice) => void }) {
  const icon = getAssetImage(choice.iconAssetId)
  // 단계가 여럿이면 나란히 적는다(`7,500 | 30,000 메포`). 적을 때 가격을 치는 항목은 적을 값이 없다.
  const price = catalogTilePrice(choice.items)
  return (
    <button type="button" data-spend-tile={choice.key} aria-label={choice.label} onClick={() => onSelect(choice)} className="group w-1/2 p-0.5 text-left">
      <span className="flex h-[52px] items-center gap-2 rounded-[10px] bg-field px-2.5 group-hover:bg-hover phone:h-full phone:min-h-[52px] phone:py-1.5">
        {icon === null ? null : <img src={imageSrc(icon)} alt="" className="size-7 shrink-0 object-contain" />}
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="truncate text-xs font-bold text-text phone:break-keep phone:whitespace-normal">{choice.label}</span>
          {price === null ? null : <span className="truncate text-10 leading-[13px] text-text-muted tabular-nums phone:break-keep phone:whitespace-normal">{price}</span>}
        </span>
      </span>
    </button>
  )
}

/**
 * 항목 격자의 한 줄. 묶음 이름 아래에 타일이 한 줄에 둘씩 선다. 타일 하나짜리 묶음 둘은 한 줄에 나란히 서고(`rowsOfGroups`), 이름도 각자
 * 타일 바로 위에 선다.
 */
function TileRow({ row, onSelect }: { readonly row: readonly SpendCatalogGroup[]; readonly onSelect: (choice: SpendCatalogChoice) => void }) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex px-1">
        {row.map((group) => (
          <span key={group.key} className={`px-0.5 text-11 leading-[14px] font-bold text-text-subtle ${row.length === 2 ? 'w-1/2' : ''}`}>
            {group.group}
          </span>
        ))}
      </div>
      <div className="flex flex-wrap rounded-[14px] bg-panel p-1">
        {row.flatMap((group) => group.choices.map((choice) => <ItemTile key={choice.key} choice={choice} onSelect={onSelect} />))}
      </div>
    </div>
  )
}

/**
 * 에픽던전의 세라자르 주화 줄. 고른 단계가 주는 개수와 그 개수를 판 메소가 선다. 판매가가 있어야 금액이 왜 줄었는지가 이 줄에서 읽힌다.
 * 0단계뿐이어도 `0 개` 로 서 있다. 단계를 고를 때 줄이 새로 끼면 그 아래가 통째로 밀린다.
 */
function CoinRow({ coins, meso }: { readonly coins: number; readonly meso: number }) {
  const icon = appImage('selazar_coin')
  const ink = coins === 0 ? 'text-text-subtle' : 'font-bold text-text'
  return (
    <div className={`${ROW_CLASS} min-h-9 py-2`}>
      {icon === null ? null : <img src={imageSrc(icon)} alt={SPEND_REWARD_COIN.name} className="size-6 shrink-0 object-contain" />}
      {/* 개수는 고정 폭의 오른쪽 끝에 붙는다. `4` 와 `12` 의 폭 차이가 뒤의 글자를 밀지 않는다 */}
      <span className="flex w-[52px] shrink-0 items-baseline justify-end gap-1">
        <span className={`text-sm tabular-nums ${ink}`}>{coins}</span>
        <span className="text-xs text-text-muted">개</span>
      </span>
      <span className="shrink-0 text-xs text-text-muted">주화 판매</span>
      <span className="flex min-w-0 flex-1 items-baseline justify-end gap-1">
        <span className={`text-sm tabular-nums ${ink}`}>{formatMesoUnits(meso)}</span>
        <span className="text-xs text-text-muted">메소</span>
      </span>
    </div>
  )
}

/** 수량 스테퍼 줄. 상한이 있는 항목(몬스터 파크)의 수량이다 */
function QuantityStepperRow({ field, max }: { readonly field: Parameters<typeof CountStepper>[0]['field']; readonly max: number }) {
  const row = useRef<HTMLDivElement>(null)
  return (
    <div ref={row} className={`${INPUT_ROW_CLASS} min-h-9 py-2`}>
      <RowLabel label="수량" />
      <span className="flex-1" />
      <CountStepper anchor={row} label="수량" field={field} max={max} />
    </div>
  )
}

/**
 * 지출 컨텐츠 · 이벤트·BM · 버프 · 주문서 폼. 참조표의 항목을 골라 적는다. 앱 시트의 `CatalogForm` 과 같은 두 단계이고, 값과 저장할 기록은
 * core `useCatalogSpendForm` 이 낸다.
 *
 * ① 항목 격자에서 대표를 고른다. ② 고르면 같은 창이 칸 줄로 바뀌고 창 머리가 대표의 이름이 된다. 머리의 `‹` 는 격자로 한 걸음 돌아간다.
 * 고쳐 열면 그 기록의 칸 줄로 곧바로 열리고 돌아갈 곳이 없다. 머리는 창이 그리므로 이름과 돌아가는 길만 `head` 로 넘긴다.
 *
 * @example <CatalogSpendForm category="content" head={headFor} dateKey={dateKey} characters={characters} accounts={accounts} lastPointRate={rate} lastEpicDungeonRewards={last} onSave={save} onClose={close} />
 */
export function CatalogSpendForm(props: {
  readonly category: CatalogSpendKey
  readonly editing?: SpendRecord
  readonly dateKey: string
  readonly characters: readonly CashbookCharacter[]
  /** 캐릭터 뒤에 서는 메이플 ID 보기. 메이플 ID 에 붙일 수 없는 분류는 빈 목록이다 */
  readonly accounts: readonly SheetAccount[]
  /** 마지막으로 쓴 메소마켓 시세. 메포 항목의 기본값 */
  readonly lastPointRate: number | null
  /** 던전마다 마지막 에픽던전 리워드 */
  readonly lastEpicDungeonRewards: LastEpicDungeonRewards
  /** 창 머리. 이름과 격자로 돌아가는 길(격자에서는 `null`)을 받아 그린다 */
  readonly head: (title: string, back: (() => void) | null) => ReactNode
  readonly onSave: (draft: SpendDraft) => void | Promise<void>
  readonly onDelete?: () => void | Promise<void>
  readonly onClose: () => void
}) {
  const form = useCatalogSpendForm(props.category, props.editing, {
    dateKey: props.dateKey,
    lastPointRate: props.lastPointRate,
    lastEpicDungeonRewards: props.lastEpicDungeonRewards,
    characters: props.characters,
    accounts: props.accounts,
  })
  const { saving, removing, submit, remove } = useSpendSubmit(props)
  const { choice, scope } = form
  const editing = props.editing !== undefined

  return (
    <>
      {props.head(form.title, choice === null ? null : form.clearChoice)}
      {choice === null && !editing ? (
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-[22px] pb-[22px]">
          {rowsOfGroups(form.groups).map((row) => (
            <TileRow key={row[0]!.key} row={row} onSelect={form.selectChoice} />
          ))}
        </div>
      ) : (
        <>
          <div className="min-h-0 flex-1 overflow-y-auto px-[22px]">
            <FieldCard>
              <CharacterSelectRow
                optionCount={props.characters.length + props.accounts.length}
                options={ownerSelectOptions(props.characters, props.accounts)}
                selected={form.owner}
                onSelect={form.selectOwner}
              />
              {/* 형태마다 한 줄이고 0단계에서 시작한다. 0단계는 클리어하면 받는 기본 보상이라 안 산 상태다 */}
              {form.forms.map((each) => (
                <SegmentRow
                  key={each}
                  label={spendFormOf(each)?.name ?? each}
                  options={form.tierOptions}
                  selected={form.tierOf(each)}
                  onSelect={(tier) => form.setTier(each, tier)}
                />
              ))}
              {form.givesCoins ? <CoinRow coins={form.coins} meso={form.coinMeso} /> : null}
              {/* 축마다 한 줄이고 처음에는 아무것도 안 골랐다. 남은 항목이 그 축을 안 가지면 잠긴다 */}
              {form.axes.map((each) => (
                <SegmentRow
                  key={each.axis}
                  label={each.axis}
                  options={each.values}
                  selected={form.optionOf(each.axis)}
                  disabled={!form.isAxisOpen(each.axis)}
                  onSelect={(value) => form.selectOption(each.axis, value)}
                />
              ))}
              {form.tierNames.length > 0 ? <SegmentRow label="단계" options={form.tierNames} selected={form.tierName} onSelect={form.selectTier} /> : null}
              {form.typesPrice ? (
                <AmountRow
                  label="개당 가격"
                  value={form.priceText}
                  onChange={form.setPriceText}
                  unitWord="메소"
                  reading
                  unitKey="catalogUnitPrice"
                  chips={MESO_QUICK_ADDS}
                />
              ) : null}
              {/* 상한이 있으면 스테퍼, 없으면 치는 칸이다. 상한이 없는 수량은 클 수 있어 하나씩 올리기가 안 맞는다 */}
              {!form.showsQuantity ? null : form.maxQuantity === undefined ? (
                <AmountRow
                  label="수량"
                  value={form.quantity.text}
                  onChange={form.quantity.set}
                  chips={form.quantityChips}
                  pristine={form.quantity.pristine}
                  count
                />
              ) : (
                <QuantityStepperRow field={form.quantity} max={form.maxQuantity} />
              )}
              {form.usesPoint ? <RateRow value={form.rateText} onChange={form.setRateText} /> : null}
            </FieldCard>
          </div>
          <SaveFooter
            editing={editing}
            canSave={form.canSave}
            saving={saving}
            removing={removing}
            onSave={() => void submit(form.draft)}
            onDelete={props.onDelete === undefined ? undefined : () => void remove()}
          >
            {/* 단계를 고르기 전에도 0 으로 선다. 단가를 아직 모를 뿐 셀 자리는 이미 있다 */}
            {scope === null ? undefined : <AmountFigure value={form.totalMeso} unit="메소" />}
          </SaveFooter>
        </>
      )}
    </>
  )
}
