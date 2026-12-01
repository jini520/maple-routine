/**
 * 알약 모양 세그먼트. 위젯 제목 줄에서 탭(`일간` · `주간` · `월간`)이나 보기(`순수익` · `수입` · `지출`)를 고른다. 앱의 `Segment` 와 같은
 * 모양이고, 고른 칸만 흰 손잡이 위의 굵은 글자다.
 *
 * @example <Segment label="남은 스케줄 주기" options={CYCLES} selected={cycle} onSelect={setCycle} />
 */
export function Segment<T extends string>({
  label,
  options,
  selected,
  onSelect,
  labelOf = (option) => option,
}: {
  /** 묶음을 읽어 줄 이름 */
  readonly label: string
  readonly options: readonly T[]
  readonly selected: T
  readonly onSelect: (option: T) => void
  /** 칸 글자. 값이 글자와 다를 때 준다 */
  readonly labelOf?: (option: T) => string
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex shrink-0 rounded-full bg-control-track p-0.5">
      {options.map((option) => {
        const on = option === selected
        return (
          <button
            key={option}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onSelect(option)}
            className={`rounded-full px-2.5 py-[3px] text-xs whitespace-nowrap ${
              on ? 'bg-control-thumb font-semibold text-text shadow-[0_1px_3px_rgba(0,0,0,0.12)]' : 'text-control-ink-off hover:text-text'
            }`}
          >
            {labelOf(option)}
          </button>
        )
      })}
    </div>
  )
}
