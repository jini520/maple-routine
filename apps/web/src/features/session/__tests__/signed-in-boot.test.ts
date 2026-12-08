// 로그인한 채로 둔 브라우저가 `/` 를 열면 그리기 전에 today 로 가는지, 남기는 표시가 접근을 따르는지 본다.
import { signedInMarkStore, SIGNED_IN_MARK_KEY } from '../../../storage/signed-in-mark'
import { rememberWebAccess, SIGNED_IN_BOOT_SCRIPT } from '../signed-in-boot'

function memory(initial: Record<string, string> = {}, throws = false) {
  const values = new Map(Object.entries(initial))
  const fail = () => {
    if (throws) throw new Error('SecurityError')
  }
  return {
    values,
    getItem: (key: string) => (fail(), values.get(key) ?? null),
    setItem: (key: string, value: string) => (fail(), void values.set(key, value)),
    removeItem: (key: string) => (fail(), void values.delete(key)),
  }
}

/** 스크립트를 이 주소 · 저장소로 돌리고 옮겨 간 주소를 돌려준다. 머물면 `null` */
function boot(pathname: string, storage: ReturnType<typeof memory>): string | null {
  let replaced: string | null = null
  const window = { location: { pathname, replace: (to: string) => (replaced = to) }, localStorage: storage }
  new Function('window', SIGNED_IN_BOOT_SCRIPT)(window)
  return replaced
}

describe('SIGNED_IN_BOOT_SCRIPT', () => {
  it('표시가 남은 브라우저의 / 만 /today 로 보낸다', () => {
    const marked = memory({ [SIGNED_IN_MARK_KEY]: '1' })

    expect(boot('/', marked)).toBe('/today')
    // 공지 · 유틸리티 같은 공개 페이지와 넥슨 로그인 마무리는 그대로 연다.
    expect(boot('/utility', marked)).toBeNull()
    expect(boot('/auth/nexon', marked)).toBeNull()
  })

  it('표시가 없거나 저장소를 읽지 못하면 비로그인 홈을 그린다', () => {
    expect(boot('/', memory())).toBeNull()
    expect(boot('/', memory({ [SIGNED_IN_MARK_KEY]: '1' }, true))).toBeNull()
  })
})

describe('rememberWebAccess', () => {
  it('열림이면 남기고, 비로그인 · 온보딩이면 지우고, 모름이면 손대지 않는다', () => {
    const storage = memory()
    const store = signedInMarkStore(() => storage)

    rememberWebAccess('ready', store)
    expect(storage.values.get(SIGNED_IN_MARK_KEY)).toBe('1')
    rememberWebAccess('unknown', store)
    expect(storage.values.get(SIGNED_IN_MARK_KEY)).toBe('1')
    // 온보딩은 `/` 위에 창이 서서, 남기면 `/` 와 `/today` 를 오간다.
    rememberWebAccess('onboarding', store)
    expect(storage.values.has(SIGNED_IN_MARK_KEY)).toBe(false)
    rememberWebAccess('ready', store)
    rememberWebAccess('signedOut', store)
    expect(storage.values.has(SIGNED_IN_MARK_KEY)).toBe(false)
  })

  it('저장소가 던지는 브라우저에서도 멈추지 않는다', () => {
    expect(() => rememberWebAccess('ready', signedInMarkStore(() => memory({}, true)))).not.toThrow()
  })
})
