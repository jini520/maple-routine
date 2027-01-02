'use client'

import { POINT_QUICK_ADDS } from '@maple-routine/core/constants/domain/quick-adds'
import type { SheetAccount } from '@maple-routine/core/features/cashbook/account-names'
import type { HeldNote } from '@maple-routine/core/features/cashbook/hunt-loot-sale-form'
import { accountOwnerValue } from '@maple-routine/core/features/cashbook/owner-value'
import { useCharacterPlaceholder } from '@maple-routine/core/features/cashbook/use-character-placeholder'
import { mesoUnitOf, rememberMesoUnit } from '@maple-routine/core/features/input-card/meso-unit'
import { catalogMatches, inventoryCatalog, type CatalogItem } from '@maple-routine/core/features/inventory/catalog'
import { MAINTENANCE_PICK_TEXT } from '@maple-routine/core/features/nexon-maintenance/copy'
import { getAssetImage } from '@maple-routine/core/lib/assets/asset-lookup'
import { formatMesoUnits } from '@maple-routine/core/lib/drop/drop-price'
import { caretAfterDigits, digitsBefore } from '@maple-routine/core/lib/meso-input/meso-caret'
import { MAX_MESO, mesoTextOf, mesoValueOf, optionalMesoTextOf, optionalMesoValueOf, settleMesoText } from '@maple-routine/core/lib/meso-input/meso-pad'
import { MESO_UNIT_LABELS, acceptUnitText, mesoTextOfUnit, shownUnitText, unitTextOf } from '@maple-routine/core/lib/meso-input/meso-unit'
import type { ImageAssetRef } from '@maple-routine/core/types/image-asset'
import type { MesoUnit, MesoUnitKey } from '@maple-routine/core/types/meso-unit'
import { ChevronDown, Minus, Plus, StickyNote } from 'lucide-react'
import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode, type RefObject } from 'react'

import { placeFieldPanel, type FieldPanelPlace } from '../../lib/field-panel'
import { fixedFrameOf, visibleRangeOf } from '../../lib/fixed-frame'
import { imageSrc } from '../../lib/image-ref'
import { usePopoverAnchor } from '../../lib/use-popover-anchor'
import { CheckBox } from '../atoms/CheckBox'
import { Spinner } from '../atoms/Spinner'
import { WorldEmblem } from '../atoms/WorldEmblem'
import { AmountPopover, type AmountAction, type AmountChip } from '../molecules/AmountPopover'
import { AnchoredPopover } from '../molecules/AnchoredPopover'
import { FeeRow } from '../molecules/FeeRow'
import { ItemSuggest } from '../molecules/ItemSuggest'
import { Segment } from '../molecules/Segment'

/** 아이템 이름 칸 아래 목록에 세우는 줄 수. 더 맞는 것은 수만 적는다 */
const SUGGEST_ROWS = 5

/** 칸 줄의 바탕. 사냥 폼의 줄(`HuntFields`)도 같은 바탕이다 */
export const ROW_CLASS = 'flex items-center gap-3 rounded-[10px] bg-field px-3'
/** 치는 칸의 줄. 초점을 든 칸은 `accent` 2px 그림자다. 테두리를 쓰지 않는 원칙이라 그림자로 그린다. 고르는 줄(세그먼트 · 목록)은 눌러도 칠하지 않는다 */
export const INPUT_ROW_CLASS = `${ROW_CLASS} focus-within:shadow-[0_0_0_2px_var(--color-accent)]`
const LABEL_CLASS = 'shrink-0 text-xs whitespace-nowrap text-text-muted'

/** 줄 안에서 제 누름을 받는 것. 단추와 스테퍼(`role="group"`)는 줄의 누름을 따르지 않는다 */
const OWN_PRESS = 'button, input, [role="group"]'

/**
 * 단추나 스테퍼가 든 줄의 누름. 그 밖의 자리를 누르면 스테퍼 밖의 입력 칸이 초점을 받고, 칸이 없으면 아무 일도 없다. 그런 줄을 `label` 로
 * 감싸면 누름이 줄의 첫 단추로 간다. 단추가 없는 줄은 `label` 로 감싼다.
 *
 * @example <div ref={row} onClick={focusRowInput} className={`${INPUT_ROW_CLASS} cursor-maple-text`}>
 */
export function focusRowInput(event: MouseEvent<HTMLElement>): void {
  const row = event.currentTarget
  const inRow = (element: Element | null) => element !== null && row.contains(element)
  if (event.target instanceof Element && inRow(event.target.closest(OWN_PRESS))) return
  const input = [...row.querySelectorAll('input')].find((each) => !inRow(each.closest('[role="group"]')))
  input?.focus()
}

/** 치는 칸의 글자. 줄 오른쪽 끝까지 차고 숫자는 오른쪽에 붙는다 */
export const INPUT_CLASS =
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
export function RowLabel({ label, required = false }: { readonly label: string; readonly required?: boolean }) {
  return (
    <span className={LABEL_CLASS}>
      {label}
      {required ? <span className="text-rise"> *</span> : null}
    </span>
  )
}

/** 이름과 값 한 줄에서 좁은 폭의 창에 둘이 함께 들지 않으면 값이 이름 아랫줄 오른쪽으로 내려가는 배치. 줄에 `WRAP_ROW_CLASS`, 값에 `WRAP_VALUE_CLASS` 다 */
const WRAP_ROW_CLASS = 'phone:flex-wrap phone:gap-1.5'
const WRAP_VALUE_CLASS = 'phone:flex-auto'

/**
 * 이름과 값 한 줄. 값은 오른쪽에 서고, 좁은 폭의 창에서 함께 들지 않으면 아랫줄로 내려간다.
 *
 * @example <FieldRow label="종류"><Segment … /></FieldRow>
 */
export function FieldRow({ label, required, children }: { readonly label: string; readonly required?: boolean; readonly children: ReactNode }) {
  return (
    <div className={`${ROW_CLASS} ${WRAP_ROW_CLASS} min-h-9 py-2`}>
      <RowLabel label={label} required={required} />
      <span className={`flex min-w-0 flex-1 items-center justify-end gap-1.5 ${WRAP_VALUE_CLASS}`}>{children}</span>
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
    <label className={`${INPUT_ROW_CLASS} min-h-9 cursor-maple-text py-2`}>
      <RowLabel label={label} />
      <input aria-label={label} placeholder={placeholder} value={value} onChange={(event) => onChange(event.target.value)} className={INPUT_CLASS} />
    </label>
  )
}

/**
 * 셋 중 하나를 고르는 줄. 통화 · 아이템 종류 · 에픽던전 단계처럼 값의 축을 고른다.
 *
 * @example <SegmentRow label="통화" options={FREE_CURRENCY_LABELS} selected={labelOfCurrency(currency)} onSelect={pick} />
 */
export function SegmentRow<T extends string>({
  label,
  options,
  selected,
  disabled = false,
  onSelect,
}: {
  readonly label: string
  readonly options: readonly T[]
  /** 아직 안 골랐으면 `null` 이다 */
  readonly selected: T | null
  /** 지금은 고를 수 없는 줄. 매지컬 주문서에서 남은 항목이 그 축을 안 가지면 잠긴다 */
  readonly disabled?: boolean
  readonly onSelect: (option: T) => void
}) {
  return (
    <div className={`${ROW_CLASS} ${WRAP_ROW_CLASS} min-h-10 py-2`}>
      <RowLabel label={label} />
      <span className={`flex min-w-0 flex-1 justify-end ${WRAP_VALUE_CLASS}`}>
        <Segment label={label} size="xs" options={options} selected={selected} disabled={disabled} onSelect={onSelect} />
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
export interface SelectRowOption<V extends string | null = string> {
  readonly value: V
  readonly label: string
  readonly worldKey?: string | null
  /** 이름 앞의 `Lv.n`. 사냥 폼의 캐릭터 고르개다 */
  readonly level?: number | null
  /** 이름 앞의 그림. 사냥 폼의 지역 아이콘이다 */
  readonly icon?: ImageAssetRef | null
  /** 목록 줄 오른쪽 끝의 보유 개수. 조각 · 코어 칸의 캐릭터다. 닫힌 줄에는 적지 않는다 */
  readonly notes?: readonly HeldNote[] | null
  /** 목록의 묶음 이름. 앞 보기와 다르면 그 앞에 묶음 머리가 선다. 심볼(아케인 · 어센틱 · 만렙)과 헥사 코어 종류다 */
  readonly group?: string
}

/** 가계부 폼이 받는 캐릭터. 캐릭터 고르개에 이름과 월드 엠블럼이 선다 */
export interface CashbookCharacter {
  readonly ocid: string
  readonly name: string
  readonly worldKey: string | null
  readonly level?: number | null
  /** 직업. 헥사 매트릭스 폼이 직업의 코어 목록을 고른다. 모르면 코어를 못 고른다 */
  readonly jobClass?: string | null
}

/**
 * 캐릭터 고르개의 보기. 추적 캐릭터를 모두 세운다. 앱의 `requiredCharacterOptions` 처럼 `선택 안함` 이 없다.
 *
 * @param extra `level` 은 사냥 폼의 `Lv.n`, `notesOf` 는 조각 · 코어 칸의 보유(ocid 를 받는다)
 */
export function characterSelectOptions(
  characters: readonly CashbookCharacter[],
  extra: { readonly level?: boolean; readonly notesOf?: (ocid: string) => readonly HeldNote[] | null } = {},
): SelectRowOption[] {
  return characters.map((character) => ({
    value: character.ocid,
    label: character.name,
    worldKey: character.worldKey,
    level: extra.level === true ? (character.level ?? null) : null,
    notes: extra.notesOf?.(character.ocid) ?? null,
  }))
}

/**
 * 주인 고르개의 보기. 캐릭터 뒤에 메이플 ID 가 선다. 메이플 ID 에 붙일 수 없는 분류는 `accounts` 가 빈 목록이다.
 *
 * @example <CharacterSelectRow optionCount={characters.length + accounts.length} options={ownerSelectOptions(characters, accounts)} selected={form.owner} onSelect={form.setOwner} />
 */
export function ownerSelectOptions(characters: readonly CashbookCharacter[], accounts: readonly SheetAccount[]): SelectRowOption[] {
  return [...characterSelectOptions(characters), ...accounts.map((account) => ({ value: accountOwnerValue(account.accountId), label: account.label }))]
}

/**
 * 캐릭터(와 메이플 ID)를 고르는 줄. 넥슨이 점검 중이라 고를 것이 하나도 없으면 잠그고, 언제 고를 수 있는지를 자리표시자로 적는다.
 *
 * @example <CharacterSelectRow optionCount={characters.length} options={characterSelectOptions(characters)} selected={form.ocid} onSelect={form.setOcid} />
 */
export function CharacterSelectRow({
  label = '캐릭터',
  optionCount,
  ...row
}: {
  readonly label?: string
  /** 고를 수 있는 캐릭터와 메이플 ID 의 수. 받는 캐릭터 칸은 보내는 캐릭터를 뺀 수가 아니라 창이 받은 캐릭터 수를 넘긴다 */
  readonly optionCount: number
  readonly options: readonly SelectRowOption[]
  readonly selected: string | null
  readonly onSelect: (value: string) => void
}) {
  const placeholder = useCharacterPlaceholder(optionCount)
  return <SelectRow label={label} placeholder={placeholder} disabled={placeholder === MAINTENANCE_PICK_TEXT} {...row} />
}

/** 보기의 그림 · 레벨 · 이름. 닫힌 줄과 목록 줄이 같은 모양이다. 둘이 갈리면 지금 고른 것과 고를 수 있는 것이 다른 종류로 보인다 */
function OptionValue({ option, ink, sub }: { readonly option: SelectRowOption<string | null>; readonly ink: string; readonly sub: string }) {
  return (
    <>
      {option.worldKey === undefined ? null : <WorldEmblem worldKey={option.worldKey} height={16} width={16} />}
      {option.icon == null ? null : <img src={imageSrc(option.icon)} alt="" className="size-5 shrink-0 object-contain" />}
      {option.level == null ? null : <span className={`shrink-0 text-11 tabular-nums ${sub}`}>{`Lv.${option.level}`}</span>}
      <span className={`truncate text-sm ${ink}`}>{option.label}</span>
    </>
  )
}

/**
 * 목록 줄 오른쪽 끝의 `[아이템 그림] n개`. 아이템마다 하나씩 옆으로 선다. 개수 칸은 그 아이템의 가장 긴 개수가 폭을 정한다. 줄마다 그림이 세로로
 * 한 줄에 서게 하려는 것이다.
 */
function HeldNotes({ notes, ink }: { readonly notes: readonly HeldNote[]; readonly ink: string }) {
  return (
    <span className={`ml-auto flex shrink-0 items-center gap-2.5 text-11 tabular-nums ${ink}`}>
      {notes.map((note) => {
        const icon = getAssetImage(note.iconAssetId)
        return (
          <span key={note.id} role="img" aria-label={`${note.name} ${note.text}`} className="flex items-center gap-1">
            {icon === null ? <span className="size-4" /> : <img src={imageSrc(icon)} alt="" className="size-4 object-contain" />}
            <span className="grid text-right">
              <span className="invisible col-start-1 row-start-1">{note.widest}</span>
              <span className="col-start-1 row-start-1">{note.text}</span>
            </span>
          </span>
        )
      })}
    </span>
  )
}

/**
 * 목록에서 하나를 고르는 줄. 앱의 `SelectRow` 다. 누르면 줄 아래에 목록이 펴진다.
 *
 * 값이 `null` 인 보기(`선택 안함`)를 고르면 닫힌 줄에 자리표시자가 선다. 사냥터 칸은 줄 안 둘째 줄(`below`)에 포스 · 레벨 · 마릿수 캡슐을
 * 두고, 목록 줄을 따로 그린다(`renderOption`). 보기가 묶음(`group`)을 들면 묶음마다 머리가 선다. 앱 `SelectField` 의 묶음 머리와 같다.
 *
 * @example <SelectRow label="심볼" placeholder="심볼 선택" options={options} selected={form.symbolKey} onSelect={form.selectSymbol} />
 */
export function SelectRow<V extends string | null = string>({
  label,
  placeholder,
  options,
  selected,
  onSelect,
  renderOption,
  value,
  below,
  disabled = false,
}: {
  readonly label: string
  readonly placeholder: string
  readonly options: readonly SelectRowOption<V>[]
  readonly selected: string | null
  readonly onSelect: (value: V) => void
  /** 목록 줄의 내용. 없으면 그림 · 레벨 · 이름 · 오른쪽 보유 개수다 */
  readonly renderOption?: (option: SelectRowOption<V>, selected: boolean) => ReactNode
  /** 닫힌 줄의 값. 없으면 고른 보기의 그림 · 이름이다. 헥사 코어는 종류와 이름을 한 줄에 둔다 */
  readonly value?: ReactNode
  /** 줄 안 둘째 줄 */
  readonly below?: ReactNode
  /** 고를 보기가 아직 없다. 헥사 코어는 캐릭터를 고르기 전이다. 자리표시자가 그 까닭을 말한다 */
  readonly disabled?: boolean
}) {
  const { ref, rect, toggle, close } = usePopoverAnchor<HTMLDivElement>()
  const current = selected === null ? undefined : options.find((option) => option.value === selected)
  const list = useRef<HTMLDivElement>(null)
  const open = rect !== null
  // 열 때 고른 줄을 보인다. 사냥터 목록은 레벨이 가까운 차례라 고른 맵이 첫 화면 밖에 있곤 하다.
  useEffect(() => {
    if (open) list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [open])
  return (
    <>
      {/* 상자 전체가 누르는 자리다. 안쪽 단추는 28 높이라 위아래 여백을 눌러도 목록이 열려야 한다. 둘째 줄의 단추는 제 일만 한다 */}
      <div
        ref={ref}
        onClick={(event) => {
          if (disabled || (event.target instanceof Element && event.target.closest('button') !== null)) return
          toggle()
        }}
        className={`flex flex-col gap-2 rounded-[10px] bg-field px-3 py-2 ${disabled ? '' : 'cursor-maple-link hover:bg-hover'}`}
      >
        <button
          type="button"
          aria-label={`${label} 고르기`}
          aria-haspopup="listbox"
          aria-expanded={rect !== null}
          disabled={disabled}
          onClick={toggle}
          className="flex h-7 w-full items-center gap-3"
        >
          <RowLabel label={label} />
          <span className="flex min-w-0 flex-1 items-center justify-end gap-1.5">
            {value !== undefined ? (
              value
            ) : current === undefined ? (
              <span className="text-sm text-text-subtle">{placeholder}</span>
            ) : (
              <OptionValue option={current} ink="font-bold text-text" sub="text-text-muted" />
            )}
          </span>
          <ChevronDown size={16} strokeWidth={2} aria-hidden="true" className={`shrink-0 text-text transition-transform ${rect !== null ? 'rotate-180' : ''}`} />
        </button>
        {below}
      </div>
      {rect === null ? null : (
        <AnchoredPopover anchor={ref} anchorRect={rect} align="end" caret={false} label={label} onClose={close} className="rounded-[16px] p-1.5">
          <div ref={list} role="listbox" aria-label={label} className="flex max-h-[300px] flex-col gap-0.5 overflow-y-auto" style={{ width: rect.width - 12 }}>
            {options.map((option, index) => {
              const on = option.value === selected
              // 묶음 머리는 첫 묶음 말고는 위를 더 띄운다. 머리만 붙어 있으면 앞 묶음의 끝이 안 보인다. 선은 긋지 않는다.
              const opensGroup = option.group !== undefined && option.group !== options[index - 1]?.group
              return (
                <Fragment key={option.value ?? ''}>
                  {opensGroup ? (
                    <p aria-hidden="true" className={`px-2.5 pb-1 text-11 font-bold text-text-subtle ${index === 0 ? 'pt-1' : 'pt-3'}`}>
                      {option.group}
                    </p>
                  ) : null}
                  <button
                    type="button"
                    role="option"
                    aria-selected={on}
                    onClick={() => {
                      onSelect(option.value)
                      close()
                    }}
                    className={`flex min-h-10 shrink-0 items-center gap-2 rounded-[10px] px-2.5 py-2 text-left hover:bg-hover ${on ? 'bg-field' : ''}`}
                  >
                    {renderOption === undefined ? (
                      <>
                        <OptionValue
                          option={option}
                          ink={on ? 'font-bold text-accent-ink' : option.value === null ? 'text-text-subtle' : 'font-bold text-text'}
                          sub={on ? 'text-accent-ink' : 'text-text-muted'}
                        />
                        {option.notes == null ? null : <HeldNotes notes={option.notes} ink={on ? 'text-accent-ink' : 'text-text-muted'} />}
                      </>
                    ) : (
                      renderOption(option, on)
                    )}
                  </button>
                </Fragment>
              )
            })}
          </div>
        </AnchoredPopover>
      )}
    </>
  )
}

/**
 * 칸이 초점을 든 동안의 칸 자리. 칸에 붙는 판이 화면 기준으로 떠서 창 안을 굴리면 따라 옮긴다. 창 안 스크롤 상자가 판을 자르지 않게
 * 화면 기준으로 띄운다. 칸에 들어올 때 `follow` 로 재기 시작하고 떠날 때 `stop` 으로 그친다. 화면 키보드가 뜨고 지는 것은 창의 `resize` 가
 * 아니라 `visualViewport` 가 알린다.
 */
function useFloatingRect(element: RefObject<HTMLElement | null>) {
  const [rect, setRect] = useState<DOMRect | null>(null)
  const following = rect !== null
  useEffect(() => {
    if (!following) return
    const measure = () => setRect(element.current?.getBoundingClientRect() ?? null)
    const viewport = window.visualViewport
    window.addEventListener('scroll', measure, true)
    window.addEventListener('resize', measure)
    viewport?.addEventListener('scroll', measure)
    viewport?.addEventListener('resize', measure)
    return () => {
      window.removeEventListener('scroll', measure, true)
      window.removeEventListener('resize', measure)
      viewport?.removeEventListener('scroll', measure)
      viewport?.removeEventListener('resize', measure)
    }
  }, [element, following])
  return {
    rect,
    follow: () => setRect(element.current?.getBoundingClientRect() ?? null),
    stop: () => setRect(null),
  }
}

/** 줄이지 않은 판의 높이. 안에서 구르는 목록은 접힌 높이까지 더한다 */
function fullHeightOf(panel: HTMLElement): number {
  const list = panel.querySelector('[data-panel-scroll]')
  return panel.offsetHeight + (list === null ? 0 : list.scrollHeight - list.clientHeight)
}

/**
 * 칸에 붙는 판. 칸 아래에 서고, 화면 키보드가 아래를 덮는 것처럼 자리가 모자라면 칸 위에 선다. 판의 내용은 선 쪽(`above`)과 쓸 수 있는
 * 높이(`room`)를 받아 그린다. 높이는 처음 재기 전에는 없다.
 */
function FieldPanel({ rect, children }: { readonly rect: DOMRect; readonly children: (above: boolean, room: number | undefined) => ReactNode }) {
  const box = useRef<HTMLDivElement>(null)
  const [place, setPlace] = useState<FieldPanelPlace>()
  // 칸 자리만이 아니라 판의 내용(목록의 줄 수)이 바뀌어도 다시 잰다.
  useLayoutEffect(() => {
    if (box.current === null) return
    const frame = fixedFrameOf(box.current)
    const next = placeFieldPanel(rect, fullHeightOf(box.current), frame, visibleRangeOf(frame), place?.above ?? false)
    if (place === undefined || next.left !== place.left || next.above !== place.above || next.offset !== place.offset || next.room !== place.room) setPlace(next)
  }, [rect, children, place])
  const above = place?.above ?? false
  return (
    <div ref={box} className="fixed z-[55]" style={{ left: place?.left, [above ? 'bottom' : 'top']: place?.offset, width: rect.width }}>
      {children(above, place?.room)}
    </div>
  )
}

/** 숫자 칸 하나의 설정. 줄(`AmountRow`)과 사냥 폼의 칸이 같이 쓴다 */
export interface AmountInputProps {
  /** 판을 붙일 상자. 판이 이 상자 아래(모자라면 위)에 같은 폭으로 뜬다. 칸이 아니라 줄이라 판이 줄 폭을 갖는다 */
  readonly anchor: RefObject<HTMLElement | null>
  readonly label: string
  /** 메소 글자(숫자만, 빈 칸은 `''`) */
  readonly value: string
  readonly onChange: (value: string) => void
  /** 판에 한국어 단위 읽기(`34억 7400만`)를 세운다. 메소 금액에만 뜻이 있다 */
  readonly reading?: boolean
  /** 읽기 옆의 통화(`메소`) */
  readonly unitWord?: string
  /** 판에 금액 단위(기본 · 만 · 억)를 세우고 고른 단위를 이 이름으로 기억한다 */
  readonly unitKey?: MesoUnitKey
  readonly chips: readonly AmountChip[]
  readonly placeholder?: string
  /** 아직 안 건드린 기본값. 칸에 들어올 때 모두 골라 두고, 칩도 0 에서 더한다. 앱의 입력 카드가 그 값을 빈 칸으로 여는 자리다 */
  readonly pristine?: boolean
  /** 개수 칸. 비운 채 떠나면 들어올 때의 값으로 돌아간다. 앱의 입력 카드에서 빈 채로 확인한 것과 같다 */
  readonly count?: boolean
  /** 빈 칸과 0 을 가르는 칸. 조각 가격의 빈 칸은 안 판 조각이고 0 은 0 메소에 판 것이라 0 을 빈 칸으로 접지 않는다 */
  readonly optional?: boolean
  /** 이보다 적은 값으로 떠나면 들어올 때의 값으로 돌아간다. 앱의 입력 카드가 확인을 막는 자리다 */
  readonly min?: number
  /** 판 머리의 설명 줄. 앱 입력 카드의 머리 아래 줄이다 */
  readonly note?: string
  /** 떠나 있는 동안 칸에 보이는 글자. 메소 획득량은 친 값이 아니라 아이템까지 더한 결과를 보인다 */
  readonly idleText?: string
  /** 칸의 글자 모양. 없으면 줄 오른쪽 끝까지 차는 칸이다 */
  readonly className?: string
  /** 지금은 칠 수 없는 칸. 헥사의 개당 가격은 곱할 개수가 없으면 잠긴다. 흐리게 하는 것은 줄의 몫이다 */
  readonly disabled?: boolean
  /** 판 머리 오른쪽의 곁들이 버튼. 누르면 칸을 떠나 판을 닫은 뒤 부른다. 친 값을 쓰지 않고 다른 값으로 칸을 채우는 길이다 */
  readonly action?: AmountAction
}

/**
 * 수를 치는 칸. 칸에서 바로 치고, 초점을 든 동안 `anchor` 아래에 `AmountPopover` 가 뜬다. 치는 대로 값이 바뀌어 큰 숫자가 따라 움직인다.
 * Enter 는 넣고 칸을 떠나며, Esc 는 칸에 들어올 때의 값으로 되돌린다.
 *
 * @example <AmountInput anchor={row} label="조각 가격" value={fragment.fragmentPriceText} onChange={fragment.setFragmentPrice} chips={FRAGMENT_PRICE_QUICK_ADDS} optional />
 */
export function AmountInput({
  anchor,
  label,
  value,
  onChange,
  reading = false,
  unitWord,
  unitKey,
  chips,
  placeholder = '0',
  pristine = false,
  count = false,
  optional = false,
  min,
  note,
  idleText,
  className = INPUT_CLASS,
  disabled = false,
  action,
}: AmountInputProps) {
  const field = useRef<HTMLInputElement>(null)
  const floating = useFloatingRect(anchor)
  const focused = floating.rect !== null
  const [unit, setUnit] = useState<MesoUnit>(() => (unitKey === undefined ? 'base' : mesoUnitOf(unitKey)))
  /** 초점을 든 동안의 글자. 고른 단위의 글자다(`34.74`) */
  const [draft, setDraft] = useState('')
  /** 칸에 들어올 때의 값. Esc 가 이 값으로 되돌린다 */
  const entered = useRef(value)
  /** 다시 그린 뒤 커서를 둘 자리. 콤마가 끼면 브라우저가 커서를 끝으로 보내서 숫자 개수로 되짚는다 */
  const caretDigits = useRef<number | null>(null)
  const { rect } = floating

  const shown = focused ? shownUnitText(draft) : (idleText ?? (value === '' ? '' : mesoValueOf(value).toLocaleString()))
  useLayoutEffect(() => {
    if (caretDigits.current === null || field.current === null) return
    const at = caretAfterDigits(shown, caretDigits.current)
    field.current.setSelectionRange(at, at)
    caretDigits.current = null
  }, [shown])

  function give(unitText: string, nextUnit: MesoUnit): void {
    setDraft(unitText)
    const meso = mesoTextOfUnit(unitText, nextUnit)
    onChange(optional ? optionalMesoTextOf(optionalMesoValueOf(meso)) : settleMesoText(meso))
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
    <>
      <input
        ref={field}
        aria-label={label}
        disabled={disabled}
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
          if ((count && value === '') || (min !== undefined && mesoValueOf(value) < min)) onChange(entered.current)
        }}
        onChange={(event) => {
          caretDigits.current = digitsBefore(event.target.value, event.target.selectionStart ?? event.target.value.length)
          give(acceptUnitText(draft, event.target.value, unit), unit)
        }}
        onKeyDown={onKeyDown}
        className={className}
      />
      {/* 칸이 만 · 억의 수를 받는 동안 숫자 뒤에 그 단위를 칸 숫자와 같은 글자로 세운다. 줄 끝 `메소` 만으로는 `34.74 메소` 로 읽힌다 */}
      {focused && unit !== 'base' ? <span className="-ml-1.5 shrink-0 text-sm font-bold text-text">{MESO_UNIT_LABELS[unit]}</span> : null}
      {rect === null || (chips.length === 0 && !reading && unitKey === undefined && note === undefined && action === undefined) ? null : (
        <FieldPanel rect={rect}>
          {(above) => (
            <AmountPopover
              above={above}
              reading={reading ? formatMesoUnits(mesoValueOf(value)) : null}
              unitWord={reading ? unitWord : undefined}
              note={note}
              action={
                action === undefined
                  ? undefined
                  : {
                      label: action.label,
                      // 판을 연 채로 칸을 채우면 그다음 Enter 가 그 값을 친 값으로 넣는다.
                      onPress: () => {
                        field.current?.blur()
                        action.onPress()
                      },
                    }
              }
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
              onChip={(chip) => {
                // 안 건드린 기본값은 치는 글자처럼 칩도 덮는다. 앱 카드가 그 값을 안 싣고 빈 칸으로 여는 것과 같다.
                const base = pristine ? 0 : mesoValueOf(value)
                const next = Math.min(MAX_MESO, chip.set === true ? chip.value : base + chip.value)
                give(unitTextOf(optional ? optionalMesoTextOf(next) : mesoTextOf(next), unit), unit)
              }}
            />
          )}
        </FieldPanel>
      )}
    </>
  )
}

/**
 * 수를 치는 줄. 이름 · `AmountInput` · 단위이고, 판은 줄 아래에 뜬다. 줄 어디를 눌러도 칸이 초점을 받는다.
 *
 * @example <AmountRow label="판매 대금" value={form.typedText} onChange={form.setTypedText} unitWord="메소" reading unitKey="itemSale" chips={MESO_QUICK_ADDS} />
 */
export function AmountRow({
  label,
  unitWord,
  required = false,
  ...input
}: Omit<AmountInputProps, 'anchor' | 'className'> & {
  /** 값 오른쪽의 단위(`메소` · `메포` · `원` · `개`). 없으면 안 선다 */
  readonly unitWord?: string
  readonly required?: boolean
}) {
  const row = useRef<HTMLLabelElement>(null)
  return (
    <label ref={row} className={`${INPUT_ROW_CLASS} min-h-9 cursor-maple-text py-2`}>
      <RowLabel label={label} required={required} />
      <AmountInput anchor={row} label={label} unitWord={unitWord} {...input} />
      {unitWord === undefined ? null : <span className="-ml-1.5 shrink-0 text-xs text-text-muted">{unitWord}</span>}
    </label>
  )
}

/**
 * 메소마켓 시세 줄. 메소마켓에서 1억 메소를 사는 메포다. 메포를 쓰는 폼이 메소 축으로 옮길 때 친다.
 *
 * @example <RateRow value={form.rateText} onChange={form.setRateText} />
 */
export function RateRow({
  label = '시세 · 1억당',
  value,
  onChange,
  required = true,
}: {
  /** 줄 이름. 메소마켓 환전처럼 시세가 둘인 폼이 월드를 붙인다 */
  readonly label?: string
  readonly value: string
  readonly onChange: (value: string) => void
  /** 반드시 쳐야 하는 칸인가. 구매를 나중에 적는 칸은 아니다 */
  readonly required?: boolean
}) {
  return <AmountRow label={label} value={value} onChange={onChange} unitWord="메포" chips={POINT_QUICK_ADDS} placeholder="메소마켓 시세" required={required} />
}

/**
 * 개수를 하나씩 올리고 내리는 스테퍼. 가운데 수는 치는 칸이라 바로 고쳐 칠 수 있다. 바닥은 1 이다. 0 개는 뜻이 없다. 사냥의 소재와 몬스터
 * 파크의 수량이 쓴다.
 *
 * @example <CountStepper anchor={row} label="수량" field={form.quantity} max={form.maxQuantity} />
 */
export function CountStepper({
  anchor,
  label,
  field,
  max,
  unitWord,
  chips = [],
}: {
  readonly anchor: RefObject<HTMLElement | null>
  readonly label: string
  readonly field: { readonly text: string; readonly pristine: boolean; readonly set: (next: string) => void }
  /** 상한. 닿으면 `+` 가 흐리게 막힌다. 없으면 안 막는다 */
  readonly max?: number
  /** 스테퍼 뒤의 단위(`소재`). 없으면 안 선다 */
  readonly unitWord?: string
  /** 가운데 칸에 초점이 든 동안 칸 아래 판에 서는 빠른 칩. 없으면 판이 안 뜬다 */
  readonly chips?: readonly AmountChip[]
}) {
  const value = mesoValueOf(field.text)
  const top = max ?? MAX_MESO
  const button = 'flex size-6 items-center justify-center rounded-full bg-control-thumb text-text disabled:opacity-40'
  return (
    <span className="flex shrink-0 items-center gap-2">
      <span role="group" aria-label={label} className="flex items-center rounded-full bg-control-track p-0.5">
        <button type="button" aria-label={`${label} 하나 줄이기`} disabled={value <= 1} onClick={() => field.set(mesoTextOf(value - 1))} className={button}>
          <Minus size={10} strokeWidth={2.5} aria-hidden="true" />
        </button>
        <AmountInput
          anchor={anchor}
          label={label}
          value={field.text}
          onChange={field.set}
          chips={chips}
          pristine={field.pristine}
          count
          className="w-6 bg-transparent text-center text-xs font-bold text-text tabular-nums outline-none"
        />
        <button
          type="button"
          aria-label={`${label} 하나 늘리기`}
          disabled={value >= top}
          onClick={() => field.set(mesoTextOf(Math.min(top, value + 1)))}
          className={button}
        >
          <Plus size={10} strokeWidth={2.5} aria-hidden="true" />
        </button>
      </span>
      {unitWord === undefined ? null : <span className="text-xs text-text-muted">{unitWord}</span>}
    </span>
  )
}

/**
 * 아이템 이름 줄. 칸에서 바로 치고, 친 글자에 맞는 아이템이 칸 아래 `ItemSuggest` 에 선다. 목록의 줄을 고르면 고른 아이템이 되고, 맞는
 * 것이 없으면 친 이름을 그대로 쓴다. 고른 아이템은 칸 밖에서 그림과 함께 선다.
 *
 * 위아래 키로 줄을 옮기고 Enter 로 고른다. Esc 는 들어올 때의 이름으로 되돌린다. 칸을 떠나면 친 이름을 넣는다. 고른 이름과 같으면 고른
 * 것이 그대로다(core `useItemPick`).
 *
 * `onType` 을 주지 않으면 목록에서만 고른다. 인벤토리 넣기처럼 목록에 없는 아이템을 받을 수 없는 칸이다. 맞는 것이 없으면 판을 띄우지
 * 않고(`직접 입력` 줄이 없다), 고르지 않고 떠나면 전에 고른 이름으로 돌아간다.
 *
 * @example <ItemNameRow label="판매 아이템" placeholder="아이템 명" picked={item.picked} name={item.name} onPick={item.pick} onType={item.type} />
 * @example <ItemNameRow label="아이템" placeholder="아이템 명" picked={form.item} name={form.item?.name ?? ''} onPick={form.setItem} />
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
  /** 친 이름을 넣는다. 없으면 목록에서만 고른다 */
  readonly onType?: (text: string) => void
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
  /** 칸 아래 판이 떠 있는가. 고르기만 하는 칸은 맞는 줄이 없으면 띄울 것이 없다 */
  const listed = focused && draft.trim() !== '' && (onType !== undefined || rows.length > 0)

  function pick(key: string): void {
    const entry = catalog.find((each) => each.key === key)
    if (entry === undefined) return
    onPick(entry)
    // 떠날 때 넣는 이름이 고른 이름이라야 고른 것이 풀리지 않는다.
    setDraft(entry.name)
    reverting.current = true
    onType?.(entry.name)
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
    <label ref={row} className={`${INPUT_ROW_CLASS} min-h-9 cursor-maple-text py-2`}>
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
        aria-expanded={listed}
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
          if (!reverting.current) onType?.(draft)
        }}
        onChange={(event) => {
          setDraft(event.target.value)
          setActive(0)
        }}
        onKeyDown={onKeyDown}
        className={icon === null ? INPUT_CLASS : 'sr-only'}
      />
      {rect === null || !listed ? null : (
        <FieldPanel rect={rect}>
          {(above, room) => (
            <ItemSuggest
              above={above}
              maxHeight={room}
              typed={draft.trim()}
              rows={rows.map((match) => ({ key: match.key, name: match.name, icon: match.icon }))}
              more={matches.length - rows.length}
              active={active}
              onPick={pick}
              onTypeOwn={() => field.current?.blur()}
            />
          )}
        </FieldPanel>
      )}
    </label>
  )
}

/**
 * 가계부 폼의 메모 칸. 앱 시트의 `MemoInput` 과 같은 모양이다. 칸 판 밖에 서고, 왼쪽 그림 아래로 여러 줄을 바로 쓴다. 약속 창의
 * 메모 칸(`MemoInput`)은 `메모` 머리가 위에 서는 다른 모양이라 따로 둔다.
 *
 * 읽기 모드(`readOnly`)는 같은 모양의 글자 타일이고, 긴 메모는 칸이 아래로 자란다. 거래 내역 상세 창의 메모다. 가계부 창에서 적은 메모를
 * 같은 칸으로 보여야 같은 기록으로 읽힌다.
 *
 * @example <MemoField value={form.memo} onChange={form.setMemo} />
 * @example <MemoField readOnly value={row.memo} />
 */
export function MemoField(props: { readonly value: string } & ({ readonly readOnly: true } | { readonly readOnly?: false; readonly onChange: (value: string) => void })) {
  const icon = (
    <span aria-hidden="true" className="flex size-[30px] shrink-0 items-center justify-center text-text-muted">
      <StickyNote size={15} strokeWidth={2} />
    </span>
  )
  if (props.readOnly === true) {
    return (
      <div className="flex min-h-[76px] items-start gap-1 rounded-[12px] bg-control-track px-3 py-2.5">
        {icon}
        <p className="min-w-0 flex-1 py-[5px] text-sm break-words whitespace-pre-wrap text-text">{props.value}</p>
      </div>
    )
  }
  const { value, onChange } = props
  return (
    <label className="flex h-[76px] cursor-maple-text items-start gap-1 rounded-[12px] bg-control-track px-3 py-2.5 focus-within:shadow-[0_0_0_2px_var(--color-accent)]">
      {icon}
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
 * 체크 상자와 글자 한 줄. 누름은 줄 전체가 받는다. 못 누르는 동안은 흐린 채 꺼져 있다. 앱 시트의 체크 줄(`인벤토리에 보관` ·
 * `이번주 보스 수입 옮기기`)과 같은 모양이다.
 *
 * @example <CheckLine label="인벤토리에 보관" checked={form.stored} disabled={!form.canStore} onToggle={form.toggleStore} />
 */
export function CheckLine({
  label,
  checked,
  disabled = false,
  small = false,
  onToggle,
}: {
  readonly label: string
  readonly checked: boolean
  readonly disabled?: boolean
  /** 칸 이름 옆에 두 줄로 서는 작은 글자. 줄바꿈(`\n`)을 그대로 보인다 */
  readonly small?: boolean
  readonly onToggle: () => void
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label.replace('\n', ' ')}
      disabled={disabled}
      onClick={onToggle}
      className="flex shrink-0 items-center gap-2 self-start text-left disabled:opacity-40"
    >
      <CheckBox checked={checked} />
      <span className={`whitespace-pre-line text-text-muted ${small ? 'text-11 leading-tight' : 'text-xs'}`}>{label}</span>
    </button>
  )
}

/**
 * 창 바닥의 저장 줄. 앱의 `SaveRow` 다. 주 버튼 하나가 새 기록이면 `저장`, 고치기면 `수정` 이고, 고치기에만 그 아래 빨간 `삭제` 가 선다.
 * 다 채우기 전에는 주 버튼이 회색으로 잠긴다. 버튼 위에는 큰 숫자(`children`)가 선다. 칸을 굴려도 합계가 저장 바로 위에 남는다.
 *
 * 서버 답을 기다리는 동안 스피너는 누른 것에 선다. 저장이면 주 버튼, 삭제면 `삭제` 글자 자리다.
 *
 * @example <SaveFooter editing={editing} canSave={form.canSave} saving={saving} removing={removing} onSave={save} onDelete={remove}><AmountFigure … /></SaveFooter>
 */
export function SaveFooter({
  editing,
  canSave,
  saving,
  removing = false,
  onSave,
  onDelete,
  children,
}: {
  readonly editing: boolean
  readonly canSave: boolean
  /** 저장이든 삭제든 서버 답을 기다리는 중 */
  readonly saving: boolean
  /** 그 가운데 삭제를 기다리는 중 */
  readonly removing?: boolean
  readonly onSave: () => void
  readonly onDelete?: () => void
  readonly children?: ReactNode
}) {
  const enabled = canSave && !saving
  const savingMain = saving && !removing
  return (
    <div className="flex shrink-0 flex-col px-[22px] pt-3 pb-[22px]">
      {children === undefined ? null : <div className="pb-[19px]">{children}</div>}
      <button
        type="button"
        disabled={!enabled}
        aria-busy={savingMain}
        onClick={onSave}
        className={`flex h-[52px] w-full items-center justify-center rounded-[26px] text-base font-bold ${
          canSave && !removing ? 'bg-accent text-on-accent hover:brightness-105' : 'bg-field text-text-subtle'
        }`}
      >
        {savingMain ? <Spinner size={16} inButton /> : editing ? '수정' : '저장'}
      </button>
      {onDelete === undefined ? null : (
        <button
          type="button"
          disabled={saving}
          aria-busy={removing}
          onClick={onDelete}
          className="relative flex items-center justify-center py-2 text-xs font-semibold text-rise"
        >
          {/* 글자를 지우면 줄의 높이가 바뀐다. 숨기기만 하고 자리를 둔다 */}
          <span className={removing ? 'invisible' : undefined}>삭제</span>
          {removing ? (
            <span className="absolute inset-0 flex items-center justify-center">
              <Spinner size={16} inButton />
            </span>
          ) : null}
        </button>
      )}
    </div>
  )
}
