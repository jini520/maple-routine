/**
 * @jest-environment jsdom
 */
/** 메이플 ID 이름 칸의 16바이트 상한. 한글 조합 중에는 자르지 않고 조합이 끝난 글자를 자르는지 본다. */
import { act, useState } from 'react'
import { createRoot, type Root } from 'react-dom/client'

import { MapleIdNameField } from '../MapleIdNameField'

let host: HTMLDivElement
let root: Root
let seen: string[]

function Harness({ initial }: { readonly initial: string }) {
  const [value, setValue] = useState(initial)
  return (
    <MapleIdNameField
      label="이름"
      representative={null}
      value={value}
      placeholder="메이플ID-4f1c08ab"
      maxBytes={16}
      onChange={(next) => {
        seen.push(next)
        setValue(next)
      }}
    />
  )
}

/** 브라우저가 칸의 글자를 바꾸고 `input` 을 내는 것과 같이 한다. React 는 값의 setter 를 가로채서 원형의 setter 로 넣어야 바뀐 것으로 본다 */
function typeInto(input: HTMLInputElement, text: string): void {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, text)
  input.dispatchEvent(new Event('input', { bubbles: true }))
}

function input(): HTMLInputElement {
  return host.querySelector('input')!
}

beforeAll(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
})

beforeEach(() => {
  seen = []
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})

afterEach(() => {
  act(() => root.unmount())
  host.remove()
})

describe('MapleIdNameField', () => {
  it('조합하지 않는 입력은 16바이트를 넘는 글자를 받지 않는다', () => {
    act(() => root.render(<Harness initial="가나다라마바사" />))

    act(() => typeInto(input(), '가나다라마바사아자'))

    expect(seen.at(-1)).toBe('가나다라마바사아')
    expect(input().value).toBe('가나다라마바사아')
  })

  it('조합하는 동안에는 자르지 않고, 조합이 끝나면 조합 전의 값에 견줘 넘는 글자를 뗀다', () => {
    act(() => root.render(<Harness initial="가나다라마바사아" />))

    act(() => {
      input().dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }))
    })
    act(() => typeInto(input(), '가나다라마바사아ㅈ'))
    expect(seen.at(-1)).toBe('가나다라마바사아ㅈ')

    act(() => typeInto(input(), '가나다라마바사아자'))
    act(() => {
      input().dispatchEvent(new CompositionEvent('compositionend', { bubbles: true, data: '자' }))
    })

    expect(seen.at(-1)).toBe('가나다라마바사아')
    expect(input().value).toBe('가나다라마바사아')
  })

  it('지우기는 상한과 상관없이 받는다', () => {
    act(() => root.render(<Harness initial="가나다라마바사아" />))

    act(() => typeInto(input(), '가나다'))

    expect(seen.at(-1)).toBe('가나다')
  })
})
