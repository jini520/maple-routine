import type { ComponentType } from 'react'

/** 바탕 · 아이콘 색의 짝. 옅은 바탕에 진한 아이콘이다. `muted` 는 꺼진 값(알림 없음 등)이다 */
export type IconBadgeTone = 'accent' | 'rise' | 'muted'

const TONE_CLASS: Record<IconBadgeTone, string> = {
  accent: 'bg-accent-soft text-accent-ink',
  rise: 'bg-rise-soft text-rise',
  muted: 'bg-hover text-text-subtle',
}

/**
 * 옅은 원 안의 아이콘 하나. 지름은 32 · 40 · 48 · 64 이고 아이콘은 지름의 절반 · 선 1.75 다.
 *
 * @example
 * <IconBadge icon={KeyRound} tone="accent" size={48} />
 */
export function IconBadge({
  icon: Icon,
  tone,
  size,
}: {
  /** lucide 아이콘이나 같은 규격(`size` · `strokeWidth`)의 그림 아이콘(`ProfitIcon`) */
  readonly icon: ComponentType<{ size?: number | string; strokeWidth?: number | string }>
  readonly tone: IconBadgeTone
  readonly size: 32 | 40 | 48 | 64
}) {
  return (
    <span
      aria-hidden="true"
      className={`flex shrink-0 items-center justify-center rounded-full ${TONE_CLASS[tone]}`}
      style={{ width: size, height: size }}
    >
      <Icon size={size / 2} strokeWidth={1.75} />
    </span>
  )
}
