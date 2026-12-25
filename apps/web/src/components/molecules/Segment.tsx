const SIZE_CLASS = {
  // 폭 320 의 기록 창에서 칸이 다섯인 사냥 효율이 줄 밖으로 나가지 않게 여백을 줄인다.
  xs: 'px-2.5 py-0.5 text-11 phone:max-[340px]:px-2',
  sm: 'px-2.5 py-[3px] text-xs',
  md: 'px-[13px] py-[5px] text-xs',
  lg: 'px-[13px] py-[5px] text-sm',
  card: 'px-3 py-0.5 text-xs',
} as const

/**
 * 알약 모양 세그먼트. 위젯 제목 줄에서 탭(`일일` · `주간` · `월간`)이나 보기(`순수익` · `수입` · `지출`)를 고른다. 앱의 `Segment` 와 같은
 * 모양이고, 고른 칸만 흰 손잡이 위의 굵은 글자다. 페이지 제목 줄에서 보기(`목록` · `보드`)를 고를 때는 큰 크기(`lg`)다. 보스 수입의
 * 제목 줄은 기간 스테퍼와 할 일이 함께 서서 칸은 크게 두고 글자만 12 인 `md` 다. 카드 안의 줄(판매 분배금 계산기의 분배 방식 · 수수료)과
 * MASPI 의 장비 · 소비 · 기간은 앱 `md` 와 같은 칸인 `card` 다. `fill` 이면 칸이 판의 폭을 똑같이 나눈다(MASPI 그래프 카드의 기간).
 *
 * @example <Segment label="남은 스케줄 주기" options={CYCLES} selected={cycle} onSelect={setCycle} />
 */
export function Segment<T extends string>({
  label,
  options,
  selected,
  onSelect,
  labelOf = (option) => option,
  size = 'sm',
  fill = false,
  disabled = false,
}: {
  /** 묶음을 읽어 줄 이름 */
  readonly label: string
  readonly options: readonly T[]
  /** 고른 칸. 아직 아무것도 안 골랐으면 `null` 이고 손잡이가 없다. 매지컬 주문서의 축 줄이다 */
  readonly selected: T | null
  readonly onSelect: (option: T) => void
  /** 칸 글자. 값이 글자와 다를 때 준다 */
  readonly labelOf?: (option: T) => string
  /** `sm` 은 위젯 제목 줄(12), `lg` 는 페이지 제목 줄(14), `md` 는 `lg` 칸에 12 글자, `xs` 는 가계부 금액 팝오버의 단위와 통계 카드 제목 줄(11), `card` 는 카드 안의 줄(12) */
  readonly size?: keyof typeof SIZE_CLASS
  /** 판이 부모 폭을 채우고 칸이 그 폭을 똑같이 나눈다 */
  readonly fill?: boolean
  /** 아직 고를 수 없는 묶음. 없애지 않고 40% 로 흐리게 잠근다. 사냥터를 고르기 전의 사냥 효율 */
  readonly disabled?: boolean
}) {
  return (
    <div role="radiogroup" aria-label={label} aria-disabled={disabled} className={`flex rounded-full bg-control-track p-0.5 ${fill ? 'w-full' : 'shrink-0'} ${disabled ? 'opacity-40' : ''}`}>
      {options.map((option) => {
        const on = option === selected
        return (
          <button
            key={option}
            type="button"
            role="radio"
            aria-checked={on}
            disabled={disabled}
            onClick={() => onSelect(option)}
            className={`rounded-full whitespace-nowrap ${fill ? 'flex-1' : ''} ${SIZE_CLASS[size]} ${
              on
                ? `bg-control-thumb text-text shadow-[0_1px_3px_rgba(0,0,0,0.12)] ${size === 'sm' ? 'font-semibold' : 'font-bold'}`
                : `${disabled ? '' : 'hover:text-text'} ${size === 'md' || size === 'lg' ? 'text-text-muted' : 'text-control-ink-off'}`
            }`}
          >
            {labelOf(option)}
          </button>
        )
      })}
    </div>
  )
}
