const SIZES = {
  sm: { track: 'h-4 w-7', knob: 'top-0.5 size-3', on: 'left-[14px]', off: 'left-0.5' },
  md: { track: 'h-6 w-11', knob: 'top-0.5 size-5', on: 'left-[22px]', off: 'left-0.5' },
} as const

/**
 * 켜고 끄는 스위치. 앱의 `Switch` 와 같은 두 크기(`sm` 28 × 16 손잡이 12 · `md` 44 × 24 손잡이 20)다. 켜면 `accent`, 끄면 글자색 14%
 * 반투명이라 어느 바탕에 놓여도 보인다. 누름은 감싼 줄이 받는다.
 *
 * @example <Switch on={showAll} />
 */
export function Switch({ on, size = 'sm' }: { readonly on: boolean; readonly size?: keyof typeof SIZES }) {
  const shape = SIZES[size]
  return (
    <span aria-hidden="true" className={`relative block ${shape.track} shrink-0 rounded-full transition-colors ${on ? 'bg-accent' : 'bg-text/14'}`}>
      <span
        className={`absolute ${shape.knob} rounded-full bg-panel shadow-[0_1px_2px_rgba(0,0,0,0.2)] transition-[left] ${on ? shape.on : shape.off}`}
      />
    </span>
  )
}
