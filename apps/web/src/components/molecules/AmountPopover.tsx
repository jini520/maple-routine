import { MESO_UNITS, MESO_UNIT_LABELS } from '@maple-routine/core/lib/meso-input/meso-unit'
import type { MesoUnit } from '@maple-routine/core/types/meso-unit'

import { PopoverCaret } from './AnchoredPopover'
import { Segment } from './Segment'

/** 칩 하나. 누르면 값에 `value` 를 더하고, `set` 이면 값을 `value` 로 바꾼다(조각 정산의 `모두`) */
export interface AmountChip {
  readonly label: string
  readonly value: number
  readonly set?: boolean
}

/** 판 머리 오른쪽의 곁들이 버튼. 사냥 폼의 메소 획득량이 `인게임 데이터와 동기화` 로 쓴다 */
export interface AmountAction {
  readonly label: string
  readonly onPress: () => void
}

/** 꼬리가 판 왼쪽 끝에서 떨어진 자리. 시안의 22 에 꼬리 폭의 반을 더한 가운데다 */
const CARET_X = 28

const UNIT_LABELS = MESO_UNITS.map((unit) => MESO_UNIT_LABELS[unit])

/**
 * 가계부 폼의 숫자 칸 바로 아래에 뜨는 판. 앱의 입력 카드(`InputCard`) 자리다. 금액 칸은 단위 읽기(`34억 7400만`) · 단위(기본 · 만 · 억) ·
 * 메소 칩이고, 개수 칸은 +10 · +1 칩만이다. 설명 줄(`note`)이 있으면 머리 왼쪽에, 곁들이 버튼(`action`)이 있으면 머리 오른쪽에 선다. 바닥에
 * `Enter 로 넣기 · Esc 로 되돌리기` 를 적는다. 손가락으로 누르는 기기에서는 숨긴다. 아이폰의 숫자 키보드에는 두 키가 없다.
 *
 * 칩과 단위는 눌러도 칸의 초점을 빼앗지 않는다. 초점이 빠지면 칸이 값을 넣고 판이 닫혀, 칩을 이어 누를 수 없다.
 *
 * @example <AmountPopover reading="34억 7400만" unitWord="메소" unit={{ selected: unit, onSelect: setUnit }} chips={MESO_QUICK_ADDS} onChip={add} />
 */
export function AmountPopover({
  reading,
  unitWord,
  note,
  action,
  unit,
  chips,
  onChip,
  above = false,
}: {
  /** 단위 읽기. 메소 금액에만 있고, 없으면 읽기 줄이 단위 세그먼트만 든다 */
  readonly reading: string | null
  /** 읽기 옆의 통화(`메소`) */
  readonly unitWord?: string
  /** 머리의 설명 줄. 앱 입력 카드의 머리 아래 줄이다(`솔 에르다 조각 · 최소 12개`) */
  readonly note?: string
  /** 머리 오른쪽의 곁들이 버튼. 앱 입력 카드의 머리에서 ✕ 앞에 서는 버튼이다 */
  readonly action?: AmountAction
  /** 금액 단위 세그먼트. 단위를 기억하는 칸에만 선다 */
  readonly unit?: { readonly selected: MesoUnit; readonly onSelect: (unit: MesoUnit) => void }
  readonly chips: readonly AmountChip[]
  readonly onChip: (chip: AmountChip) => void
  /** 판이 칸 위에 섰는가. 꼬리가 아래를 가리킨다 */
  readonly above?: boolean
}) {
  const head = reading !== null || unit !== undefined || note !== undefined || action !== undefined
  return (
    <div
      role="group"
      aria-label="빠른 입력"
      // 칸의 초점을 지킨다. 판 안을 눌러도 칸이 값을 넣고 닫히지 않는다.
      onMouseDown={(event) => event.preventDefault()}
      className="relative flex flex-col gap-2.5 rounded-[16px] bg-popover p-3 drop-shadow-[0_8px_14px_rgba(0,0,0,0.16)]"
    >
      <PopoverCaret x={CARET_X} above={above} />
      {head ? (
        // 사냥 폼의 반 폭 칸 아래에서는 설명 줄과 읽기가 한 줄에 안 들어간다.
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
          {note === undefined ? null : <span className="text-11 text-text-muted">{note}</span>}
          {reading === null ? null : (
            <>
              <span className="text-xs font-bold text-text tabular-nums">{reading}</span>
              {unitWord === undefined ? null : <span className="text-11 text-text-muted">{unitWord}</span>}
            </>
          )}
          <span className="flex-1" />
          {action === undefined ? null : (
            // 칩과 같은 크기다. 옅은 강조 바탕에 강조 글자라 칩(누르면 값에 더한다)과 하는 일이 다르게 읽힌다.
            <button
              type="button"
              tabIndex={-1}
              onClick={action.onPress}
              className="flex h-6 items-center rounded-full bg-accent-soft px-2.5 text-11 font-semibold text-accent-ink"
            >
              {action.label}
            </button>
          )}
          {unit === undefined ? null : (
            <Segment
              label="금액 단위"
              size="xs"
              options={UNIT_LABELS}
              selected={MESO_UNIT_LABELS[unit.selected]}
              onSelect={(label) => unit.onSelect(MESO_UNITS.find((each) => MESO_UNIT_LABELS[each] === label) ?? 'base')}
            />
          )}
        </div>
      ) : null}
      {chips.length === 0 ? null : (
        <div className="flex flex-wrap justify-end gap-1.5">
          {chips.map((chip) => (
            <button
              key={chip.label}
              type="button"
              tabIndex={-1}
              onClick={() => onChip(chip)}
              className="flex h-6 items-center rounded-full bg-field px-2 text-11 font-semibold text-text-muted tabular-nums hover:text-text"
            >
              {chip.label}
            </button>
          ))}
        </div>
      )}
      <p className="text-11 text-text-subtle pointer-coarse:hidden">Enter 로 넣기 · Esc 로 되돌리기</p>
    </div>
  )
}
