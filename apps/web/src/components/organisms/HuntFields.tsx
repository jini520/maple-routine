'use client'

import { COUNT_QUICK_ADDS } from '@maple-routine/core/constants/domain/quick-adds'
import { FRAGMENT_PRICE_QUICK_ADDS } from '@maple-routine/core/constants/domain/meso-quick-adds'
import { countContextOf, FRAGMENT_CELL_ID, type HuntLootCell } from '@maple-routine/core/features/cashbook/hunt-fragments'
import { FORCE_LABELS, forceIconOf, getAssetImage } from '@maple-routine/core/lib/assets/asset-lookup'
import type { HuntingGround, HuntingRegion } from '@maple-routine/core/types/hunting-grounds'
import type { ImageAssetRef } from '@maple-routine/core/types/image-asset'
import { Crown } from 'lucide-react'
import { useRef, type ReactNode } from 'react'

import { imageSrc } from '../../lib/image-ref'
import { CheckBox } from '../atoms/CheckBox'
import { AmountInput, CheckLine, ROW_CLASS, type AmountInputProps } from './CashbookFields'

/** 치는 칸의 초점 표시. 줄 하나에 칸이 둘 이상이라 줄이 아닌 묶음이 그림자를 진다 */
const FOCUS_RING = 'focus-within:shadow-[0_0_0_2px_var(--color-accent)]'
/** 조각 · 코어 개수 칸. 폭을 못박아 자릿수가 늘어도 칸이 안 움직인다 */
const COUNT_INPUT_CLASS =
  'w-[52px] shrink-0 bg-transparent text-right text-sm font-bold text-text tabular-nums outline-none placeholder:font-normal placeholder:text-text-subtle'

/** lv.294 · lv.200-201. 사냥터 표의 표기를 그대로 되돌린다 */
function levelLabelOf(ground: HuntingGround): string {
  return `lv.${ground.levels.join('-')}`
}

/**
 * 포스 그림과 수치. 그림이 없으면 글자(`아케인 700`)로 선다. 비슷한 그림을 갖다 붙이면 틀린 것을 그리는 셈이다. 읽어 주는 이름은 늘 온전한 말이다.
 */
function ForceMark({ region, force }: { readonly region: HuntingRegion; readonly force: number }) {
  const icon = forceIconOf(region.forceType)
  const label = FORCE_LABELS[region.forceType]
  return (
    <span role="img" aria-label={`${label} ${force}`} className="flex items-center gap-1.5">
      {icon === null ? (
        <span className="text-11 text-text-muted">{label.split(' ')[0]}</span>
      ) : (
        <img src={imageSrc(icon)} alt="" className="size-3.5 object-contain" />
      )}
      <span className="text-11 text-text-muted tabular-nums">{force}</span>
    </span>
  )
}

/**
 * 고른 사냥터의 포스 · 레벨 · 잡는 마릿수. 사냥터 칸 둘째 줄 오른쪽의 알약 하나다. 칸 사이는 짧은 막대로 가른다.
 *
 * 사냥터를 안 골랐으면 세 값이 `-` 로 선다. 알약을 걷으면 고르는 순간 칸이 높아져 아래 줄이 밀린다.
 *
 * @example <GroundSummary chosen={{ region, ground, killedMobs }} />
 */
export function GroundSummary({
  chosen,
}: {
  readonly chosen: { readonly region: HuntingRegion; readonly ground: HuntingGround; readonly killedMobs: number } | null
}) {
  const ink = chosen === null ? 'text-text-subtle' : 'text-text-muted'
  return (
    <span className="flex shrink-0 items-center self-end rounded-full bg-panel px-1 py-0.5">
      <span className="flex px-1.5">
        {chosen === null ? <span className="text-11 text-text-subtle">-</span> : <ForceMark region={chosen.region} force={chosen.ground.force} />}
      </span>
      <span aria-hidden="true" className="h-1.5 w-px bg-line" />
      <span className={`px-1.5 text-11 tabular-nums ${ink}`}>{chosen === null ? 'lv.-' : levelLabelOf(chosen.ground)}</span>
      <span aria-hidden="true" className="h-1.5 w-px bg-line" />
      <span className={`px-1.5 text-11 tabular-nums ${ink}`}>{`${chosen === null ? '-' : chosen.killedMobs}마리`}</span>
    </span>
  )
}

/**
 * 사냥터 목록 줄 앞의 왕관 칸. 인기 사냥터면 원 바탕 왕관이 서고 아니면 빈다. 칸은 늘 둔다. 왕관을 따라 생기고 사라지면 줄마다 이름이 서는
 * 자리가 달라진다.
 */
function CrownSlot({ popular }: { readonly popular: boolean }) {
  return (
    <span className="flex size-5 shrink-0 items-center justify-center">
      {popular ? (
        <span role="img" aria-label="인기 사냥터" className="flex size-5 items-center justify-center rounded-full bg-secondary text-on-secondary">
          <Crown size={12} strokeWidth={2} aria-hidden="true" />
        </span>
      ) : null}
    </span>
  )
}

/**
 * 사냥터 목록의 한 줄. 왕관 칸 옆에 이름, 그 아래에 포스 알약 · 레벨 · 마릿수다. 이름은 잘리면 안 되어 세 값을 아랫줄로 내린다.
 *
 * @param ground 사냥터. `선택 안함` 은 `null` 이고 왕관 칸만 비워 이름과 같은 열에 선다
 * @param region 지역. 지역을 고르기 전(`지역을 먼저 고르세요`)은 `null` 이고 맞출 이름이 없어 글자만 선다
 * @example renderOption={(option, on) => <GroundOption region={region} ground={groundOf(option.value)} label={option.label} selected={on} />}
 */
export function GroundOption({
  region,
  ground,
  label,
  selected,
}: {
  readonly region: HuntingRegion | null
  readonly ground: HuntingGround | null
  readonly label: string
  readonly selected: boolean
}) {
  const name = <span className={`text-sm ${selected ? 'font-bold text-accent-ink' : ground === null ? 'text-text-subtle' : 'text-text'}`}>{label}</span>
  if (region === null) return name
  return (
    <span className="flex items-start gap-2">
      <CrownSlot popular={ground?.popular ?? false} />
      {ground === null ? (
        name
      ) : (
        <span className="flex flex-col gap-1">
          {name}
          <span className="flex items-center gap-2">
            <span className="rounded-full bg-control-track px-2 py-0.5">
              <ForceMark region={region} force={ground.force} />
            </span>
            <span className="text-11 text-text-muted tabular-nums">{levelLabelOf(ground)}</span>
            <span className="text-11 text-text-muted tabular-nums">{`${ground.mobs}마리`}</span>
          </span>
        </span>
      )}
    </span>
  )
}

/**
 * 메소 획득률 아이템 하나. 체크 상자와 그림이다. 여럿이 함께 켜지는 것이라 하나를 고르는 세그먼트가 아니라 체크 상자다. 끈 것은 그림이 흐리다.
 * 이름은 적지 않고 읽어 주는 이름으로만 남긴다.
 *
 * @example <BoostToggle label="재물 획득의 비약" icon={mesoBoostIconOf('potion')} selected={on} onToggle={toggle} />
 */
export function BoostToggle({
  label,
  icon,
  selected,
  onToggle,
}: {
  readonly label: string
  readonly icon: ImageAssetRef | null
  readonly selected: boolean
  readonly onToggle: () => void
}) {
  return (
    <button type="button" role="checkbox" aria-label={label} aria-checked={selected} onClick={onToggle} className="flex shrink-0 items-center gap-2">
      <CheckBox checked={selected} />
      {icon === null ? (
        <span className="size-6" />
      ) : (
        <img src={imageSrc(icon)} alt="" className={`size-6 object-contain ${selected ? '' : 'opacity-50'}`} />
      )}
    </button>
  )
}

/**
 * 사냥 폼 둘의 솔 에르다 조각 · 어센틱코어 칸. 칸이 둘이면 반 폭씩 나란히 서고, 하나거나 셋 이상이면 하나에 한 줄씩 폭을 다 쓴다. 두 모양의 줄
 * 높이가 같아서 코어가 나오는 지역으로 바꿔도 아래의 수수료 줄이 움직이지 않는다.
 *
 * @example <HuntLootCells cells={form.fragment.cells} />
 */
export function HuntLootCells({ cells }: { readonly cells: readonly HuntLootCell[] }) {
  if (cells.length === 2) {
    return (
      <div className="flex gap-1">
        {cells.map((cell) => (
          <LootCell key={cell.id} cell={cell} half />
        ))}
      </div>
    )
  }
  return cells.map((cell) => <LootCell key={cell.id} cell={cell} />)
}

/**
 * 조각이나 코어 하나. 첫 줄이 그림 · 이름 · 개수, 둘째 줄이 개당 가격이다. 가격의 빈 칸은 안 판 것이라 그 캐릭터의 보관에 들고 0 은 0 메소에
 * 판 것이라 가격 칸은 0 을 접지 않는다. 고쳐 연 기록이면 이미 쓴 몫 아래로 개수를 못 줄인다.
 *
 * @param half 반 폭. 이름이 안 들어가서 그림이 이름을 지고, 칸 아래 판의 설명 줄이 이름을 적는다
 */
function LootCell({ cell, half = false }: { readonly cell: HuntLootCell; readonly half?: boolean }) {
  const box = useRef<HTMLDivElement>(null)
  return (
    <div ref={box} className={`flex flex-col gap-0.5 rounded-[10px] bg-field px-3 py-2 ${FOCUS_RING} ${half ? 'min-w-0 flex-1' : ''}`}>
      <div className="flex min-h-[30px] items-center gap-2.5">
        <LootIcon iconAssetId={cell.iconAssetId} name={half ? cell.name : undefined} />
        {half ? null : <span className="min-w-0 truncate text-sm font-bold text-text">{cell.name}</span>}
        <label className="ml-auto flex shrink-0 cursor-maple-text items-baseline gap-1">
          <AmountInput
            anchor={box}
            label={cell.name}
            value={cell.countText}
            onChange={cell.setCount}
            chips={COUNT_QUICK_ADDS}
            min={cell.floor}
            note={countContextOf(cell)}
            className={COUNT_INPUT_CLASS}
          />
          <span className="text-xs text-text-muted">개</span>
        </label>
      </div>
      <label className="flex min-h-7 cursor-maple-text items-center gap-3">
        {half ? null : <span className="shrink-0 text-xs text-text-muted">개당 가격</span>}
        <AmountInput
          anchor={box}
          label={cell.id === FRAGMENT_CELL_ID ? '조각 가격' : `${cell.name} 가격`}
          value={cell.priceText}
          onChange={cell.setPrice}
          reading
          unitWord="메소"
          note={cell.name}
          chips={FRAGMENT_PRICE_QUICK_ADDS}
          placeholder="미입력 시 보관"
          optional
        />
        <span className="-ml-1.5 shrink-0 text-xs text-text-muted">메소</span>
      </label>
    </div>
  )
}

/**
 * 합계 위의 `획득 메소` 한 줄. 계산기가 센 사냥 메소이고 못 친다. 미리 센 값이라 `≈` 가 붙는다. 합계의 근거라 합계 바로 위에 선다.
 *
 * @example <HuntMesoLine value={form.huntMeso} />
 */
export function HuntMesoLine({ value }: { readonly value: number }) {
  return (
    <p className="flex items-center justify-end gap-1.5 text-11 text-text-muted tabular-nums">
      <span>획득 메소</span>
      <span>{`${value === 0 ? '' : '≈ '}${value.toLocaleString()}`}</span>
    </p>
  )
}

/**
 * 아이템 그림. 그림을 못 찾으면 자리만 지킨다. 이름의 시작점이 줄마다 갈리지 않게
 *
 * @param name 옆에 이름 글자가 없을 때 그림이 대신 읽어 주는 이름
 */
function LootIcon({ iconAssetId, name = '' }: { readonly iconAssetId?: string | null; readonly name?: string }) {
  const icon = getAssetImage(iconAssetId)
  return icon === null ? <span className="size-[26px] shrink-0" /> : <img src={imageSrc(icon)} alt={name} className="size-[26px] shrink-0 object-contain" />
}

/**
 * 경매장에 파는 아이템 블록. 머리는 그림 · 이름이고 오른쪽에 `right`(조각 · 코어의 보유 개수)가 선다. 그 아래 개당 가격 · 개수 줄이다.
 *
 * @example <LootBlock iconAssetId={item.iconAssetId} name={item.name}><LootLine … /></LootBlock>
 */
export function LootBlock({
  iconAssetId,
  name,
  right,
  children,
}: {
  readonly iconAssetId?: string | null
  readonly name: string
  readonly right?: ReactNode
  readonly children: ReactNode
}) {
  return (
    <div className={`flex flex-col gap-0.5 rounded-[10px] bg-field px-3 py-2 ${FOCUS_RING}`}>
      <div className="flex min-h-[30px] items-center gap-2.5">
        <LootIcon iconAssetId={iconAssetId} />
        <span className="min-w-0 truncate text-sm font-bold text-text">{name}</span>
        {right === undefined ? null : <span className="ml-auto flex shrink-0 items-baseline gap-1">{right}</span>}
      </div>
      {children}
    </div>
  )
}

/** 블록 줄의 칸. 이름은 줄이 정한다 */
type LineInput = Omit<AmountInputProps, 'anchor' | 'className' | 'label'>

/**
 * 블록 안의 값 한 줄. 이름 · 칸 · 단위다. 칸 대신 글자(`text`)가 서면 못 친다. 모든 캐릭터는 보유를 전부 판다.
 *
 * @param item 읽어 주는 이름의 앞머리. 블록이 여럿이면 `개수` 하나로는 못 가른다
 * @example <LootLine item="솔 에르다 조각" label="개수" unit="개" input={{ value: count, onChange: setCount, chips: COUNT_QUICK_ADDS }} />
 */
export function LootLine({
  item,
  label,
  unit,
  input,
  text,
}: {
  readonly item: string
  readonly label: string
  readonly unit: string
  readonly input?: LineInput
  readonly text?: string
}) {
  const line = useRef<HTMLLabelElement>(null)
  return (
    <label ref={line} className="flex min-h-7 cursor-maple-text items-center gap-3">
      <span className="shrink-0 text-xs text-text-muted">{label}</span>
      {input === undefined ? (
        <span aria-label={`${item} ${label}`} className="flex-1 text-right text-sm font-bold text-text tabular-nums">
          {text}
        </span>
      ) : (
        <AmountInput anchor={line} label={`${item} ${label}`} {...input} />
      )}
      <span className="shrink-0 text-xs text-text-muted">{unit}</span>
    </label>
  )
}

/**
 * 소비 아이템 한 줄. NPC 가격이 정해져 개수만 친다. 이름 아래에 개당 가격이 작게 서고 오른쪽이 개수 칸이다.
 *
 * @example <NpcLootRow iconAssetId={item.iconAssetId} name={item.name} npcPriceMeso={2750} input={{ value, onChange, chips: COUNT_QUICK_ADDS }} />
 */
export function NpcLootRow({
  iconAssetId,
  name,
  npcPriceMeso,
  input,
}: {
  readonly iconAssetId?: string
  readonly name: string
  readonly npcPriceMeso: number
  readonly input: LineInput
}) {
  const row = useRef<HTMLLabelElement>(null)
  return (
    <label ref={row} className={`${ROW_CLASS} min-h-[52px] cursor-maple-text gap-2.5 py-2 ${FOCUS_RING}`}>
      <LootIcon iconAssetId={iconAssetId} />
      <span className="flex min-w-0 shrink flex-col gap-0.5">
        <span className="truncate text-sm font-bold text-text">{name}</span>
        <span className="text-11 text-text-muted tabular-nums">{`개당 ${npcPriceMeso.toLocaleString()} 메소`}</span>
      </span>
      <AmountInput anchor={row} label={`${name} 개수`} {...input} />
      <span className="-ml-1 shrink-0 text-xs text-text-muted">개</span>
    </label>
  )
}

/**
 * 사냥의 `획득 메소 직접 입력` 체크. 계산기로 셀지 획득 메소를 직접 적을지 고른다. 글자 폭만 누르는 자리다. 고치기에는 없다. 고치는 기록의
 * 모양은 기록에 박혀 있다.
 *
 * @example <HuntModeToggle manual={mode === 'manual'} onToggle={toggle} />
 */
export function HuntModeToggle({ manual, onToggle }: { readonly manual: boolean; readonly onToggle: () => void }) {
  return <CheckLine label="획득 메소 직접 입력" checked={manual} onToggle={onToggle} />
}
