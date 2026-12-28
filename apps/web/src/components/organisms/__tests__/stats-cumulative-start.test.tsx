/**
 * @jest-environment jsdom
 */
/**
 * 웹 누적 순수익 카드의 시작 날짜 고르기. 달력의 `확인` 이 저장을 기다리고, 서버가 받지 않으면 달력을 연 채로 두는지 본다.
 */
import { ManualSaveError } from '@maple-routine/core/features/manual-save/run'
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'

import { StatsCumulativeCard } from '../StatsCumulativeCard'

let host: HTMLDivElement
let root: Root

const button = (label: string): HTMLButtonElement => {
  const found = [...document.querySelectorAll('button')].find((each) => each.getAttribute('aria-label') === label || each.textContent === label)
  if (found === undefined) throw new Error(`${label} 단추가 없다`)
  return found
}
// 저장의 답은 누른 뒤에 온다. 그 뒤의 갱신까지 `act` 안에서 끝낸다.
const click = (label: string) => act(async () => button(label).click())
const calendar = (): Element | null => document.querySelector('[role="dialog"][aria-label="날짜 고르기"]')

async function pick(onChangeStart: (next: string) => void | Promise<void>): Promise<void> {
  await act(() =>
    root.render(
      createElement(StatsCumulativeCard, {
        days: {},
        cycle: 'weekly',
        periodKey: '2026-09-24',
        startDateKey: '2026-09-18',
        earliest: '2026-04-24',
        latest: '2026-09-29',
        onChangeStart,
      }),
    ),
  )
  await click('누적 시작 날짜 고르기')
  await click('2026-09-10')
  await click('확인')
}

beforeAll(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  globalThis.ResizeObserver ??= class {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  } as unknown as typeof ResizeObserver
})

beforeEach(() => {
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})

afterEach(() => {
  act(() => root.unmount())
  host.remove()
})

it('달력의 `확인` 은 저장을 기다리는 동안 스피너를 그리고 눌리지 않으며, 받은 뒤에 달력을 닫는다', async () => {
  let received: () => void = () => undefined
  const onChangeStart = jest.fn(() => new Promise<void>((resolve) => (received = resolve)))

  await pick(onChangeStart)

  expect(onChangeStart).toHaveBeenCalledWith('2026-09-10')
  expect(button('확인').getAttribute('aria-busy')).toBe('true')
  expect(button('확인').disabled).toBe(true)
  expect(calendar()).not.toBeNull()

  await act(async () => received())

  expect(calendar()).toBeNull()
})

// 날짜 단추는 달력을 여닫는다. 기다리는 동안 닫으면 실패했을 때 고른 날이 사라진다.
it('저장을 기다리는 동안에는 날짜 단추를 눌러도 달력이 닫히지 않는다', async () => {
  await pick(jest.fn(() => new Promise<void>(() => undefined)))

  await click('누적 시작 날짜 고르기')

  expect(calendar()).not.toBeNull()
})

// 닫으면 실패 문구가 무엇에 대한 것인지 알 수 없다.
it('서버가 받지 않으면 달력을 연 채로 두고 다시 누를 수 있다', async () => {
  await pick(jest.fn().mockRejectedValue(new ManualSaveError('failed')))

  expect(calendar()).not.toBeNull()
  expect(button('확인').disabled).toBe(false)
})

// 다시 눌러도 같은 답이다.
it('다른 기기 때문에 거절되면 달력을 닫는다', async () => {
  await pick(jest.fn().mockRejectedValue(new ManualSaveError('rejected', 'duplicate_record')))

  expect(calendar()).toBeNull()
})
