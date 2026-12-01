import type { MarketTone } from '@maple-routine/core/features/market/format'

/** 시세 등락의 글자 색. 오르면 빨강 · 내리면 파랑 · 같으면 회색이다. 수입 · 지출의 두 색과 같다 */
export const TONE_TEXT: Readonly<Record<MarketTone, string>> = {
  rise: 'text-rise',
  fall: 'text-fall',
  flat: 'text-text-muted',
}

/** MASPI 상세 머리의 `전일 대비` 칩. 앱 `Badge` 의 `rise` · `fall` · `muted` 와 같은 판과 글자다 */
export const TONE_CHIP: Readonly<Record<MarketTone, string>> = {
  rise: 'bg-rise-soft text-rise',
  fall: 'bg-fall-soft text-fall',
  flat: 'bg-field text-text-muted',
}
