/**
 * @jest-environment jsdom
 */
// 셸이 세우는 월드 이전 안내 창. 서버에 저장하는 `confirmWorldLeap` 만 갈아 끼운다. 그 저장이 남기는 것은 core 의 `save-routes.test.ts` 가 본다.
import type { WorldLeapNotice } from '@maple-routine/core/features/character-manage/world-leap'
import { useWorldLeapStore } from '@maple-routine/core/features/character-manage/world-leap-store'
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'

import { WorldLeapNoticeHost } from '../world-leap-notice-host'

jest.mock('@maple-routine/core/features/schedule-sync/save-tracked', () => ({ confirmWorldLeap: jest.fn() }))
const { confirmWorldLeap } = jest.requireMock('@maple-routine/core/features/schedule-sync/save-tracked') as { confirmWorldLeap: jest.Mock }

const 짚음: WorldLeapNotice = {
  kind: 'confirmed',
  from: { ocid: 'old', name: '지내우시', world: '챌린저스 2', worldKey: 'challengers_2', jobClass: '레테', level: 285, imageUrl: null },
  to: { ocid: 'new', name: '지내우시', world: '엘리시움', worldKey: 'elysium', jobClass: '레테', level: 285 },
}
const 둘째: WorldLeapNotice = {
  kind: 'confirmed',
  from: { ...짚음.from, ocid: 'old-2', name: '낟낟', world: '챌린저스4', worldKey: 'challengers_4' },
  to: { ...짚음.to, ocid: 'new-2', name: '낟낟', world: '스카니아', worldKey: 'scania' },
}

let host: HTMLDivElement
let root: Root

beforeAll(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
})
beforeEach(() => {
  confirmWorldLeap.mockReset().mockResolvedValue(undefined)
  act(() => useWorldLeapStore.getState().reset())
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})
afterEach(() => {
  act(() => root.unmount())
  host.remove()
})

function draw(...notices: readonly WorldLeapNotice[]): void {
  act(() => {
    useWorldLeapStore.setState({ notices })
    root.render(createElement(WorldLeapNoticeHost))
  })
}
const dialog = () => document.body.querySelector('[role="dialog"]')
function button(name: string): HTMLButtonElement {
  const found = [...document.body.querySelectorAll('button')].find((one) => one.getAttribute('aria-label') === name || one.textContent === name)
  if (found === undefined) throw new Error(`${name} 단추가 없다`)
  return found
}
const press = (name: string) => act(async () => button(name).click())

it('물을 캐릭터가 없으면 창이 서지 않는다', () => {
  draw()

  expect(dialog()).toBeNull()
})

it('1캐릭터면 옛 월드와 새 월드를 표 이름으로 적는다', () => {
  draw(짚음)

  expect(dialog()?.textContent).toContain('챌린저스2엘리시움')
  expect(button('변경')).toBeTruthy()
})

it('2캐릭터부터 캐릭터마다 이름과 두 월드를 적는다', () => {
  draw(짚음, 둘째)

  expect(dialog()?.textContent).toContain('지내우시챌린저스2엘리시움')
  expect(dialog()?.textContent).toContain('낟낟챌린저스4스카니아')
  expect(button('모두 변경')).toBeTruthy()
})

// 서버가 받기 전에는 바뀐 것이 없다. 그동안 닫히면 사용자는 바뀐 줄 안다.
it('주 버튼을 누르면 저장하고, 답을 기다리는 동안 닫을 수 없다', async () => {
  let release: () => void = () => undefined
  confirmWorldLeap.mockReturnValue(new Promise<void>((resolve) => (release = resolve)))
  draw(짚음)

  await press('변경')

  expect(confirmWorldLeap).toHaveBeenCalledTimes(1)
  expect(button('변경').getAttribute('aria-busy')).toBe('true')
  await act(async () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })))
  expect(dialog()).not.toBeNull()

  await act(async () => release())
  expect(button('변경').getAttribute('aria-busy')).toBe('false')
})

it('닫기 X 를 누르면 저장하지 않고 닫는다', async () => {
  draw(짚음, 둘째)

  await press('닫기')

  expect(dialog()).toBeNull()
  expect(confirmWorldLeap).not.toHaveBeenCalled()
})
