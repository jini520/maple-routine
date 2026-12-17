import type { WebTheme } from '../../theme/theme-boot'
import { RadioMark } from '../atoms/RadioMark'

/**
 * 칸의 작은 화면이 쓰는 색. 지금 문서의 테마와 상관없이 그 테마의 바탕 · 판 · 글자 · 강조 색이다. 다크 값이 문서 전체에만 걸려서
 * `bg-panel` 같은 문서 색을 쓰면 다크에서 라이트 칸도 어둡게 그려진다. 클래스 이름을 통째로 적어야 Tailwind 가 내보낸다.
 */
const PREVIEW_CLASS: Record<WebTheme, { readonly bg: string; readonly panel: string; readonly text: string; readonly accent: string }> = {
  light: {
    bg: 'bg-theme-preview-light-bg',
    panel: 'bg-theme-preview-light-panel',
    text: 'bg-theme-preview-light-text',
    accent: 'bg-theme-preview-light-accent',
  },
  dark: {
    bg: 'bg-theme-preview-dark-bg',
    panel: 'bg-theme-preview-dark-panel',
    text: 'bg-theme-preview-dark-text',
    accent: 'bg-theme-preview-dark-accent',
  },
}

/**
 * 테마 창의 칸 하나. 위는 그 테마로 그린 작은 화면(제목 줄 · 판 둘 · 강조 막대), 아래는 이름과 고름 표시다. 고른 칸은 `accent-soft` 다.
 *
 * @example <ThemeTile theme="dark" label="다크" selected={draft === 'dark'} onSelect={() => setDraft('dark')} />
 */
export function ThemeTile({
  theme,
  label,
  selected,
  onSelect,
}: {
  readonly theme: WebTheme
  readonly label: string
  readonly selected: boolean
  readonly onSelect: () => void
}) {
  const color = PREVIEW_CLASS[theme]
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      aria-label={label}
      onClick={onSelect}
      className={`flex min-w-0 flex-1 flex-col gap-2 rounded-[10px] p-2 ${selected ? 'bg-accent-soft' : 'bg-field hover:bg-hover'}`}
    >
      <span aria-hidden="true" className={`relative block h-16 w-full overflow-hidden rounded-md ${color.bg}`}>
        <span className={`absolute top-2 left-2 h-1.5 w-10 rounded-[3px] ${color.text}`} />
        <span className={`absolute top-5 left-2 h-9 w-[84px] rounded-[5px] ${color.panel}`}>
          <span className={`absolute top-2 left-1.5 h-[5px] w-7 rounded-[3px] ${color.accent}`} />
        </span>
        <span className={`absolute top-5 left-[98px] h-9 w-[84px] rounded-[5px] ${color.panel}`} />
      </span>
      <span className="flex w-full items-center px-0.5">
        <span className="min-w-0 flex-1 truncate text-left text-sm font-bold text-text">{label}</span>
        <RadioMark checked={selected} />
      </span>
    </button>
  )
}
