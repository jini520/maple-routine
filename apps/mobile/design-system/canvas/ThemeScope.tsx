/**
 * 한 테마로 그리는 상자. 캔버스는 설치한 디자인 시스템의 첫 테마 색만 `:root` 에 넣고 `data-theme` 을 읽지 않아서, 테마를 나란히 놓으려면
 * 상자가 그 테마의 색 변수를 직접 단다. 값은 앱이 테마마다 내는 `theme-vars.ts` 의 값이라 토큰과 같다
 */
import type { CSSProperties, ReactNode } from 'react'

import themes from '../../src/data/job-themes.json'
import { buildThemeVariables } from '../../src/theme/theme-vars'
import type { ThemeDefinition, ThemeName } from '../../src/types/theme'
import { ThemeScopeContext } from '../theme'

const VARIABLES = new Map<ThemeName, Readonly<Record<string, string>>>()

/**
 * 테마의 색 변수. 테마마다 한 번만 계산한다
 * @param theme 앱 테마 이름
 */
export function themeVariables(theme: ThemeName): Readonly<Record<string, string>> {
  const cached = VARIABLES.get(theme)
  if (cached !== undefined) return cached
  const variables = buildThemeVariables((themes as Record<ThemeName, ThemeDefinition>)[theme])
  VARIABLES.set(theme, variables)
  return variables
}

export interface ThemeScopeProps {
  readonly theme: ThemeName
  readonly className?: string
  readonly style?: CSSProperties
  readonly children?: ReactNode
}

/**
 * 안의 부품이 `theme` 으로 그려지는 상자. 클래스의 색은 상자가 단 변수를, JS 로 읽는 테마 값은 테마 훅이 이 상자의 테마를 읽는다
 * @example <ThemeScope theme="혼테일" className="relative overflow-hidden">{scene}</ThemeScope>
 */
export function ThemeScope({ theme, className, style, children }: ThemeScopeProps): React.JSX.Element {
  return (
    <ThemeScopeContext.Provider value={theme}>
      <div className={className} style={{ ...themeVariables(theme), ...style } as CSSProperties}>
        {children}
      </div>
    </ThemeScopeContext.Provider>
  )
}
