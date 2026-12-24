/**
 * @jest-environment jsdom
 */
/**
 * 로그인 뒤 기록 받기 창. 무엇을 그릴지는 core 진행 상태가 정한다(core `sign-in-pull-progress.spec`). 여기서는 앱 `SignInPullLock` 과
 * 같은 두 줄을 웹 창으로 그리는지, 받다가 멈추면 다시 시도와 X 가 서는지 본다.
 */
import {
  beginSignInPull,
  endSignInPull,
  signInPullReporter,
  useSignInPullStore,
} from '@maple-routine/core/features/server-sync/sign-in-pull-progress'
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'

import { SignInPullWindow } from '../SignInPullWindow'

describe('SignInPullWindow', () => {
  let host: HTMLDivElement
  let root: Root
  const onRetry = jest.fn()
  const onClose = jest.fn()

  const render = () =>
    act(() => root.render(createElement(SignInPullWindow, { state: useSignInPullStore.getState(), onRetry, onClose })))
  const text = () => host.textContent ?? ''
  const rows = () => [...host.querySelectorAll('[data-state]')].map((row) => [row.textContent, row.getAttribute('data-state')])
  const button = (name: string) =>
    [...host.querySelectorAll('button')].find((one) => one.getAttribute('aria-label') === name || one.textContent === name)

  beforeAll(() => {
    ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  })

  beforeEach(() => {
    jest.clearAllMocks()
    host = document.createElement('div')
    document.body.append(host)
    root = createRoot(host)
  })

  afterEach(() => {
    act(() => root.unmount())
    host.remove()
    endSignInPull()
  })

  // 받는 양이 한 번의 응답에 들어 건수와 막대를 보일 시간이 없다.
  it('넥슨 로그인을 확인하는 동안 첫 줄이 돌고 받기는 대기이며, 받기를 시작하면 받기 줄이 돈다. 막대는 없다', () => {
    beginSignInPull('nexon')
    render()

    expect(text()).toContain('기록을 받고 있어요')
    expect(text()).toContain('다 받으면 창이 닫혀요')
    expect(rows()).toEqual([
      ['넥슨 로그인 확인', 'run'],
      ['설정 · 캐릭터 · 스케줄대기', 'wait'],
    ])

    signInPullReporter.pulling()
    render()

    expect(rows()).toEqual([
      ['넥슨 로그인 확인', 'done'],
      ['설정 · 캐릭터 · 스케줄', 'run'],
    ])
    expect(host.querySelector('[role="progressbar"]')).toBeNull()
    expect(button('닫기')).toBeUndefined()
  })

  // 닫으면 받은 데까지로 페이지를 연다. 남은 기록은 평소의 동기화가 받는다.
  it('받다가 멈추면 실패 패널로 바뀌고, 다시 시도와 X 가 고름을 넘긴다', () => {
    beginSignInPull('nexon')
    signInPullReporter.pulling()
    void signInPullReporter.failed()
    render()

    expect(text()).toContain('기록을 받지 못했습니다')
    expect(text()).toContain('네트워크 연결을 확인한 뒤 다시 시도해주세요. 닫으면 페이지를 열고 뒤에서 이어 받습니다.')
    act(() => button('다시 시도')?.click())
    act(() => button('닫기')?.click())

    expect(onRetry).toHaveBeenCalledTimes(1)
    expect(onClose).toHaveBeenCalledTimes(1)
  })
})
