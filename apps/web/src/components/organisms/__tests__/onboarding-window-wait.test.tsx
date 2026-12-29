/**
 * @jest-environment jsdom
 */
// 웹 처음 설정 창의 뒤로. 주 버튼의 저장이 서버 답을 기다리는 동안에는 앞 단계로 돌아가지 않는다. 돌아가면 끝난 저장이 돌아간 단계를
// 넘기거나 창을 내린다.
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'

import { OnboardingWindow } from '../OnboardingWindow'

let host: HTMLDivElement
let root: Root

beforeAll(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  window.matchMedia = (() => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} })) as unknown as typeof window.matchMedia
})
beforeEach(() => {
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})
afterEach(() => {
  act(() => root.unmount())
  host.remove()
})

async function pressBack(busy: boolean): Promise<jest.Mock> {
  const onBack = jest.fn()
  await act(async () =>
    root.render(
      <OnboardingWindow title="캐릭터 설정" description="설명" onBack={onBack} onOpenFaq={null} action={{ label: '시작하기', onClick: () => undefined, busy }}>
        <div />
      </OnboardingWindow>,
    ),
  )
  await act(async () => document.body.querySelector<HTMLButtonElement>('button[aria-label="뒤로"]')!.click())
  return onBack
}

it('저장을 기다리는 동안에는 뒤로를 눌러도 돌아가지 않는다', async () => {
  expect(await pressBack(true)).not.toHaveBeenCalled()
})

it('기다리지 않을 때는 뒤로가 앞 단계로 돌아간다', async () => {
  expect(await pressBack(false)).toHaveBeenCalledTimes(1)
})
