import { ArrowLeft, X } from 'lucide-react'

const ICONS = { x: X, back: ArrowLeft } as const

/**
 * 둥근 아이콘 버튼. 모달의 닫기 · 뒤로다. 28 × 28 이고 바탕은 누르기 전에는 없다.
 *
 * @example
 * <IconButton label="닫기" icon="x" onClick={close} />
 */
export function IconButton({
  label,
  icon,
  onClick,
  className = '',
}: {
  readonly label: string
  readonly icon: keyof typeof ICONS
  readonly onClick: () => void
  readonly className?: string
}) {
  const Icon = ICONS[icon]
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className={`flex size-7 shrink-0 items-center justify-center rounded-full text-text hover:bg-field ${className}`}
    >
      <Icon size={16} strokeWidth={2} aria-hidden="true" />
    </button>
  )
}
