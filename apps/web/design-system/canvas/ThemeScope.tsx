/**
 * 한 테마로 그리는 칸 상자. 웹 CSS 는 다크 값을 `:root[data-theme='dark']` 에만 걸고, 캔버스는 `:root` 의 `data-theme` 을 읽지 않는다. 그래서
 * 웹 화면 CSS 가 그 블록을 `.canvas-theme` 에도 걸고, 이 상자가 `data-theme` 을 달아 칸마다 테마를 고른다. 틀의 폭 구간도 같은 까닭으로
 * 이 상자가 `data-frame` · `data-frame-ad` 를 달고, 구간에 따라 그리는 것이 바뀌는 부품에게 `FrameScope` 로 구간을 준다
 */
import type { CSSProperties, ReactNode } from 'react'

import { frameAdKey, type FrameKind } from '../../src/frame/frame-boot'
import { FrameScope } from '../../src/frame/use-frame'
import type { WebTheme } from '../../src/theme/theme-boot'

export interface ThemeScopeProps {
  readonly theme: WebTheme
  /** 칸에 그리는 틀의 폭 구간과 칸 폭. 없으면 넓음이다 */
  readonly frame?: { readonly kind: FrameKind; readonly width: number }
  readonly className?: string
  readonly style?: CSSProperties
  readonly children?: ReactNode
}

/**
 * 안의 부품이 `theme` 으로 그려지는 상자. 웹 `body` 처럼 바탕 · 글자색 · 글꼴을 깐다
 * @example <ThemeScope theme="dark" className="relative overflow-hidden">{scene}</ThemeScope>
 */
export function ThemeScope({ theme, frame, className, style, children }: ThemeScopeProps): React.JSX.Element {
  return (
    <div
      className={`canvas-theme bg-bg font-sans text-text ${className ?? ''}`}
      data-theme={theme}
      data-frame={frame?.kind}
      data-frame-ad={frame === undefined ? undefined : frameAdKey(frame.kind, frame.width)}
      style={style}
    >
      <FrameScope value={frame?.kind ?? 'wide'}>{children}</FrameScope>
    </div>
  )
}
