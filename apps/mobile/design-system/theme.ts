/**
 * 브라우저 판이 고른 테마를 읽는 훅. 아티팩트가 `<html data-theme>` 에 적은 테마 id 를 `job-themes.json` 의 테마로 바꿔, 앱의 같은 이름
 * 훅과 같은 꼴로 준다. 그래서 브라우저 판이 앱의 계산 함수를 옮겨 적지 않고 가져다 쓴다
 */
import { createContext, useContext, useSyncExternalStore } from 'react'

import themes from '../src/data/job-themes.json'
import type { ThemeAppearance } from '../src/theme/appearance-store'
import type { ThemeDefinition, ThemeName } from '../src/types/theme'
import { THEME_IDS } from './theme-ids'

const NAMES = Object.keys(themes) as ThemeName[]

/** 테마마다 같은 객체를 돌려준다. 고를 때마다 새로 만들면 그 값을 의존성으로 둔 계산이 매번 다시 돈다 */
const APPEARANCES = new Map<ThemeName, ThemeAppearance>(
  NAMES.map((theme) => [theme, { theme, definition: (themes as Record<ThemeName, ThemeDefinition>)[theme] }]),
)

/**
 * 아티팩트 테마 id 의 앱 테마. id 가 없거나 모르는 값이면 첫 테마다. 아티팩트의 tokens.css 가 `data-theme` 이 없을 때 첫 테마의 색을 내기 때문이다
 * @param id `<html data-theme>` 의 값
 */
export function appearanceOf(id: string | null): ThemeAppearance {
  const theme = NAMES.find((name) => THEME_IDS[name] === id) ?? NAMES[0]
  return APPEARANCES.get(theme) as ThemeAppearance
}

function subscribe(onChange: () => void): () => void {
  const observer = new MutationObserver(onChange)
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
  return () => observer.disconnect()
}

const themeId = (): string | null => document.documentElement.getAttribute('data-theme')

/**
 * 화면 캔버스의 테마 상자(`ThemeScope`)가 정한 테마. 캔버스는 `data-theme` 을 읽지 않아서, 테마를 나란히 놓으려면 상자가 테마를 직접 준다
 */
export const ThemeScopeContext = createContext<ThemeName | null>(null)

/**
 * 고른 테마. 테마 상자 안이면 그 상자의 테마이고, 밖이면 아티팩트에서 고른 테마다. 아티팩트에서 테마를 바꾸면 다시 그린다. 카드를 HTML 로
 * 그리는 node 에서는 첫 테마다
 * @example const { definition } = useThemeAppearance()
 */
export function useThemeAppearance(): ThemeAppearance {
  const scoped = useContext(ThemeScopeContext)
  const id = useSyncExternalStore(subscribe, themeId, () => null)
  return scoped === null ? appearanceOf(id) : (APPEARANCES.get(scoped) as ThemeAppearance)
}
