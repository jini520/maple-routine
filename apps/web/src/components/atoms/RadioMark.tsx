import { Check } from 'lucide-react'

/**
 * 하나만 고르는 칸의 18 동그라미. 고른 칸은 `accent` 로 채우고 체크를 그리고, 아닌 칸은 흐린 글자색 테두리다. 누름은 감싼 칸이 받는다.
 *
 * @example <RadioMark checked={theme === 'dark'} />
 */
export function RadioMark({ checked }: { readonly checked: boolean }) {
  if (checked) {
    return (
      <span aria-hidden="true" className="flex size-[18px] shrink-0 items-center justify-center rounded-full bg-accent text-on-accent">
        <Check size={12} strokeWidth={2.5} />
      </span>
    )
  }
  return <span aria-hidden="true" className="size-[18px] shrink-0 rounded-full border-[1.5px] border-text-subtle" />
}
