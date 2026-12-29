'use client'

import { MESO_QUICK_ADDS } from '@maple-routine/core/constants/domain/meso-quick-adds'
import { COUNT_QUICK_ADDS } from '@maple-routine/core/constants/domain/quick-adds'
import type { HeldLootLoaders, HeldStandIn } from '@maple-routine/core/features/cashbook/hunt-loot-sale-form'
import { dataStartFloorDateKey } from '@maple-routine/core/features/cashbook/range'
import type { IncomeDraft } from '@maple-routine/core/features/cashbook/records'
import { useSheetSubmit } from '@maple-routine/core/features/cashbook/use-sheet-submit'
import { inventoryOwnerKeyOf, useInventoryAddForm, type InventoryAddInitial } from '@maple-routine/core/features/inventory/add-form'
import { INVENTORY_DELETE_TITLE } from '@maple-routine/core/features/inventory/copy'
import { useInventoryEditForm } from '@maple-routine/core/features/inventory/edit-form'
import { inventoryItemIconOf, inventoryItemNameOf } from '@maple-routine/core/features/inventory/item-look'
import type { InventoryOwner } from '@maple-routine/core/features/inventory/load'
import { useInventorySaleForm, type InventoryItemCell } from '@maple-routine/core/features/inventory/sale-form'
import { isSaveRejected } from '@maple-routine/core/features/manual-save/run'
import { useSaveWait } from '@maple-routine/core/features/manual-save/use-save-wait'
import { findHuntLoot } from '@maple-routine/core/lib/cashbook/hunt-loot'
import { getCurrentKstDateKey } from '@maple-routine/core/lib/scheduler/reset-clock'
import type { NewInventoryItem } from '@maple-routine/core/storage/inventory'
import { useId, useRef, useState, type ReactNode } from 'react'

import { useNowMs } from '../../lib/use-now'
import { WorldEmblem } from '../atoms/WorldEmblem'
import { AmountFigure } from '../molecules/AmountFigure'
import { DatedModalHead } from '../molecules/DatedModalHead'
import { DateSelect } from '../molecules/DateSelect'
import { ItemBlock } from '../molecules/ItemBlock'
import { CalendarPopover } from './CalendarPopover'
import { AmountRow, FeeFieldRow, FieldCard, ItemNameRow, MemoField, SaveFooter, SelectRow, type CashbookCharacter } from './CashbookFields'
import { LootLine } from './HuntFields'
import { HuntLootSaleForm } from './HuntLootSaleForm'
import { ModalFrame } from './ModalFrame'
import { NoticeModal } from './NoticeModal'

/** 지금을 다시 읽는 간격. 판매 창은 연 때의 오늘을 날짜의 처음 값과 끝으로 쓴다 */
const NOW_TICK_MS = 60_000

/**
 * 저장 한 번. 실패하면 창을 지키고 저장 중만 푼다. 무엇이 잘못됐는지는 저장을 준 쪽의 토스트가 말한다. 다른 기기 때문에 거절된 저장은 다시
 * 눌러도 같은 답이라 닫는다.
 */
function useSubmit<T>(save: (value: T) => Promise<void>, onClose: () => void): { readonly saving: boolean; readonly submit: (value: T) => Promise<void> } {
  const [saving, setSaving] = useState(false)
  async function submit(value: T): Promise<void> {
    if (saving) return
    setSaving(true)
    try {
      await save(value)
    } catch (error) {
      if (!isSaveRejected(error)) {
        setSaving(false)
        return
      }
    }
    onClose()
  }
  return { saving, submit }
}

/**
 * 머리의 날짜 알약과 그 아래 달력. 판매 창과 사냥 조각 판매 창의 머리에 선다.
 *
 * @param label 알약이 읽어 주는 이름
 */
function useDatePick(
  label: string,
  dateKey: string,
  setDateKey: (next: string) => void,
  range: { readonly min: string; readonly max: string },
): { readonly select: ReactNode; readonly calendar: ReactNode } {
  const anchor = useRef<HTMLButtonElement>(null)
  const [rect, setRect] = useState<DOMRect | null>(null)
  return {
    select: (
      <DateSelect
        ref={anchor}
        dateKey={dateKey}
        label={label}
        expanded={rect !== null}
        onClick={() => setRect(rect === null ? (anchor.current?.getBoundingClientRect() ?? null) : null)}
      />
    ),
    calendar:
      rect === null ? null : (
        <CalendarPopover
          anchor={anchor}
          anchorRect={rect}
          selected={dateKey}
          min={range.min}
          max={range.max}
          onConfirm={(next) => {
            setDateKey(next)
            setRect(null)
          }}
          onClose={() => setRect(null)}
        />
      ),
  }
}

/**
 * 판매 · 수정 · 넣기의 480 창. 가계부 기록 창과 같은 판이고 머리는 제목 · 날짜(판매만) · X 다. 칸이 적어 높이는 내용을 따른다.
 */
function InventoryFormFrame({
  title,
  date,
  saving,
  onClose,
  children,
}: {
  readonly title: string
  readonly date?: ReactNode
  /** 서버 답을 기다리는 중. 그동안 닫지 않는다. 닫으면 실패했을 때 친 값이 사라진다 */
  readonly saving: boolean
  readonly onClose: () => void
  readonly children: ReactNode
}) {
  const titleId = useId()
  const close = () => {
    if (!saving) onClose()
  }
  return (
    <ModalFrame width={480} labelledBy={titleId} onClose={close} className="overflow-hidden rounded-[28px]">
      <DatedModalHead titleId={titleId} title={title} date={date} onClose={close} />
      {children}
    </ModalFrame>
  )
}

/** 인벤토리 칸의 아이템 블록. 주인은 메이플 ID · 월드다 */
function InventoryItemBlock({ cell, owner, right, children }: { readonly cell: InventoryItemCell; readonly owner: string; readonly right?: string; readonly children?: ReactNode }) {
  return (
    <ItemBlock icon={inventoryItemIconOf(cell.itemKey)} name={inventoryItemNameOf(cell.itemKey)} right={right} ownerLabel="메이플 ID · 월드" owner={owner}>
      {children}
    </ItemBlock>
  )
}

/** 남은 개수 글자. 장비는 늘 하나라 적지 않는다 */
function remainingTextOf(cell: InventoryItemCell): string | undefined {
  return cell.itemKindKey === 'equipment' ? undefined : `${cell.count.toLocaleString('ko-KR')}개`
}

/**
 * 넣은 아이템 · 기타 조각의 판매 창. 앱의 `InventorySaleSheet` 와 같은 줄이고, 값과 저장할 기록은 core `useInventorySaleForm` 이 낸다.
 *
 * 아이템 블록(그림 · 이름 · 메이플 ID · 월드 · 남은 개수) 아래에 단가 · 수량(장비는 판매 대금)과 수수료 줄이 서고, 칸 판 밖에 메모 칸이
 * 선다. 기타 조각은 앱처럼 개당 가격 · 개수 줄이 블록 안에 선다. 바닥의 큰 숫자는 수수료를 뗀 합계다.
 *
 * @example <InventorySaleModal cell={cell} owner={owners[cell.item.id]} onSave={saveIncomeRecord} onClose={close} />
 */
export function InventorySaleModal({
  cell,
  owner,
  onSave,
  onClose,
}: {
  readonly cell: InventoryItemCell
  readonly owner: string
  readonly onSave: (draft: IncomeDraft) => Promise<void>
  readonly onClose: () => void
}) {
  const nowMs = useNowMs(NOW_TICK_MS)
  const [todayDateKey] = useState(() => getCurrentKstDateKey(new Date(nowMs)))
  const form = useInventorySaleForm(cell, todayDateKey)
  const { saving, submit } = useSheetSubmit({ onSave, onClose })
  const date = useDatePick('판 날', form.dateKey, form.setDateKey, { min: form.floorDateKey, max: todayDateKey })
  const name = inventoryItemNameOf(cell.itemKey)
  const price = { value: form.priceText, onChange: form.setPriceText, unitWord: '메소', reading: true, unitKey: 'itemSale', chips: MESO_QUICK_ADDS } as const
  const count = { value: form.quantityText, onChange: form.setQuantityText, chips: COUNT_QUICK_ADDS, count: true } as const

  return (
    <InventoryFormFrame title={form.title} date={date.select} saving={saving} onClose={onClose}>
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-[22px] pb-0.5">
        <FieldCard>
          <InventoryItemBlock cell={cell} owner={owner} right={remainingTextOf(cell)}>
            {form.fragment ? (
              <>
                <LootLine item={name} label={form.priceLabel} unit="메소" input={price} />
                <LootLine item={name} label={form.countLabel} unit="개" input={count} />
              </>
            ) : null}
          </InventoryItemBlock>
          {form.fragment ? null : <AmountRow label={form.priceLabel} {...price} />}
          {form.fragment || form.equipment ? null : <AmountRow label={form.countLabel} unitWord="개" {...count} />}
          <FeeFieldRow {...form.fee.row} />
        </FieldCard>
        <MemoField value={form.memo} onChange={form.setMemo} />
      </div>
      <SaveFooter editing={false} canSave={form.canSave} saving={saving} onSave={() => void submit(form.draft)}>
        <AmountFigure value={form.net} unit="메소" />
      </SaveFooter>
      {date.calendar}
    </InventoryFormFrame>
  )
}

/**
 * 넣은 아이템의 수정 창. 그 칸에 지금 남은 개수만 고친다. 아이템 · 주인은 바꿀 수 없어 아이템 블록 하나에 모으고 수량 줄만 둔다. 넣은
 * 아이템에는 날짜가 없어 머리에 날짜가 없다.
 *
 * @example <InventoryEditModal cell={cell} owner={owner} onSave={(remaining) => editInventoryRemaining(cell.item.id, remaining)} onClose={close} />
 */
export function InventoryEditModal({
  cell,
  owner,
  onSave,
  onClose,
}: {
  readonly cell: InventoryItemCell
  readonly owner: string
  readonly onSave: (remaining: number) => Promise<void>
  readonly onClose: () => void
}) {
  const form = useInventoryEditForm(cell)
  const { saving, submit } = useSubmit(onSave, onClose)
  return (
    <InventoryFormFrame title="아이템 수정" saving={saving} onClose={onClose}>
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-[22px] pb-0.5">
        <FieldCard>
          <InventoryItemBlock cell={cell} owner={owner} />
          <AmountRow label="수량" value={form.quantityText} onChange={form.setQuantityText} unitWord="개" chips={COUNT_QUICK_ADDS} count />
        </FieldCard>
      </div>
      <SaveFooter editing canSave={form.canSave} saving={saving} onSave={() => void submit(form.remaining)} />
    </InventoryFormFrame>
  )
}

/**
 * 넣기 창의 주인 보기 한 줄. 첫 줄은 메이플 ID 이름, 둘째 줄은 월드 엠블럼과 그 메이플 ID · 월드의 대표 캐릭터 이름이다. 같은 메이플 ID
 * 라도 월드가 다르면 보기가 따로 서므로 둘째 줄이 둘을 가른다.
 */
function OwnerOption({ owner, selected }: { readonly owner: InventoryOwner; readonly selected: boolean }) {
  return (
    <span className="flex min-w-0 flex-col gap-0.5">
      <span className={`truncate text-sm font-bold ${selected ? 'text-accent-ink' : 'text-text'}`}>{owner.mapleIdName}</span>
      <span className="flex min-w-0 items-center gap-1">
        <WorldEmblem worldKey={owner.worldKey} height={16} width={16} />
        <span className={`truncate text-xs ${selected ? 'text-accent-ink' : 'text-text-muted'}`}>{owner.characterName}</span>
      </span>
    </span>
  )
}

/**
 * 아이템 넣기 창. 주인(메이플 ID · 월드) → 아이템 → 수량 차례이고, 값과 저장할 기록은 core `useInventoryAddForm` 이 낸다.
 *
 * 아이템 칸은 가계부 아이템 이름 칸처럼 칸에서 바로 치고 칸 아래 목록에서 고른다. 목록에 없는 이름은 넣을 수 없어 `직접 입력` 줄이 없다.
 * 종류는 고른 아이템의 종류라 칸이 없고, 수량 줄은 고른 아이템이 개수를 세는 종류일 때만 선다.
 *
 * 메이플 ID · 월드 보기는 배선이 읽어 넘긴다. 창이 저장소를 읽지 않아야 화면 캔버스가 데모 보기를 넣어 그린다.
 *
 * @example <InventoryAddModal owners={owners} onSave={addToInventory} onClose={close} />
 */
export function InventoryAddModal({
  owners: ownerOptions,
  initial,
  onSave,
  onClose,
}: {
  readonly owners: readonly InventoryOwner[]
  /** 처음 값. 화면 캔버스가 다 고른 창을 그릴 때 준다 */
  readonly initial?: InventoryAddInitial
  readonly onSave: (item: NewInventoryItem) => Promise<void>
  readonly onClose: () => void
}) {
  const form = useInventoryAddForm(ownerOptions, initial)
  const { owners, item, draft } = form
  const { saving, submit } = useSubmit(onSave, onClose)
  return (
    <InventoryFormFrame title="아이템 넣기" saving={saving} onClose={onClose}>
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-[22px] pb-0.5">
        <FieldCard>
          <SelectRow
            label="메이플 ID · 월드"
            placeholder="메이플 ID · 월드 선택"
            options={owners.map((owner) => ({ value: inventoryOwnerKeyOf(owner), label: owner.label }))}
            selected={form.ownerKey}
            onSelect={form.setOwnerKey}
            renderOption={(option, selected) => {
              const owner = owners.find((each) => inventoryOwnerKeyOf(each) === option.value)
              return owner === undefined ? null : <OwnerOption owner={owner} selected={selected} />
            }}
          />
          <ItemNameRow label="아이템" placeholder="아이템 명" picked={item} name={item?.name ?? ''} onPick={form.setItem} />
          {form.counts ? (
            <AmountRow label="수량" value={form.quantityText} onChange={form.setQuantityText} unitWord="개" chips={COUNT_QUICK_ADDS} count />
          ) : null}
        </FieldCard>
      </div>
      <SaveFooter
        editing={false}
        canSave={draft !== null}
        saving={saving}
        onSave={() => {
          if (draft !== null) void submit(draft)
        }}
      />
    </InventoryFormFrame>
  )
}

/**
 * 넣은 아이템의 삭제 확인. 앱처럼 배지 없는 400 창이고, 지울 아이템 · 주인 · 남은 개수를 보여 다른 칸을 눌렀으면 지우기 전에 알 수 있다.
 * 되돌릴 수 없는 일이라 주 버튼이 `취소` 이고 `삭제` 는 빨간 글자로 내린다.
 *
 * @example <InventoryDeleteConfirm cell={cell} owner={owner} onDelete={remove} onClose={close} />
 */
export function InventoryDeleteConfirm({
  cell,
  owner,
  onDelete,
  onClose,
}: {
  readonly cell: InventoryItemCell
  readonly owner: string
  /** 던지면 창을 닫지 않는다. 실패 문구는 부른 쪽이 띄운다 */
  readonly onDelete: () => void | Promise<void>
  readonly onClose: () => void
}) {
  // 창은 서버가 받은 뒤에 닫는다. 먼저 닫으면 실패 문구가 무엇에 대한 것인지 알 수 없다.
  const { waiting, run } = useSaveWait(onClose)
  const busy = waiting !== null
  return (
    <NoticeModal
      title={INVENTORY_DELETE_TITLE}
      content={<InventoryItemBlock cell={cell} owner={owner} right={remainingTextOf(cell)} />}
      action={{ label: '취소', onClick: onClose, disabled: busy }}
      secondary={{ label: '삭제', onClick: () => void run(onDelete), danger: true, busy, disabled: busy }}
      onClose={busy ? () => undefined : onClose}
    />
  )
}

/**
 * 사냥 조각 · 코어 칸의 판매 창. 가계부 기록 창의 `사냥 전리품 판매` 폼을 그 아이템의 칸이 골라진 채 담은 480 창이다. 둘 다 가계부 사냥 기록에서 생겨 그 폼으로
 * 팔아 왔으므로 같은 일을 두 모양으로 하지 않는다. 앱도 수입 시트를 그 분류로 바로 열어 분류 고르기로 돌아가는 `‹` 가 없다.
 *
 * @example <HuntSaleModal itemKey={cell.itemKey} characters={characters} dataStartDate={dataStartDate} loadFragmentStorage={loadFragmentStorage} loadHuntCoreStorage={loadHuntCoreStorage} onSave={saveIncomeRecord} onSaveMany={saveIncomeRecords} onClose={close} />
 */
export function HuntSaleModal(props: HeldLootLoaders & {
  /** 판매를 누른 칸의 아이템 */
  readonly itemKey: string
  readonly characters: readonly CashbookCharacter[]
  /** 대표 캐릭터 줄이 함께 세는 뺀 캐릭터. 칸에 든 뺀 캐릭터의 보유를 얼굴 캐릭터의 줄이 센다 */
  readonly standIn?: HeldStandIn
  /** 기록 시작일. 손으로 적는 날의 가장 이른 날이고, 없으면 18개월 하한이다 */
  readonly dataStartDate: string | null
  readonly onSave: (draft: IncomeDraft) => Promise<void>
  readonly onSaveMany: (drafts: readonly IncomeDraft[]) => Promise<void>
  readonly onClose: () => void
}) {
  const titleId = useId()
  const nowMs = useNowMs(NOW_TICK_MS)
  const [todayDateKey] = useState(() => getCurrentKstDateKey(new Date(nowMs)))
  const [dateKey, setDateKey] = useState(todayDateKey)
  const date = useDatePick('적는 날', dateKey, setDateKey, { min: dataStartFloorDateKey(todayDateKey, props.dataStartDate), max: todayDateKey })
  /** 폼의 저장이 서버 답을 기다리는 중. 그동안 닫거나 분류를 바꾸지 않는다. 그러면 실패했을 때 친 값이 사라진다 */
  const [waiting, setWaiting] = useState(false)
  function awaited<Args extends unknown[]>(run: (...args: Args) => Promise<void>): (...args: Args) => Promise<void> {
    return async (...args) => {
      setWaiting(true)
      try {
        await run(...args)
      } finally {
        setWaiting(false)
      }
    }
  }
  const close = () => {
    if (!waiting) props.onClose()
  }
  return (
    <ModalFrame width={480} labelledBy={titleId} onClose={close} className="h-[716px] overflow-hidden rounded-[28px]">
      <DatedModalHead titleId={titleId} title="사냥 전리품 판매" date={date.select} onClose={close} />
      <HuntLootSaleForm
        category="hunt_loot_sale"
        startLootKind={findHuntLoot(props.itemKey)?.type}
        standIn={props.standIn}
        dateKey={dateKey}
        characters={props.characters}
        loadFragmentStorage={props.loadFragmentStorage}
        loadHuntCoreStorage={props.loadHuntCoreStorage}
        onSave={awaited(props.onSave)}
        onSaveMany={awaited(props.onSaveMany)}
        locked={waiting}
        onClose={props.onClose}
      />
      {date.calendar}
    </ModalFrame>
  )
}
