/**
 * @jest-environment jsdom
 */
/** 게임 데이터 잠금 창의 배선. 브라우저가 저장소를 막았는지에 따라 문구와 `다시 시도` 가 하는 일이 갈리는지 본다. */
import { retryGameData } from '@maple-routine/core/features/game-data/sync'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'

import { GameDataFailedHost } from '../game-data-failed-host'

jest.mock('@maple-routine/core/features/game-data/sync', () => ({ retryGameData: jest.fn(() => Promise.resolve()) }))

const reload = jest.fn()

let host: HTMLDivElement
let root: Root

beforeAll(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
})

beforeEach(() => {
  jest.clearAllMocks()
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})

afterEach(() => {
  act(() => root.unmount())
  host.remove()
  jest.restoreAllMocks()
})

/** 크롬에서 모든 쿠키를 막은 것처럼, 읽기만 해도 던지는 `localStorage` */
function blockStorage(): void {
  jest.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
    throw new DOMException('Access is denied for this document.', 'SecurityError')
  })
}

/** 잠금 창을 그리고 창 안의 글을 돌려준다 */
function show(): string {
  act(() => root.render(<GameDataFailedHost reload={reload} />))
  return document.querySelector('[role="alert"]')?.textContent ?? ''
}

function pressRetry(): void {
  const button = [...document.querySelectorAll('button')].find((each) => each.textContent === '다시 시도')
  if (button === undefined) throw new Error('다시 시도 가 없다')
  act(() => button.click())
}

it('저장소가 열려 있으면 네트워크를 확인하라고 하고, 다시 시도는 게임 데이터를 다시 받는다', () => {
  expect(show()).toBe('게임 데이터를 받지 못했습니다네트워크 연결을 확인한 뒤 다시 시도해주세요.다시 시도')

  pressRetry()

  expect(retryGameData).toHaveBeenCalledTimes(1)
  expect(reload).not.toHaveBeenCalled()
})

// 이미 연 페이지는 쿠키를 허용해도 저장소가 막힌 채라, 다시 받으면 또 실패한다.
it('저장소가 막혀 있으면 쿠키를 허용하라고 하고, 다시 시도는 페이지를 새로 읽는다', () => {
  blockStorage()

  expect(show()).toBe('브라우저가 저장소를 막고 있습니다브라우저 설정에서 쿠키를 허용한 뒤 다시 열어주세요.다시 시도')
  expect(document.querySelector('[role="dialog"]')?.getAttribute('aria-label')).toBe('브라우저가 저장소를 막고 있습니다')

  pressRetry()

  expect(reload).toHaveBeenCalledTimes(1)
  expect(retryGameData).not.toHaveBeenCalled()
})
