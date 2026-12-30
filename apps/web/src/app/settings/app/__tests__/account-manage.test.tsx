/**
 * @jest-environment jsdom
 */
/**
 * 웹 계정 관리 창의 차례. 맡긴 요청으로 처음 설 창, 창을 닫으면 돌아갈 창, 다른 페이지의 창이 맡긴 요청으로 설정 페이지로 옮기는 셸
 * 부품, 계정 목록 위에 뜨는 튜토리얼을 본다.
 */
import { useAccountManageOpenStore } from '@maple-routine/core/features/account-manage/open-request'
import { useAccountManageStore } from '@maple-routine/core/features/account-manage/store'
import { __resetTutorialForTest } from '@maple-routine/core/features/tutorial/store'
import { installNoopNativePorts } from '@maple-routine/core/native/__tests__/fake-native-ports'
import { installFakePreferences } from '@maple-routine/core/storage/__tests__/fake-preferences'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'

import { TutorialHost } from '../../../tutorial/tutorial-host'
import { AccountManageHost, firstAccountManageStep, previousAccountManageStep, stepAfterRemove, type AccountManageStep } from '../account-manage-host'
import { AccountManageRequestRoute } from '../account-request-route'

const push = jest.fn()
let pathname = '/today'

jest.mock('next/navigation', () => ({
  usePathname: () => pathname,
  useRouter: () => ({ push }),
}))

jest.mock('@maple-routine/core/features/tutorial/use-tutorial-figure', () => ({ useTutorialFigure: () => null }))

describe('계정 관리 창의 차례', () => {
  it('맡긴 요청으로 처음 설 창은 계정이 정해지면 계정 설정, 키 입력까지 맡기면 그 키 입력이다', () => {
    expect(firstAccountManageStep(null)).toEqual({ kind: 'list' })
    expect(firstAccountManageStep({ accountKey: null, openKeySheet: false })).toEqual({ kind: 'list' })
    expect(firstAccountManageStep({ accountKey: 'n2', openKeySheet: false })).toEqual({ kind: 'detail', accountKey: 'n2' })
    expect(firstAccountManageStep({ accountKey: 'n2', openKeySheet: true })).toEqual({ kind: 'change', accountKey: 'n2' })
  })

  // 키 추가는 목록의 일이고 키 변경 · 삭제는 계정 설정의 일이라, 닫으면 그 일을 연 창으로 돌아간다.
  it('키 추가는 목록으로, 키 변경 · 키 삭제 확인은 그 계정의 설정으로, 계정 설정은 목록으로 돌아가고 목록을 닫으면 끝이다', () => {
    const back = (step: AccountManageStep) => previousAccountManageStep(step)

    expect(back({ kind: 'add' })).toEqual({ kind: 'list' })
    expect(back({ kind: 'change', accountKey: 'n2' })).toEqual({ kind: 'detail', accountKey: 'n2' })
    expect(back({ kind: 'delete', accountKey: 'n2' })).toEqual({ kind: 'detail', accountKey: 'n2' })
    expect(back({ kind: 'detail', accountKey: 'n2' })).toEqual({ kind: 'list' })
    expect(back({ kind: 'list' })).toBeNull()
  })

  // 실패는 토스트로 알리고 묻는 창을 연 채로 둔다. 다른 기기 때문에 거절된 것은 다시 눌러도 같은 답이라 닫는다.
  it('키를 지우면 목록으로 가고, 실패하면 묻는 창에 남고, 다른 기기 때문에 거절되면 그 계정의 설정으로 돌아간다', () => {
    const asking: AccountManageStep = { kind: 'delete', accountKey: 'n2' }

    expect(stepAfterRemove('removed', asking)).toEqual({ kind: 'list' })
    expect(stepAfterRemove('failed', asking)).toBe(asking)
    expect(stepAfterRemove('rejected', asking)).toEqual({ kind: 'detail', accountKey: 'n2' })
  })
})

describe('계정 관리를 맡기면 설정으로 옮기는 셸 부품', () => {
  let host: HTMLDivElement
  let root: Root

  const render = () => act(() => root.render(<AccountManageRequestRoute />))

  beforeAll(() => {
    ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  })

  beforeEach(() => {
    push.mockClear()
    pathname = '/today'
    useAccountManageOpenStore.getState().clear()
    host = document.createElement('div')
    document.body.appendChild(host)
    root = createRoot(host)
  })

  afterEach(() => {
    act(() => root.unmount())
    host.remove()
  })

  it('다른 페이지에서 맡기면 설정 페이지로 한 번만 옮긴다', () => {
    render()
    act(() => useAccountManageOpenStore.getState().open({ accountKey: 'n2', openKeySheet: true }))
    render()

    expect(push).toHaveBeenCalledTimes(1)
    expect(push).toHaveBeenCalledWith('/settings/app')
  })

  it('설정 페이지에서 맡기면 옮기지 않는다. 설정 페이지가 맡긴 것을 보고 창을 세운다', () => {
    pathname = '/settings/app'
    render()
    act(() => useAccountManageOpenStore.getState().open({ accountKey: null, openKeySheet: false }))

    expect(push).not.toHaveBeenCalled()
    expect(useAccountManageOpenStore.getState().request).not.toBeNull()
  })

  // 남기면 뒤로 가기로 떠난 페이지에서 다시 설정으로 끌려가거나, 나중에 설정을 열 때 창이 다시 선다.
  it('설정 페이지에 닿은 뒤 창을 닫지 않고 떠나면 맡긴 것을 비운다', () => {
    render()
    act(() => useAccountManageOpenStore.getState().open({ accountKey: 'n2', openKeySheet: false }))
    pathname = '/settings/app'
    render()
    pathname = '/today'
    render()

    expect(push).toHaveBeenCalledTimes(1)
    expect(useAccountManageOpenStore.getState().request).toBeNull()
  })
})

describe('계정 목록 위의 튜토리얼', () => {
  let host: HTMLDivElement
  let root: Root

  beforeEach(() => {
    installFakePreferences()
    installNoopNativePorts()
    __resetTutorialForTest()
    useAccountManageStore.setState({ view: null, load: async () => {} })
    host = document.createElement('div')
    document.body.appendChild(host)
    root = createRoot(host)
  })

  afterEach(() => {
    act(() => root.unmount())
    host.remove()
  })

  const asking = () => document.querySelector('[data-tutorial-ask]')

  // 목록이 창이라, 다른 창처럼 튜토리얼을 감추면 이 튜토리얼은 뜰 수 없다.
  it('목록을 읽은 뒤에 목록 창을 연 채로 뜬다', async () => {
    await act(async () =>
      root.render(
        <>
          <AccountManageHost request={null} onOpenCharacters={() => {}} onClose={() => {}} />
          <TutorialHost />
        </>,
      ),
    )
    expect(asking()).toBeNull()

    await act(async () => useAccountManageStore.setState({ view: { hasLogin: true, accounts: [], canAdd: true, hasKeylessSubAccount: false } }))
    expect(asking()?.textContent).toContain('계정 관리')
    expect(document.querySelectorAll('[role="dialog"]')).toHaveLength(2)
  })
})
