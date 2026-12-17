import type { MvpGradeKey } from '@maple-routine/core/lib/mvp/grades'

import { CheckBox } from '../atoms/CheckBox'
import { MvpPlate } from './MvpGrade'
import { Segment } from './Segment'

/**
 * 수수료 줄. 이름 · `자동` 체크 · 값이고, 자동이면 값 자리에 등급 명패와 요율, 끄면 요율 세그먼트가 선다. 앱의 `FeeRow` 와 같다.
 *
 * 쓸 수 없는 줄은 없애지 않고 흐리게 잠근다. 줄이 사라지면 그 줄이 원래 있다는 것이 안 보인다.
 *
 * @example <FeeRow label="판매 수수료" auto={fee.auto} onAutoChange={setAuto} autoFee={autoFee} options={['없음', '3%', '5%']} selected="없음" onSelect={pick} />
 */
export function FeeRow<T extends string>({
  label,
  auto,
  onAutoChange,
  autoFee,
  autoPlaceholder,
  options,
  selected,
  onSelect,
  disabled = false,
}: {
  readonly label: string
  readonly auto: boolean
  readonly onAutoChange: (auto: boolean) => void
  /** 자동의 명패와 요율. 등급을 모르면 `null` 이고 값 자리가 빈다 */
  readonly autoFee: { readonly grade: MvpGradeKey; readonly percent: number } | null
  /** 자동인데 등급을 모를 때 값 자리의 글자(`캐릭터를 선택해 주세요`). 없으면 값 자리가 빈다 */
  readonly autoPlaceholder?: string
  readonly options: readonly T[]
  readonly selected: T
  readonly onSelect: (option: T) => void
  readonly disabled?: boolean
}) {
  return (
    <div aria-disabled={disabled} className={`flex min-w-0 flex-1 items-center gap-2.5 ${disabled ? 'pointer-events-none opacity-40' : ''}`}>
      <span className="text-xs whitespace-nowrap text-text-muted">{label}</span>
      <button
        type="button"
        role="checkbox"
        aria-checked={auto}
        aria-label={`${label} 자동`}
        disabled={disabled}
        onClick={() => onAutoChange(!auto)}
        className="flex items-center gap-1.5 text-xs text-text-muted"
      >
        <CheckBox checked={auto} />
        자동
      </button>
      {/* 값 줄 높이를 못박는다. 자동을 켜고 끌 때 명패와 세그먼트를 오가며 줄이 흔들리지 않게 한다 */}
      <span className="flex h-[26px] min-w-0 flex-1 items-center justify-end gap-1.5">
        {auto ? (
          autoFee === null ? (
            autoPlaceholder === undefined ? null : <span className="truncate text-sm text-text-subtle">{autoPlaceholder}</span>
          ) : (
            <>
              <MvpPlate grade={autoFee.grade} height={18} />
              <span className="text-sm font-semibold text-text tabular-nums">{`${autoFee.percent}%`}</span>
            </>
          )
        ) : (
          <Segment label={label} options={options} selected={selected} onSelect={onSelect} />
        )}
      </span>
    </div>
  )
}
