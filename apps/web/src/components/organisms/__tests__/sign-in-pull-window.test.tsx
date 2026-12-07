/**
 * @jest-environment jsdom
 */
/**
 * 로그인 뒤 기록 받기 창. 무엇을 그릴지는 core 진행 상태가 정한다(core `sign-in-pull-progress.spec`). 여기서는 앱 `SignInPullLock` 과
 * 같은 줄 · 막대를 웹 창으로 그리는지, 전체를 알기 전에는 숫자 자리를 비우는지, 받다가 멈추면 다시 시도와 X 가 서는지 본다.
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

  // 넥슨에서 돌아오면 바로 선다. 무엇을 받을지 세기 전이라 숫자 자리는 `-` 다. `0 / 0` 은 다 받은 것처럼 읽힌다.
  it('넥슨 로그인을 확인하는 동안 첫 줄이 돌고 기록 묶음 넷은 대기이며 숫자 자리가 비어 있다', () => {
    beginSignInPull('nexon')
    render()

    expect(text()).toContain('기록을 받고 있어요')
    expect(text()).toContain('다 받으면 창이 닫혀요')
    expect(rows()).toEqual([
      ['넥슨 로그인 확인', 'run'],
      ['설정 · 캐릭터 · 스케줄대기', 'wait'],
      ['보스 수익대기', 'wait'],
      ['가계부 · 인벤토리대기', 'wait'],
      ['강화 기록대기', 'wait'],
    ])
    expect(text()).toContain('- / -')
    expect(button('닫기')).toBeUndefined()
  })

  it('받는 동안 묶음마다 받은 줄과 전체 줄, 막대 아래에 네 묶음을 더한 건수와 내린 퍼센트를 보인다', () => {
    beginSignInPull('key')
    signInPullReporter.page({
      delivered: { trackedCharacters: 86, bossProfitEntries: 612, cashbookEntries: 214 },
      remaining: { trackedCharacters: 86, bossProfitEntries: 612, cashbookEntries: 388, enhancementTotals: 226 },
    })
    render()

    expect(rows()).toEqual([
      ['API 키 확인', 'done'],
      ['설정 · 캐릭터 · 스케줄86건', 'done'],
      ['보스 수익612건', 'done'],
      ['가계부 · 인벤토리214 / 388건', 'run'],
      ['강화 기록대기', 'wait'],
    ])
    expect(text()).toContain('912 / 1,312건')
    // 912 / 1,312 는 69.5% 다. 다 받기 전에 100 이 되지 않게 내리는 앱과 같은 값이다.
    expect(text()).toContain('69%')
    expect((host.querySelector('[role="progressbar"] > div') as HTMLElement).style.width).toBe('69%')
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
