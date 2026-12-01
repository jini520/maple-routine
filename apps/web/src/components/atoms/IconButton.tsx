import { ArrowLeft, ChevronLeft, ChevronRight, X } from 'lucide-react'

const ICONS = { x: X, back: ArrowLeft, prev: ChevronLeft, next: ChevronRight } as const

/**
 * 둥근 아이콘 버튼. 모달의 닫기 · 뒤로와 위젯의 쪽 넘기기다. 28 × 28 이다.
 *
 * 바탕은 누르기 전에는 없고, `filled` 면 늘 `field` 색이다. 위젯 판 위의 쪽 넘기기는 바탕이 없으면 글자처럼 보여 누르는 것인지 모른다.
 * 누를 수 없는 때(첫 쪽의 이전)는 흐리게 둔다.
 *
 * @example
 * <IconButton label="닫기" icon="x" onClick={close} />
 */
export function IconButton({
  label,
  icon,
  onClick,
  filled = false,
  disabled = false,
  className = '',
}: {
  readonly label: string
  readonly icon: keyof typeof ICONS
  readonly onClick: () => void
  readonly filled?: boolean
  readonly disabled?: boolean
  readonly className?: string
}) {
  const Icon = ICONS[icon]
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className={`flex size-7 shrink-0 items-center justify-center rounded-full text-text disabled:opacity-40 ${
        filled ? 'bg-field enabled:hover:bg-hover' : 'enabled:hover:bg-field'
      } ${className}`}
    >
      <Icon size={16} strokeWidth={2} aria-hidden="true" />
    </button>
  )
}
