/**
 * @jest-environment jsdom
 */
/**
 * 로그인 뒤 기록 받기 창을 세우는 자리. 넥슨에서 돌아온 페이지가 새 로그인이면 처음부터 이 창을, 계정 관리의 연동과 그만둔 탭이면 마무리
 * 창을 세우는지 본다. core 가 받기를 시작하면 페이지는 창을 내려 셸의 `SignInPullHost` 하나만 남고, 다 받은 뒤에도 다시 세우지 않는다. 키
 * 로그인은 받는 동안 로그인 창을 내려 막이 두 겹이 되지 않는다.
 *
 * 돌아온 페이지는 처음 본 로그인을 모듈에 기억하므로, 테스트마다 모듈을 새로 읽고 React 도 그 판에서 꺼낸다.
 */
import type * as ReactModule from 'react'
import type * as ReactDomClient from 'react-dom/client'

import type * as Progress from '@maple-routine/core/features/server-sync/sign-in-pull-progress'

import type * as NexonReturn from '../nexon/nexon-return'
import type * as SignInHostModule from '../sign-in-host'

let mockFresh = false

jest.mock('../../../features/auth/nexon-redirect', () => ({
  isFreshSignInReturn: () => mockFresh,
  finishNexonReturn: () => new Promise(() => {}),
  startNexonRedirect: async () => {},
}))
jest.mock('../../../features/notices/NoticeFeedProvider', () => ({ useNoticeFeed: () => null }))
jest.mock('../../site-notice-modals', () => ({ useNoticeModal: () => ({ openDetail: () => {}, openList: () => {} }) }))
jest.mock('../../web-shell', () => ({ useWebSession: () => ({ access: 'unknown', openSignIn: () => {} }) }))
jest.mock('../../../components/templates/LandingBody', () => ({ LandingBody: () => null }))
jest.mock('@maple-routine/core/features/auth/saved-key', () => ({ loadSavedApiKey: async () => null }))
jest.mock('@maple-routine/core/features/faq/use-faq-sheet', () => ({ useFaqSheet: () => null }))
jest.mock('next/navigation', () => ({ useRouter: () => ({ replace: () => {} }), usePathname: () => '/' }))

describe('로그인 뒤 기록 받기 창을 세우는 자리', () => {
  let host: HTMLDivElement
  let react: typeof ReactModule
  let root: ReactDomClient.Root
  let progress: typeof Progress

  const dialogs = () => [...host.querySelectorAll('[role="dialog"]')].map((one) => one.getAttribute('aria-label'))
  const act = (work: () => void) => react.act(work)

  beforeAll(() => {
    ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  })

  beforeEach(() => {
    jest.resetModules()
    react = jest.requireActual<typeof ReactModule>('react')
    progress = jest.requireActual<typeof Progress>('@maple-routine/core/features/server-sync/sign-in-pull-progress')
    host = document.createElement('div')
    document.body.append(host)
    root = jest.requireActual<typeof ReactDomClient>('react-dom/client').createRoot(host)
  })

  afterEach(() => {
    act(() => root.unmount())
    host.remove()
  })

  const renderReturn = () => {
    const { NexonReturnPage } = jest.requireActual<typeof NexonReturn>('../nexon/nexon-return')
    act(() => root.render(react.createElement(NexonReturnPage)))
  }

  it('로그인 창의 새 넥슨 로그인은 돌아오자마자 기록 받기 창을 세우고, 받기가 시작하면 내린 뒤 다시 세우지 않는다', () => {
    mockFresh = true
    renderReturn()
    expect(dialogs()).toEqual(['기록을 받고 있어요'])

    act(() => progress.beginSignInPull('nexon'))
    expect(dialogs()).toEqual([])

    // 다 받고 상태를 걷은 뒤 주소를 옮기기 전에 확인 중 창이 다시 서면 뒤로 가는 것처럼 보인다.
    act(() => progress.endSignInPull())
    expect(dialogs()).toEqual([])
  })

  it('계정 관리의 넥슨 연동과 넥슨 화면에서 그만둔 탭은 넥슨 로그인 마무리 창을 세운다', () => {
    mockFresh = false
    renderReturn()
    expect(dialogs()).toEqual(['넥슨 로그인을 마무리하고 있어요'])
  })

  it('키 로그인이 기록을 받는 동안 로그인 창을 내리고, 받기가 끝나면 다시 그린다', async () => {
    const { SignInHost } = jest.requireActual<typeof SignInHostModule>('../sign-in-host')
    // 저장된 키를 읽는 일까지 기다린다.
    await react.act(async () => root.render(react.createElement(SignInHost, { onClose: () => {} })))
    expect(dialogs()).toEqual(['로그인'])

    act(() => progress.beginSignInPull('key'))
    expect(dialogs()).toEqual([])

    act(() => progress.endSignInPull())
    expect(dialogs()).toEqual(['로그인'])
  })
})
