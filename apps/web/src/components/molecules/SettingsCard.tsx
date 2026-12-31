import { ChevronRight, type LucideIcon } from 'lucide-react'

import { IconBadge } from '../atoms/IconBadge'

/**
 * 설정 페이지의 카드 하나. 아이콘 원 40 · 이름 · 셰브런이고, 지금 값은 이름 아래에 흐린 글자로 선다. 값이 없으면 이름만 가운데에 서고 높이는 같다.
 *
 * @example <SettingsCard icon={Palette} label="테마" value="라이트" onClick={openTheme} />
 */
export function SettingsCard({
  icon,
  label,
  value,
  onClick,
}: {
  readonly icon: LucideIcon
  readonly label: string
  readonly value?: string
  readonly onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex min-h-[72px] min-w-0 items-center gap-3 rounded-[16px] bg-field px-4 text-left hover:bg-hover mid:px-3 phone:min-h-[60px] phone:px-3"
    >
      <IconBadge icon={icon} tone="accent" size={40} />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate text-sm font-semibold text-text">{label}</span>
        {value === undefined ? null : <span className="truncate text-xs text-text-muted">{value}</span>}
      </span>
      <ChevronRight size={16} strokeWidth={2} aria-hidden="true" className="shrink-0 text-text-muted" />
    </button>
  )
}
