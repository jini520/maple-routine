import { THEME_BOOT_SCRIPT, THEME_STORAGE_KEY } from '../theme-boot'

type Listener = () => void

/** 스크립트가 만지는 브라우저 표면만 흉내 낸 것. 저장소가 던지는 브라우저(사생활 보호 창 등)도 만든다 */
function browser(options: { saved?: string | null; systemDark: boolean; storageThrows?: boolean }) {
  const store = new Map<string, string>()
  if (options.saved != null) store.set(THEME_STORAGE_KEY, options.saved)
  const mediaListeners: Listener[] = []
  const storageListeners: ((event: { key: string | null }) => void)[] = []
  const media = {
    matches: options.systemDark,
    addEventListener: (_: string, listener: Listener) => mediaListeners.push(listener),
  }
  const root = { dataset: {} as Record<string, string> }
  const window = {
    matchMedia: () => media,
    localStorage: {
      getItem: (key: string) => {
        if (options.storageThrows === true) throw new Error('SecurityError')
        return store.get(key) ?? null
      },
    },
    addEventListener: (_: string, listener: (event: { key: string | null }) => void) => storageListeners.push(listener),
  }
  const document = { documentElement: root }

  return {
    run: () => new Function('window', 'document', THEME_BOOT_SCRIPT)(window, document),
    theme: () => root.dataset.theme,
    changeSystem: (dark: boolean) => {
      media.matches = dark
      mediaListeners.forEach((listener) => listener())
    },
    saveInOtherTab: (value: string) => {
      store.set(THEME_STORAGE_KEY, value)
      storageListeners.forEach((listener) => listener({ key: THEME_STORAGE_KEY }))
    },
  }
}

describe('첫 그림 전에 거는 테마', () => {
  it('고른 테마가 없으면 기기 설정을 따른다', () => {
    const dark = browser({ systemDark: true })
    dark.run()
    expect(dark.theme()).toBe('dark')

    const light = browser({ systemDark: false })
    light.run()
    expect(light.theme()).toBe('light')
  })

  it('고른 테마가 있으면 기기 설정보다 앞선다', () => {
    const page = browser({ saved: 'light', systemDark: true })
    page.run()
    expect(page.theme()).toBe('light')
  })

  it('저장된 값이 테마 이름이 아니면 기기 설정을 따른다', () => {
    const page = browser({ saved: '혼테일', systemDark: true })
    page.run()
    expect(page.theme()).toBe('dark')
  })

  it('저장소를 읽지 못하는 브라우저에서도 기기 설정으로 그린다', () => {
    const page = browser({ saved: 'light', systemDark: true, storageThrows: true })
    expect(() => page.run()).not.toThrow()
    expect(page.theme()).toBe('dark')
  })

  it('고른 테마가 없는 동안은 기기 설정이 바뀌면 따라간다', () => {
    const page = browser({ systemDark: false })
    page.run()
    page.changeSystem(true)
    expect(page.theme()).toBe('dark')
  })

  it('고른 테마가 있으면 기기 설정이 바뀌어도 그대로다', () => {
    const page = browser({ saved: 'light', systemDark: false })
    page.run()
    page.changeSystem(true)
    expect(page.theme()).toBe('light')
  })

  it('다른 탭에서 고르면 이 탭도 바뀐다', () => {
    const page = browser({ systemDark: false })
    page.run()
    page.saveInOtherTab('dark')
    expect(page.theme()).toBe('dark')
  })
})
