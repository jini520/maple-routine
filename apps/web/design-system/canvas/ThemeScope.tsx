/**
 * 한 테마로 그리는 칸 상자. 웹 CSS 는 다크 값을 `:root[data-theme='dark']` 에만 걸고, 캔버스는 `:root` 의 `data-theme` 을 읽지 않는다. 그래서
 * 웹 화면 CSS 가 그 블록을 `.canvas-theme` 에도 걸고, 이 상자가 `data-theme` 을 달아 칸마다 테마를 고른다
 */
import type { CSSProperties, ReactNode } from 'react'

import type { WebTheme } from '../../src/theme/theme-boot'

export interface ThemeScopeProps {
  readonly theme: WebTheme
  readonly className?: string
  readonly style?: CSSProperties
  readonly children?: ReactNode
}

/**
 * 안의 부품이 `theme` 으로 그려지는 상자. 웹 `body` 처럼 바탕 · 글자색 · 글꼴을 깐다
 * @example <ThemeScope theme="dark" className="relative overflow-hidden">{scene}</ThemeScope>
 */
export function ThemeScope({ theme, className, style, children }: ThemeScopeProps): React.JSX.Element {
  return (
    <div className={`canvas-theme bg-bg font-sans text-text ${className ?? ''}`} data-theme={theme} style={style}>
      {children}
    </div>
  )
}
