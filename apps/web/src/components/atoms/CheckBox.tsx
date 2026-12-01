import { Check } from 'lucide-react'

/**
 * 네모 체크 표시. 누름은 감싼 줄이 받는다. 앱의 `CheckBox` 와 같다. 켜면 `accent` 로 채우고 흰 체크를 그린다. 꺼진 칸은 글자색 14%
 * 반투명이라 창 바탕 · 칸 어디에 놓여도 보인다.
 *
 * 그림 카드 위(`onMedia`)는 라이트에서도 바탕이 어두워 꺼진 칸을 그림 위 글자색으로 채운다. 그 카드의 줄은 56 이라 상자도 22 로 크다.
 *
 * @example <CheckBox checked={weeklyOff} />
 * @example <CheckBox checked={tracked} size={22} onMedia />
 */
export function CheckBox({
  checked,
  size = 18,
  onMedia = false,
}: {
  readonly checked: boolean
  readonly size?: 18 | 22
  readonly onMedia?: boolean
}) {
  const box = size === 22 ? 'size-[22px] rounded-[7px]' : 'size-[18px] rounded-md'
  const off = onMedia ? 'bg-media-ink/14' : 'bg-text/14'
  return (
    <span aria-hidden="true" className={`flex shrink-0 items-center justify-center ${box} ${checked ? 'bg-accent text-on-accent' : off}`}>
      {checked ? <Check size={size === 22 ? 15 : 12} strokeWidth={2.5} /> : null}
    </span>
  )
}
