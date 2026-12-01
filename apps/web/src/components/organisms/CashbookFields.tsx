'use client'

import { mesoUnitOf, rememberMesoUnit } from '@maple-routine/core/features/input-card/meso-unit'
import { catalogMatches, inventoryCatalog, type CatalogItem } from '@maple-routine/core/features/inventory/catalog'
import { getAssetImage } from '@maple-routine/core/lib/assets/asset-lookup'
import { formatMesoUnits } from '@maple-routine/core/lib/drop/drop-price'
import { caretAfterDigits, digitsBefore } from '@maple-routine/core/lib/meso-input/meso-caret'
import { MAX_MESO, mesoTextOf, mesoValueOf, settleMesoText } from '@maple-routine/core/lib/meso-input/meso-pad'
import { acceptUnitText, mesoTextOfUnit, shownUnitText, unitTextOf } from '@maple-routine/core/lib/meso-input/meso-unit'
import type { MesoUnit, MesoUnitKey } from '@maple-routine/core/types/meso-unit'
import { ChevronDown, StickyNote } from 'lucide-react'
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode, type RefObject } from 'react'

import { imageSrc } from '../../lib/image-ref'
import { usePopoverAnchor } from '../../lib/use-popover-anchor'
import { Spinner } from '../atoms/Spinner'
import { WorldEmblem } from '../atoms/WorldEmblem'
import { AmountPopover, type AmountChip } from '../molecules/AmountPopover'
import { AnchoredPopover } from '../molecules/AnchoredPopover'
import { FeeRow } from '../molecules/FeeRow'
import { ItemSuggest } from '../molecules/ItemSuggest'
import { Segment } from '../molecules/Segment'

/** 칸과 그 아래에 붙는 판 사이. 꼬리가 이 사이에 든다 */
const POPOVER_GAP = 8
/** 아이템 이름 칸 아래 목록에 세우는 줄 수. 더 맞는 것은 수만 적는다 */
const SUGGEST_ROWS = 5

/** 칸 줄의 바탕 */
const ROW_CLASS = 'flex items-center gap-3 rounded-[10px] bg-field px-3'
/** 치는 칸의 줄. 초점을 든 칸은 `accent` 2px 그림자다. 테두리를 쓰지 않는 원칙이라 그림자로 그린다. 고르는 줄(세그먼트 · 목록)은 눌러도 칠하지 않는다 */
const INPUT_ROW_CLASS = `${ROW_CLASS} focus-within:shadow-[0_0_0_2px_var(--color-accent)]`
const LABEL_CLASS = 'shrink-0 text-xs whitespace-nowrap text-text-muted'
const INPUT_CLASS =
  'min-w-0 flex-1 bg-transparent text-right text-sm font-bold text-text tabular-nums outline-none placeholder:font-normal placeholder:text-text-subtle'

/**
 * 칸 줄들을 담는 판. 앱 시트의 `FieldCard` 다. 판은 창과 같은 색이라 보이지 않고 칸 사이 4 · 가장자리 6 만 낸다.
 *
 * @example <FieldCard><TextRow … /><AmountRow … /></FieldCard>
 */
export function FieldCard({ children }: { readonly children: ReactNode }) {
  return <div className="flex flex-col gap-1 rounded-[14px] bg-panel p-1.5">{children}</div>
}

/** 칸 이름. 꼭 채워야 하는 칸은 이름 뒤에 빨간 `*` 이 붙는다 */
function RowLabel({ label, required = false }: { readonly label: string; readonly required?: boolean }) {
  return (
    <span className={LABEL_CLASS}>
      {label}
      {required ? <span className="text-rise"> *</span> : null}
    </span>
  )
}

/**
 * 이름과 값 한 줄. 값은 오른쪽에 선다.
 *
 * @example <FieldRow label="종류"><Segment … /></FieldRow>
 */
export function FieldRow({ label, required, children }: { readonly label: string; readonly required?: boolean; readonly children: ReactNode }) {
  return (
    <div className={`${ROW_CLASS} min-h-9 py-2`}>
      <RowLabel label={label} required={required} />
      <span className="flex min-w-0 flex-1 items-center justify-end gap-1.5">{children}</span>
    </div>
  )
}

/**
 * 글자를 치는 줄. 웹은 입력 카드 없이 칸에서 바로 친다.
 *
 * @example <TextRow label="내용" placeholder="내용" value={form.name} onChange={form.setName} />
 */
export function TextRow({
  label,
  placeholder,
  value,
  onChange,
}: {
  readonly label: string
  readonly placeholder: string
  readonly value: string
  readonly onChange: (value: string) => void
}) {
  return (
    <label className={`${INPUT_ROW_CLASS} min-h-9 cursor-text py-2`}>
      <RowLabel label={label} />
      <input aria-label={label} placeholder={placeholder} value={value} onChange={(event) => onChange(event.target.value)} className={INPUT_CLASS} />
    </label>
  )
}

/**
 * 셋 중 하나를 고르는 줄. 통화 · 아이템 종류처럼 값의 축을 고른다.
 *
 * @example <SegmentRow label="통화" options={FREE_CURRENCY_LABELS} selected={labelOfCurrency(currency)} onSelect={pick} />
 */
export function SegmentRow<T extends string>({
  label,
  options,
  selected,
  onSelect,
}: {
  readonly label: string
  readonly options: readonly T[]
  readonly selected: T
  readonly onSelect: (option: T) => void
}) {
  return (
    <div className={`${ROW_CLASS} min-h-10 py-2`}>
      <RowLabel label={label} />
      <span className="flex min-w-0 flex-1 justify-end">
        <Segment label={label} size="xs" options={options} selected={selected} onSelect={onSelect} />
      </span>
    </div>
  )
}

/**
 * 판매 수수료 줄. `FeeRow` 를 칸 줄 바탕에 얹는다. 값은 core `useSaleFeeChoice` 의 `row` 를 그대로 받는다.
 *
 * @example <FeeFieldRow {...form.fee.row} />
 */
export function FeeFieldRow<T extends string>(props: Omit<Parameters<typeof FeeRow<T>>[0], 'label'>) {
  return (
    <div className={`${ROW_CLASS} min-h-11 py-2`}>
      <FeeRow label="수수료" {...props} />
    </div>
  )
}

/** 고르개의 보기 하나. 캐릭터는 월드 엠블럼이 이름 앞에 선다 */
export interface SelectRowOption {
  readonly value: string
  readonly label: string
  readonly worldKey?: string | null
}

/** 가계부 폼이 받는 캐릭터. 캐릭터 고르개에 이름과 월드 엠블럼이 선다 */
export interface CashbookCharacter {
  readonly ocid: string
  readonly name: string
  readonly worldKey: string | null
  readonly level?: number | null
}

/** 캐릭터 고르개의 보기. 추적 캐릭터를 모두 세운다. 앱의 `requiredCharacterOptions` 처럼 `선택 안함` 이 없다 */
export function characterSelectOptions(characters: readonly CashbookCharacter[]): SelectRowOption[] {
  return characters.map((character) => ({ value: character.ocid, label: character.name, worldKey: character.worldKey }))
}

/**
 * 목록에서 하나를 고르는 줄. 앱의 `SelectRow` 다. 누르면 줄 아래에 목록이 펴진다.
 *
 * @example <SelectRow label="캐릭터" placeholder="캐릭터 선택" options={options} selected={form.ocid} onSelect={form.setOcid} />
 */
export function SelectRow({
  label,
  placeholder,
  options,
  selected,
  onSelect,
}: {
  readonly label: string
  readonly placeholder: string
  readonly options: readonly SelectRowOption[]
  readonly selected: string | null
  readonly onSelect: (value: string) => void
}) {
  const { ref, rect, toggle, close } = usePopoverAnchor<HTMLButtonElement>()
  const current = options.find((option) => option.value === selected)
  return (
    <>
      <button
        ref={ref}
        type="button"
        aria-label={`${label} 고르기`}
        aria-haspopup="listbox"
        aria-expanded={rect !== null}
        onClick={toggle}
        className={`${ROW_CLASS} h-11 w-full hover:bg-hover`}
      >
        <RowLabel label={label} />
        <span className="flex min-w-0 flex-1 items-center justify-end gap-1.5">
          {current === undefined ? (
            <span className="text-sm text-text-subtle">{placeholder}</span>
          ) : (
            <>
              {current.worldKey === undefined ? null : <WorldEmblem worldKey={current.worldKey} height={16} />}
              <span className="truncate text-sm font-bold text-text">{current.label}</span>
            </>
          )}
        </span>
        <ChevronDown size={16} strokeWidth={2} aria-hidden="true" className={`shrink-0 text-text transition-transform ${rect !== null ? 'rotate-180' : ''}`} />
      </button>
      {rect === null ? null : (
        <AnchoredPopover anchor={ref} anchorRect={rect} align="end" label={label} onClose={close} className="rounded-[16px] p-1.5">
          <div role="listbox" aria-label={label} className="flex max-h-[300px] flex-col gap-0.5 overflow-y-auto" style={{ width: rect.width - 12 }}>
            {options.map((option) => {
              const on = option.value === selected
              return (
                <button
                  key={option.value}
                  type="button"
                  role="option"
                  aria-selected={on}
                  onClick={() => {
                    onSelect(option.value)
                    close()
                  }}
                  className={`flex h-10 shrink-0 items-center gap-2 rounded-[10px] px-2.5 text-left hover:bg-hover ${on ? 'bg-field' : ''}`}
                >
                  {option.worldKey === undefined ? null : <WorldEmblem worldKey={option.worldKey} height={16} width={16} />}
                  <span className={`truncate text-sm font-bold ${on ? 'text-accent-ink' : 'text-text'}`}>{option.label}</span>
                </button>
              )
            })}
          </div>
        </AnchoredPopover>
      )}
    </>
  )
}

/**
 * 칸이 초점을 든 동안의 칸 자리. 칸 아래에 붙는 판이 화면 기준으로 떠서 창 안을 굴리면 따라 옮긴다. 창 안 스크롤 상자가 판을 자르지 않게
 * 화면 기준으로 띄운다. 칸에 들어올 때 `follow` 로 재기 시작하고 떠날 때 `stop` 으로 그친다.
 */
function useFloatingRect(element: RefObject<HTMLElement | null>) {
  const [rect, setRect] = useState<DOMRect | null>(null)
  const following = rect !== null
  useEffect(() => {
    if (!following) return
    const measure = () => setRect(element.current?.getBoundingClientRect() ?? null)
    window.addEventListener('scroll', measure, true)
    window.addEventListener('resize', measure)
    return () => {
      window.removeEventListener('scroll', measure, true)
      window.removeEventListener('resize', measure)
    }
  }, [element, following])
  return {
    rect,
    follow: () => setRect(element.current?.getBoundingClientRect() ?? null),
    stop: () => setRect(null),
  }
}

/** 칸 아래에 붙는 판의 자리 */
function FloatBelow({ rect, children }: { readonly rect: DOMRect; readonly children: ReactNode }) {
  return (
    <div className="fixed z-[55]" style={{ left: rect.left, top: rect.bottom + POPOVER_GAP, width: rect.width }}>
      {children}
    </div>
  )
}

/**
 * 수를 치는 줄. 칸에서 바로 치고, 초점을 든 동안 칸 아래에 `AmountPopover` 가 뜬다. 치는 대로 값이 바뀌어 큰 숫자가 따라 움직인다.
 * Enter 는 넣고 칸을 떠나며, Esc 는 칸에 들어올 때의 값으로 되돌린다.
 *
 * 개수 칸을 비운 채 떠나면 들어올 때의 값으로 돌아간다. 앱의 입력 카드에서 빈 채로 확인한 것과 같다. 수량 1 이 사라지면 합계가 0 이 된다.
 * 아직 안 건드린 기본값(`pristine`)은 칸에 들어올 때 모두 골라 둔다. 앱의 입력 카드가 그 값을 빈 칸으로 여는 자리다.
 *
 * @example <AmountRow label="판매 대금" value={form.typedText} onChange={form.setTypedText} unitWord="메소" reading unitKey="itemSale" chips={MESO_QUICK_ADDS} />
 */
export function AmountRow({
  label,
  value,
  onChange,
  unitWord,
  reading = false,
  unitKey,
  chips,
  placeholder = '0',
  required = false,
  pristine = false,
  count = false,
}: {
  readonly label: string
  /** 메소 글자(숫자만, 빈 칸은 `''`) */
  readonly value: string
  readonly onChange: (value: string) => void
  /** 값 오른쪽의 단위(`메소` · `메포` · `원` · `개`). 없으면 안 선다 */
  readonly unitWord?: string
  /** 판에 한국어 단위 읽기(`34억 7400만`)를 세운다. 메소 금액에만 뜻이 있다 */
  readonly reading?: boolean
  /** 판에 금액 단위(기본 · 만 · 억)를 세우고 고른 단위를 이 이름으로 기억한다 */
  readonly unitKey?: MesoUnitKey
  readonly chips: readonly AmountChip[]
  readonly placeholder?: string
  readonly required?: boolean
  readonly pristine?: boolean
  /** 개수 칸. 비운 채 떠나면 들어올 때의 값으로 돌아간다 */
  readonly count?: boolean
}) {
  const row = useRef<HTMLLabelElement>(null)
  const field = useRef<HTMLInputElement>(null)
  const floating = useFloatingRect(row)
  const focused = floating.rect !== null
  const [unit, setUnit] = useState<MesoUnit>(() => (unitKey === undefined ? 'base' : mesoUnitOf(unitKey)))
  /** 초점을 든 동안의 글자. 고른 단위의 글자다(`34.74`) */
  const [draft, setDraft] = useState('')
  /** 칸에 들어올 때의 값. Esc 가 이 값으로 되돌린다 */
  const entered = useRef(value)
  /** 다시 그린 뒤 커서를 둘 자리. 콤마가 끼면 브라우저가 커서를 끝으로 보내서 숫자 개수로 되짚는다 */
  const caretDigits = useRef<number | null>(null)
  const { rect } = floating

  const shown = focused ? shownUnitText(draft) : value === '' ? '' : mesoValueOf(value).toLocaleString()
  useLayoutEffect(() => {
    if (caretDigits.current === null || field.current === null) return
    const at = caretAfterDigits(shown, caretDigits.current)
    field.current.setSelectionRange(at, at)
    caretDigits.current = null
  }, [shown])

  function give(unitText: string, nextUnit: MesoUnit): void {
    setDraft(unitText)
    onChange(settleMesoText(mesoTextOfUnit(unitText, nextUnit)))
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>): void {
    if (event.key === 'Enter') {
      event.preventDefault()
      field.current?.blur()
    } else if (event.key === 'Escape') {
      // 창의 Esc 보다 먼저 받는다. 되돌리기만 하고 창은 닫지 않는다.
      event.stopPropagation()
      onChange(entered.current)
      setDraft(unitTextOf(entered.current, unit))
      field.current?.blur()
    }
  }

  return (
    <label ref={row} className={`${INPUT_ROW_CLASS} min-h-9 cursor-text py-2`}>
      <RowLabel label={label} required={required} />
      <input
        ref={field}
        aria-label={label}
        inputMode={unit === 'base' ? 'numeric' : 'decimal'}
        placeholder={placeholder}
        value={shown}
        onFocus={(event) => {
          entered.current = value
          setDraft(unitTextOf(value, unit))
          floating.follow()
          if (pristine) event.target.select()
        }}
        onBlur={() => {
          floating.stop()
          if (count && value === '') onChange(entered.current)
        }}
        onChange={(event) => {
          caretDigits.current = digitsBefore(event.target.value, event.target.selectionStart ?? event.target.value.length)
          give(acceptUnitText(draft, event.target.value, unit), unit)
        }}
        onKeyDown={onKeyDown}
        className={INPUT_CLASS}
      />
      {unitWord === undefined ? null : <span className="-ml-1.5 shrink-0 text-xs text-text-muted">{unitWord}</span>}
      {rect === null || (chips.length === 0 && !reading && unitKey === undefined) ? null : (
        <FloatBelow rect={rect}>
          <AmountPopover
            reading={reading ? formatMesoUnits(mesoValueOf(value)) : null}
            unitWord={reading ? unitWord : undefined}
            unit={
              unitKey === undefined
                ? undefined
                : {
                    selected: unit,
                    onSelect: (next) => {
                      setUnit(next)
                      setDraft(unitTextOf(value, next))
                      rememberMesoUnit(unitKey, next)
                    },
                  }
            }
            chips={chips}
            onChip={(step) => give(unitTextOf(mesoTextOf(Math.min(MAX_MESO, mesoValueOf(value) + step)), unit), unit)}
          />
        </FloatBelow>
      )}
    </label>
  )
}

/**
 * 아이템 이름 줄. 칸에서 바로 치고, 친 글자에 맞는 아이템이 칸 아래 `ItemSuggest` 에 선다. 목록의 줄을 고르면 고른 아이템이 되고, 맞는
 * 것이 없으면 친 이름을 그대로 쓴다. 고른 아이템은 칸 밖에서 그림과 함께 선다.
 *
 * 위아래 키로 줄을 옮기고 Enter 로 고른다. Esc 는 들어올 때의 이름으로 되돌린다. 칸을 떠나면 친 이름을 넣는다. 고른 이름과 같으면 고른
 * 것이 그대로다(core `useItemPick`).
 *
 * @example <ItemNameRow label="판매 아이템" placeholder="아이템 명" picked={item.picked} name={item.name} onPick={item.pick} onType={item.type} />
 */
export function ItemNameRow({
  label,
  placeholder,
  picked,
  name,
  onPick,
  onType,
}: {
  readonly label: string
  readonly placeholder: string
  readonly picked: CatalogItem | null
  readonly name: string
  readonly onPick: (entry: CatalogItem) => void
  readonly onType: (text: string) => void
}) {
  const row = useRef<HTMLLabelElement>(null)
  const field = useRef<HTMLInputElement>(null)
  const floating = useFloatingRect(row)
  const { rect } = floating
  const focused = rect !== null
  /** 초점을 든 동안의 글자. 떠나 있으면 칸은 `name` 을 보인다 */
  const [draft, setDraft] = useState(name)
  const [active, setActive] = useState(0)
  /** Esc 로 떠날 때 친 이름을 넣지 않는다 */
  const reverting = useRef(false)
  const catalog = useMemo(() => (focused ? inventoryCatalog() : []), [focused])
  const matches = useMemo(() => catalogMatches(catalog, draft), [catalog, draft])
  const rows = matches.slice(0, SUGGEST_ROWS)
  const icon = picked === null || focused ? null : getAssetImage(picked.iconAssetId)

  function pick(key: string): void {
    const entry = catalog.find((each) => each.key === key)
    if (entry === undefined) return
    onPick(entry)
    // 떠날 때 넣는 이름이 고른 이름이라야 고른 것이 풀리지 않는다.
    setDraft(entry.name)
    reverting.current = true
    onType(entry.name)
    field.current?.blur()
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>): void {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const step = event.key === 'ArrowDown' ? 1 : -1
      setActive((current) => Math.min(Math.max(0, current + step), Math.max(0, rows.length - 1)))
    } else if (event.key === 'Enter') {
      event.preventDefault()
      const row = rows[active]
      if (row !== undefined && draft.trim() !== '') pick(row.key)
      else field.current?.blur()
    } else if (event.key === 'Escape') {
      event.stopPropagation()
      reverting.current = true
      setDraft(name)
      field.current?.blur()
    }
  }

  return (
    <label ref={row} className={`${INPUT_ROW_CLASS} min-h-9 cursor-text py-2`}>
      <RowLabel label={label} />
      {/* 고른 아이템은 칸 밖에서 그림과 이름으로 선다. 칸은 보이지 않게 두고 줄을 누르면 초점을 받아 친 글자로 바뀐다 */}
      {icon === null ? null : (
        <span className="flex min-w-0 flex-1 items-center justify-end gap-1.5">
          <img src={imageSrc(icon)} alt="" className="size-5 shrink-0 object-contain" />
          <span className="truncate text-sm font-bold text-text">{name}</span>
        </span>
      )}
      <input
        ref={field}
        aria-label={label}
        aria-autocomplete="list"
        aria-expanded={focused && draft.trim() !== ''}
        placeholder={placeholder}
        value={focused ? draft : name}
        onFocus={() => {
          reverting.current = false
          setDraft(name)
          setActive(0)
          floating.follow()
        }}
        onBlur={() => {
          floating.stop()
          if (!reverting.current) onType(draft)
        }}
        onChange={(event) => {
          setDraft(event.target.value)
          setActive(0)
        }}
        onKeyDown={onKeyDown}
        className={icon === null ? INPUT_CLASS : 'sr-only'}
      />
      {rect === null || draft.trim() === '' ? null : (
        <FloatBelow rect={rect}>
          <ItemSuggest
            typed={draft.trim()}
            rows={rows.map((match) => ({ key: match.key, name: match.name, icon: match.icon }))}
            more={matches.length - rows.length}
            active={active}
            onPick={pick}
            onTypeOwn={() => field.current?.blur()}
          />
        </FloatBelow>
      )}
    </label>
  )
}

/**
 * 가계부 폼의 메모 칸. 앱 시트의 `MemoInput` 과 같은 모양이다. 칸 판 밖에 서고, 왼쪽 그림 아래로 여러 줄을 바로 쓴다. 약속 창의
 * 메모 칸(`MemoInput`)은 `메모` 머리가 위에 서는 다른 모양이라 따로 둔다.
 *
 * @example <MemoField value={form.memo} onChange={form.setMemo} />
 */
export function MemoField({ value, onChange }: { readonly value: string; readonly onChange: (value: string) => void }) {
  return (
    <label className="flex h-[76px] cursor-text items-start gap-1 rounded-[12px] bg-control-track px-3 py-2.5 focus-within:shadow-[0_0_0_2px_var(--color-accent)]">
      <span aria-hidden="true" className="flex size-[30px] shrink-0 items-center justify-center text-text-muted">
        <StickyNote size={15} strokeWidth={2} />
      </span>
      <textarea
        aria-label="메모"
        placeholder="메모"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-full min-w-0 flex-1 resize-none bg-transparent py-[5px] text-sm text-text outline-none placeholder:text-text-subtle"
      />
    </label>
  )
}

/**
 * 창 바닥의 저장 줄. 앱의 `SaveRow` 다. 주 버튼 하나가 새 기록이면 `저장`, 고치기면 `수정` 이고, 고치기에만 그 아래 빨간 `삭제` 가 선다.
 * 다 채우기 전에는 주 버튼이 회색으로 잠긴다. 버튼 위에는 큰 숫자(`children`)가 선다. 칸을 굴려도 합계가 저장 바로 위에 남는다.
 *
 * @example <SaveFooter editing={editing} canSave={form.canSave} saving={saving} onSave={save} onDelete={remove}><AmountFigure … /></SaveFooter>
 */
export function SaveFooter({
  editing,
  canSave,
  saving,
  onSave,
  onDelete,
  children,
}: {
  readonly editing: boolean
  readonly canSave: boolean
  readonly saving: boolean
  readonly onSave: () => void
  readonly onDelete?: () => void
  readonly children?: ReactNode
}) {
  const enabled = canSave && !saving
  return (
    <div className="flex shrink-0 flex-col px-[22px] pt-3 pb-[22px]">
      {children === undefined ? null : <div className="pb-[19px]">{children}</div>}
      <button
        type="button"
        disabled={!enabled}
        aria-busy={saving}
        onClick={onSave}
        className={`flex h-[52px] w-full items-center justify-center rounded-[26px] text-base font-bold ${
          canSave ? 'bg-accent text-on-accent hover:brightness-105' : 'bg-field text-text-subtle'
        }`}
      >
        {saving ? <Spinner size={16} inButton /> : editing ? '수정' : '저장'}
      </button>
      {onDelete === undefined ? null : (
        <button type="button" disabled={saving} onClick={onDelete} className="py-2 text-xs font-bold text-rise">
          삭제
        </button>
      )}
    </div>
  )
}
