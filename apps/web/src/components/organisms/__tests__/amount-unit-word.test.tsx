/**
 * @jest-environment jsdom
 */
// 금액 칸의 만 · 억 글자. 웹은 칸에서 바로 쳐서, 금액 판에서 만 · 억을 고르면 칸이 그 단위의 수(`34.74`)를 받는다. 줄 끝 글자만 `메소` 로 두면
// `34.74 메소` 로 읽혀서, 그동안 칸의 숫자 뒤에 고른 단위를 숫자와 같은 글자로 세운다. 칸을 떠나면 값이 메소로 돌아가 글자도 걷힌다.
import { __resetMesoUnitsForTest } from '@maple-routine/core/features/input-card/meso-unit'
import { __resetStoragePortsForTest, setPreferencesPort } from '@maple-routine/core/storage/ports'
import { act, useState } from 'react'
import { createRoot, type Root } from 'react-dom/client'

import { AmountRow } from '../CashbookFields'

let container: HTMLDivElement
let root: Root

beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  // 단위를 고르면 칸마다 기억해 저장한다. 시험에서는 메모리에 둔다.
  const stored = new Map<string, string>()
  setPreferencesPort({
    get: async (key) => stored.get(key) ?? null,
    set: async (key, value) => void stored.set(key, value),
    remove: async (key) => void stored.delete(key),
    keys: async () => [...stored.keys()],
  })
  __resetMesoUnitsForTest()
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
  __resetStoragePortsForTest()
})

function SaleAmountHarness() {
  const [value, setValue] = useState('3474000000')
  return <AmountRow label="판매 대금" value={value} onChange={setValue} unitWord="메소" reading unitKey="itemSale" chips={[]} />
}

function field(): HTMLInputElement {
  const input = container.querySelector<HTMLInputElement>('input[aria-label="판매 대금"]')
  if (input === null) throw new Error('판매 대금 칸이 없다')
  return input
}

/** 칸 뒤로 줄 끝까지 선 글자 */
function after(input: HTMLInputElement): HTMLElement[] {
  const rest: HTMLElement[] = []
  for (let next = input.nextElementSibling; next !== null; next = next.nextElementSibling) {
    if (next instanceof HTMLElement && next.tagName === 'SPAN') rest.push(next)
  }
  return rest
}

function pickUnit(label: string): void {
  const option = [...container.querySelectorAll<HTMLButtonElement>('[aria-label="금액 단위"] [role="radio"]')].find((each) => each.textContent === label)
  if (option === undefined) throw new Error(`금액 단위 ${label} 가 없다`)
  act(() => option.click())
}

describe('금액 칸의 만 · 억 글자', () => {
  it('만 · 억을 고르고 치는 동안 칸의 숫자 뒤에 그 단위를 숫자와 같은 글자로 세우고, 줄 끝은 메소다', () => {
    act(() => root.render(<SaleAmountHarness />))
    const input = field()
    act(() => input.focus())

    pickUnit('억')
    expect(input.value).toBe('34.74')
    const [eok, meso] = after(input)
    expect(eok?.textContent).toBe('억')
    expect(meso?.textContent).toBe('메소')
    // 몇 억인지는 숫자와 함께 읽어야 해서, 흐린 단위 글자가 아니라 칸 숫자와 같은 크기 · 두께 · 색이다.
    for (const name of ['text-sm', 'font-bold', 'text-text']) {
      expect(input.className.split(' ')).toContain(name)
      expect(eok?.className.split(' ')).toContain(name)
    }

    pickUnit('만')
    expect(input.value).toBe('347,400')
    expect(after(input).map((each) => each.textContent)).toEqual(['만', '메소'])
  })

  it('기본을 고르거나 칸을 떠나면 만 · 억 글자가 없다', () => {
    act(() => root.render(<SaleAmountHarness />))
    const input = field()
    act(() => input.focus())

    pickUnit('억')
    pickUnit('기본')
    expect(input.value).toBe('3,474,000,000')
    expect(after(input).map((each) => each.textContent)).toEqual(['메소'])

    // 칸을 떠나면 값이 메소로 돌아간다. 고른 단위는 다음에 들어올 때를 위해 남는다.
    pickUnit('억')
    act(() => input.blur())
    expect(input.value).toBe('3,474,000,000')
    expect(after(input).map((each) => each.textContent)).toEqual(['메소'])

    act(() => input.focus())
    expect(input.value).toBe('34.74')
    expect(after(input).map((each) => each.textContent)).toEqual(['억', '메소'])
  })
})
