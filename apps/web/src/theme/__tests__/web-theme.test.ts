// 설정의 테마 창이 고른 테마를 남기는 일과, 창의 라이트 · 다크 칸이 그리는 색. 고른 값은 저장소에 남고 문서에도 바로 걸려야 한다. 칸의
// 그림 색은 지금 테마와 상관없이 그 테마의 문서 색과 같아야 한다.
import { readFileSync } from 'node:fs'
import path from 'node:path'

import { THEME_STORAGE_KEY } from '../theme-boot'
import { applyWebTheme } from '../web-theme'

const GLOBALS = readFileSync(path.join(__dirname, '../../app/globals.css'), 'utf8')

/** 블록 하나에서 `--color-<name>` 의 값 */
function valueIn(block: string, name: string): string | undefined {
  return new RegExp(`--color-${name}:\\s*([^;]+);`).exec(block)?.[1].trim()
}

/** 라이트 값이 든 첫 `@theme` 블록과 다크 값이 든 `[data-theme='dark']` 블록 */
function themeBlocks(): { light: string; dark: string } {
  const light = GLOBALS.slice(GLOBALS.indexOf('@theme {'), GLOBALS.indexOf('}', GLOBALS.indexOf('@theme {')))
  const darkStart = GLOBALS.indexOf(":root[data-theme='dark'] {")
  return { light, dark: GLOBALS.slice(darkStart, GLOBALS.indexOf('}', darkStart)) }
}

describe('테마 칸의 그림 색', () => {
  it.each(['bg', 'panel', 'text', 'accent'])('%s 는 라이트 · 다크 문서 색과 같다', (name) => {
    const { light, dark } = themeBlocks()

    expect(valueIn(light, name)).toBeDefined()
    expect(valueIn(GLOBALS, `theme-preview-light-${name}`)).toBe(valueIn(light, name))
    expect(valueIn(dark, name)).toBeDefined()
    expect(valueIn(GLOBALS, `theme-preview-dark-${name}`)).toBe(valueIn(dark, name))
  })
})

describe('applyWebTheme', () => {
  const root = { dataset: {} as Record<string, string> }
  const store = new Map<string, string>()
  let storageThrows = false

  beforeEach(() => {
    root.dataset = {}
    store.clear()
    storageThrows = false
    Object.assign(globalThis, {
      document: { documentElement: root },
      localStorage: {
        setItem: (key: string, value: string) => {
          if (storageThrows) throw new Error('SecurityError')
          store.set(key, value)
        },
      },
    })
  })

  afterAll(() => {
    Reflect.deleteProperty(globalThis, 'document')
    Reflect.deleteProperty(globalThis, 'localStorage')
  })

  // 저장소에만 남기면 다른 탭은 바뀌어도 이 탭은 새로 열 때까지 그대로다. 저장소 이벤트는 쓴 탭에는 오지 않는다.
  it('고른 테마를 이 브라우저에 남기고 문서에 바로 건다', () => {
    applyWebTheme('dark')

    expect(store.get(THEME_STORAGE_KEY)).toBe('dark')
    expect(root.dataset.theme).toBe('dark')
  })

  it('저장소를 쓸 수 없는 브라우저에서도 지금 문서에는 건다', () => {
    storageThrows = true

    applyWebTheme('light')

    expect(root.dataset.theme).toBe('light')
  })
})
