import { Check } from 'lucide-react'

/**
 * 네모 체크 표시. 누름은 감싼 줄이 받는다. 앱의 `CheckBox` 와 같다. 켜면 `accent` 로 채우고 흰 체크를 그린다. 꺼진 칸은 글자색 14%
 * 반투명이라 창 바탕 · 칸 어디에 놓여도 보인다.
 *
 * @example <CheckBox checked={weeklyOff} />
 */
export function CheckBox({ checked }: { readonly checked: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`flex size-[18px] shrink-0 items-center justify-center rounded-md ${checked ? 'bg-accent text-on-accent' : 'bg-text/14'}`}
    >
      {checked ? <Check size={12} strokeWidth={2.5} /> : null}
    </span>
  )
}
