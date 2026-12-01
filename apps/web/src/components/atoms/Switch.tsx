/**
 * 켜고 끄는 작은 스위치(28 × 16, 손잡이 12). 앱의 `Switch` 의 `sm` 과 같다. 켜면 `accent`, 끄면 글자색 14% 반투명이라 어느 바탕에 놓여도
 * 보인다. 누름은 감싼 줄이 받는다.
 *
 * @example <Switch on={showAll} />
 */
export function Switch({ on }: { readonly on: boolean }) {
  return (
    <span aria-hidden="true" className={`relative block h-4 w-7 shrink-0 rounded-full transition-colors ${on ? 'bg-accent' : 'bg-text/14'}`}>
      <span
        className={`absolute top-0.5 size-3 rounded-full bg-panel shadow-[0_1px_2px_rgba(0,0,0,0.2)] transition-[left] ${on ? 'left-[14px]' : 'left-0.5'}`}
      />
    </span>
  )
}
