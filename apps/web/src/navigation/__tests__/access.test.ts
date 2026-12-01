// 주소마다 누가 열 수 있는지. 로그인해야 쓰는 주소(자물쇠 묶음 · today · 설정)를 비로그인이 열면 비로그인 홈으로 보내고 로그인 창을 여는지,
// 로그인한 사람이 비로그인 홈을 열면 today 로 가는지, 온보딩 중에는 온보딩 창이 서는 비로그인 홈에 머무는지 본다.
import { guardRoute, requiresSignIn, webAccessOf } from '../access'
import { WEB_MENU } from '../menu'

const LOCKED_PATHS = WEB_MENU.filter((group) => group.locked).flatMap((group) => [group.path, ...group.subs.map((one) => one.path)])
const OPEN_PATHS = WEB_MENU.filter((group) => !group.locked && group.id !== 'today').flatMap((group) => [
  group.path,
  ...group.subs.map((one) => one.path),
])

describe('requiresSignIn', () => {
  // 메뉴의 자물쇠와 페이지 막기가 갈리면 자물쇠가 없는 칸을 눌렀는데 로그인 창이 뜬다.
  it('자물쇠 묶음의 주소와 today 는 로그인해야 열고 나머지 메뉴 주소는 로그인 없이 연다', () => {
    expect(LOCKED_PATHS.length).toBeGreaterThan(0)
    for (const path of [...LOCKED_PATHS, '/today']) expect(requiresSignIn(path)).toBe(true)
    for (const path of ['/', '/auth/nexon', ...OPEN_PATHS]) expect(requiresSignIn(path)).toBe(false)
  })

  // 설정의 행은 거의 전부 로그인한 계정의 값이다. 더보기는 소식과 안내라 로그인 없이 연다.
  it('설정은 로그인해야 열고 더보기는 로그인 없이 연다', () => {
    expect(requiresSignIn('/settings/app')).toBe(true)
    expect(requiresSignIn('/settings')).toBe(false)
  })

  it('마디 단위로 본다', () => {
    expect(requiresSignIn('/cashbook/trades')).toBe(true)
    expect(requiresSignIn('/todays')).toBe(false)
    expect(requiresSignIn('/profitable')).toBe(false)
  })
})

describe('webAccessOf', () => {
  it('복원 전에는 모른다', () => {
    expect(webAccessOf(false, 'ready')).toBe('unknown')
  })

  it('진입 단계로 비로그인 · 온보딩 · 로그인을 가른다', () => {
    expect(webAccessOf(true, 'signIn')).toBe('signedOut')
    expect(webAccessOf(true, 'characterSetup')).toBe('onboarding')
    expect(webAccessOf(true, 'mvpGrade')).toBe('onboarding')
    expect(webAccessOf(true, 'ready')).toBe('ready')
  })
})

describe('guardRoute', () => {
  // 복원 전에 보내면 로그인한 사람도 새로 열 때마다 비로그인 홈을 거친다.
  it('복원 전에는 어디로도 보내지 않는다', () => {
    for (const path of ['/', '/today', '/boss', '/utility']) expect(guardRoute(path, 'unknown')).toBeNull()
  })

  it('비로그인이 로그인해야 쓰는 주소를 열면 비로그인 홈으로 보내고 로그인 창을 연다', () => {
    expect(guardRoute('/boss', 'signedOut')).toEqual({ to: '/', openSignIn: true })
    expect(guardRoute('/today', 'signedOut')).toEqual({ to: '/', openSignIn: true })
  })

  it('비로그인은 비로그인 홈과 로그인 없이 쓰는 주소에 머문다', () => {
    for (const path of ['/', ...OPEN_PATHS]) expect(guardRoute(path, 'signedOut')).toBeNull()
  })

  it('로그인한 사람이 비로그인 홈을 열면 today 로 보낸다', () => {
    expect(guardRoute('/', 'ready')).toEqual({ to: '/today', openSignIn: false })
    for (const path of ['/today', ...LOCKED_PATHS, ...OPEN_PATHS]) expect(guardRoute(path, 'ready')).toBeNull()
  })

  // 온보딩 창은 비로그인 홈 위에 선다. 다른 페이지 위에 세우면 그 페이지가 끝내지 않은 온보딩의 값을 읽는다.
  it('온보딩 중에는 비로그인 홈으로 보내고 로그인 창은 열지 않는다', () => {
    for (const path of ['/today', '/utility', ...LOCKED_PATHS]) expect(guardRoute(path, 'onboarding')).toEqual({ to: '/', openSignIn: false })
    expect(guardRoute('/', 'onboarding')).toBeNull()
  })

  // 넥슨 로그인을 마무리하는 페이지는 스스로 갈 곳을 정한다. 막기가 먼저 보내면 세션을 받기 전에 페이지를 떠난다.
  it('넥슨 로그인 마무리 페이지는 누구든 보내지 않는다', () => {
    for (const access of ['signedOut', 'onboarding', 'ready'] as const) expect(guardRoute('/auth/nexon', access)).toBeNull()
  })
})
