// 웹 넥슨 로그인의 두 끝. 시작한 탭만 짝을 들고 넥슨으로 가는지, 돌아온 페이지가 주소의 receipt 를 지우고 짝을 꺼내 한 번만 쓰는지,
// 넥슨 화면에서 그만둔 것 · 짝이 없는 것 · 끝난 로그인을 갈라 갈 곳을 정하는지 본다.
import { nexonPendingStore, type NexonPendingStore } from '../../../storage/nexon-sign-in'
import { useCharacterManageOpenStore } from '../../character-manage/open-request'
import { finishNexonReturn, isFreshSignInReturn, readNexonReturn, startNexonRedirect, type RedirectEnv } from '../nexon-redirect'

jest.mock('@maple-routine/core/features/auth/nexon-login', () => ({ startNexonSignIn: jest.fn() }))
jest.mock('@maple-routine/core/features/auth/store', () => {
  const finishNexonAccount = jest.fn()
  return { useAuthStore: { getState: () => ({ finishNexonAccount }) } }
})
jest.mock('@maple-routine/core/features/character-manage/open-after-link', () => ({ linkedMapleIdToOpen: jest.fn() }))
jest.mock('@maple-routine/core/features/toast/store', () => {
  const showError = jest.fn()
  return { useToastStore: { getState: () => ({ showError }) } }
})

const { startNexonSignIn } = jest.requireMock('@maple-routine/core/features/auth/nexon-login') as { startNexonSignIn: jest.Mock }
const { finishNexonAccount } = (
  jest.requireMock('@maple-routine/core/features/auth/store') as { useAuthStore: { getState: () => { finishNexonAccount: jest.Mock } } }
).useAuthStore.getState()
const { linkedMapleIdToOpen } = jest.requireMock('@maple-routine/core/features/character-manage/open-after-link') as { linkedMapleIdToOpen: jest.Mock }
const { showError } = (
  jest.requireMock('@maple-routine/core/features/toast/store') as { useToastStore: { getState: () => { showError: jest.Mock } } }
).useToastStore.getState()

/** 한 탭의 `sessionStorage` 대신 */
function tabPending(): NexonPendingStore {
  const values = new Map<string, string>()
  return nexonPendingStore(() => ({
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => void values.set(key, value),
    removeItem: (key) => void values.delete(key),
  }))
}

function env(href: string, pending = tabPending()): RedirectEnv & { readonly visited: string[]; readonly replaced: string[] } {
  const visited: string[] = []
  const replaced: string[] = []
  return { pending, href: () => href, assign: (url) => visited.push(url), replaceUrl: (url) => replaced.push(url), visited, replaced }
}

beforeEach(() => {
  jest.clearAllMocks()
  startNexonSignIn.mockResolvedValue({ authorizeUrl: 'https://auth.nexon.com/authorize?x=1', redeemKey: '열쇠' })
  finishNexonAccount.mockResolvedValue(true)
  linkedMapleIdToOpen.mockResolvedValue(null)
  useCharacterManageOpenStore.getState().clear()
})

describe('startNexonRedirect', () => {
  it('짝을 이 탭에 두고 탭을 넥슨으로 옮긴다', async () => {
    const start = env('https://mapleroutine.store/')

    expect(await startNexonRedirect({ fresh: true, returnTo: '/' }, start)).toBe(true)
    expect(start.visited).toEqual(['https://auth.nexon.com/authorize?x=1'])

    const back = readNexonReturn(env('https://mapleroutine.store/auth/nexon?receipt=영수증', start.pending))
    expect(back).toEqual({ kind: 'finish', redeemKey: '열쇠', receipt: '영수증', fresh: true, returnTo: '/' })
  })

  it('시작하지 못하면 탭을 옮기지 않고 앱과 같은 말을 한다', async () => {
    startNexonSignIn.mockResolvedValue(null)
    const start = env('https://mapleroutine.store/')

    expect(await startNexonRedirect({ fresh: true, returnTo: '/' }, start)).toBe(false)
    expect(start.visited).toEqual([])
    expect(showError).toHaveBeenCalledWith('넥슨 로그인에 실패했습니다')
  })
})

describe('readNexonReturn', () => {
  async function started(returnTo = '/today'): Promise<NexonPendingStore> {
    const start = env('https://mapleroutine.store/today')
    await startNexonRedirect({ fresh: false, returnTo }, start)
    return start.pending
  }

  // 방문 기록과 화면 공유에 receipt 가 남지 않게 한다.
  it('주소에서 receipt 를 지운다', async () => {
    const back = env('https://mapleroutine.store/auth/nexon?receipt=영수증', await started())

    readNexonReturn(back)

    expect(back.replaced).toEqual(['/auth/nexon'])
  })

  // 짝은 한 번만 쓴다. 남기면 새로 고침이 끝난 짝으로 다시 마무리한다.
  it('짝을 꺼내면 지운다', async () => {
    const pending = await started()
    readNexonReturn(env('https://mapleroutine.store/auth/nexon?receipt=영수증', pending))

    expect(readNexonReturn(env('https://mapleroutine.store/auth/nexon?receipt=영수증', pending))).toEqual({ kind: 'failed', returnTo: '/' })
  })

  it('receipt 없이 error_name 만 오면 넥슨 화면에서 그만둔 것이다', async () => {
    const back = env('https://mapleroutine.store/auth/nexon?error_name=access_denied', await started())

    expect(readNexonReturn(back)).toEqual({ kind: 'cancelled', returnTo: '/today' })
  })

  it('receipt 도 error_name 도 없으면 실패다', async () => {
    expect(readNexonReturn(env('https://mapleroutine.store/auth/nexon', await started()))).toEqual({ kind: 'failed', returnTo: '/today' })
  })

  // 다른 탭에서 연 `/auth/nexon` 이다. 넥슨을 거쳐 돌아온 탭만 세션을 받는다.
  it('이 탭에 짝이 없으면 실패다', () => {
    expect(readNexonReturn(env('https://mapleroutine.store/auth/nexon?receipt=영수증'))).toEqual({ kind: 'failed', returnTo: '/' })
  })

  it('다른 사이트의 주소로는 돌아가지 않는다', async () => {
    for (const returnTo of ['https://evil.example/', '//evil.example/', 'today']) {
      const back = env('https://mapleroutine.store/auth/nexon?receipt=영수증', await started(returnTo))
      expect(readNexonReturn(back)).toMatchObject({ returnTo: '/' })
    }
  })
})

// 돌아온 페이지가 첫 그림에서 로그인 뒤 기록 받기 창을 세울지 정한다. 그 창은 새 로그인이 세션을 받으러 갈 때만 맞는 말이다.
describe('isFreshSignInReturn', () => {
  async function started(fresh: boolean): Promise<NexonPendingStore> {
    const start = env('https://mapleroutine.store/')
    await startNexonRedirect({ fresh, returnTo: '/' }, start)
    return start.pending
  }

  it('새 로그인이 receipt 를 들고 돌아왔을 때만 참이고, 짝을 꺼내지 않아 마무리가 그 짝을 쓴다', async () => {
    const pending = await started(true)
    const back = env('https://mapleroutine.store/auth/nexon?receipt=영수증', pending)

    expect(isFreshSignInReturn(back)).toBe(true)
    expect(back.replaced).toEqual([])
    expect(readNexonReturn(back)).toMatchObject({ kind: 'finish', fresh: true })
  })

  it('연동 · 넥슨 화면에서 그만둠 · 짝이 없는 탭은 거짓이다', async () => {
    expect(isFreshSignInReturn(env('https://mapleroutine.store/auth/nexon?receipt=영수증', await started(false)))).toBe(false)
    expect(isFreshSignInReturn(env('https://mapleroutine.store/auth/nexon?error_name=access_denied', await started(true)))).toBe(false)
    expect(isFreshSignInReturn(env('https://mapleroutine.store/auth/nexon?receipt=영수증'))).toBe(false)
  })
})

describe('finishNexonReturn', () => {
  it('새 로그인은 마무리한 뒤 비로그인 홈으로 간다. 거기서 온보딩 창이나 today 로 나뉜다', async () => {
    const start = env('https://mapleroutine.store/')
    await startNexonRedirect({ fresh: true, returnTo: '/utility' }, start)

    const to = await finishNexonReturn(env('https://mapleroutine.store/auth/nexon?receipt=영수증', start.pending))

    expect(finishNexonAccount).toHaveBeenCalledWith('열쇠', '영수증', { fresh: true })
    expect(to).toBe('/')
  })

  it('연동은 마무리한 뒤 시작한 주소로 돌아간다', async () => {
    const start = env('https://mapleroutine.store/today')
    await startNexonRedirect({ fresh: false, returnTo: '/today' }, start)

    expect(await finishNexonReturn(env('https://mapleroutine.store/auth/nexon?receipt=영수증', start.pending))).toBe('/today')
  })

  // 메이플 ID 는 주소에 싣지 않고 스토어에 맡긴다. 주소는 방문 기록과 서버 로그에 남는다.
  it('연동한 계정에 고른 캐릭터가 없으면 그 메이플 ID 의 캐릭터 관리를 맡기고 설정으로 간다', async () => {
    linkedMapleIdToOpen.mockResolvedValue('메이플ID-2')
    const start = env('https://mapleroutine.store/settings/app')
    await startNexonRedirect({ fresh: false, returnTo: '/settings/app#accounts' }, start)

    expect(await finishNexonReturn(env('https://mapleroutine.store/auth/nexon?receipt=영수증', start.pending))).toBe('/settings/app')
    expect(useCharacterManageOpenStore.getState().mapleId).toBe('메이플ID-2')
  })

  it('마무리가 실패하면 시작한 주소로 돌아간다. 알림은 core 가 띄운다', async () => {
    finishNexonAccount.mockResolvedValue(false)
    const start = env('https://mapleroutine.store/utility')
    await startNexonRedirect({ fresh: true, returnTo: '/utility' }, start)

    expect(await finishNexonReturn(env('https://mapleroutine.store/auth/nexon?receipt=영수증', start.pending))).toBe('/utility')
    expect(showError).not.toHaveBeenCalled()
  })

  it('짝이 없으면 마무리하지 않고 실패를 알린다', async () => {
    expect(await finishNexonReturn(env('https://mapleroutine.store/auth/nexon?receipt=영수증'))).toBe('/')
    expect(finishNexonAccount).not.toHaveBeenCalled()
    expect(showError).toHaveBeenCalledWith('넥슨 로그인에 실패했습니다')
  })

  it('넥슨 화면에서 그만두면 아무 말 없이 돌아간다', async () => {
    const start = env('https://mapleroutine.store/')
    await startNexonRedirect({ fresh: true, returnTo: '/' }, start)

    expect(await finishNexonReturn(env('https://mapleroutine.store/auth/nexon?error_name=access_denied', start.pending))).toBe('/')
    expect(showError).not.toHaveBeenCalled()
    expect(finishNexonAccount).not.toHaveBeenCalled()
  })
})
