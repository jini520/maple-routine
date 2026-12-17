/**
 * @jest-environment jsdom
 */
// 가운데 창의 바탕. 창이 하나라도 열려 있는 동안 문서에 잠금 속성과 사라질 스크롤 막대의 폭이 걸려 있는지 본다. 창 위에 창을 연 동안 먼저
// 연 창을 닫아도 뒤 페이지가 다시 굴러가면 안 되고, 막대가 이미 사라진 뒤에 연 창이 폭을 0 으로 다시 재면 본문이 옆으로 움직인다.
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'

import { MODAL_OPEN_ATTRIBUTE, ModalFrame, SCROLLBAR_GAP_PROPERTY } from '../ModalFrame'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

/** 스크롤 막대를 뺀 문서 폭. jsdom 은 늘 0 이라 창 폭(`innerWidth` 1024)에서 막대 폭을 빼 둔다 */
let clientWidth = 1024

function open(label: string): Root {
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  act(() => {
    root.render(
      <ModalFrame width={400} label={label}>
        {label}
      </ModalFrame>,
    )
  })
  return root
}

function close(root: Root): void {
  act(() => root.unmount())
}

const page = () => ({
  locked: document.documentElement.hasAttribute(MODAL_OPEN_ATTRIBUTE),
  gap: document.documentElement.style.getPropertyValue(SCROLLBAR_GAP_PROPERTY),
})

describe('가운데 창의 바탕', () => {
  beforeAll(() => {
    Object.defineProperty(document.documentElement, 'clientWidth', { configurable: true, get: () => clientWidth })
  })

  afterEach(() => {
    document.body.replaceChildren()
  })

  it('창을 열면 문서에 잠금 속성과 스크롤 막대의 폭이 걸리고, 닫으면 둘 다 걷힌다', () => {
    clientWidth = 1009
    expect(page()).toEqual({ locked: false, gap: '' })
    const frame = open('창')
    expect(page()).toEqual({ locked: true, gap: '15px' })
    close(frame)
    expect(page()).toEqual({ locked: false, gap: '' })
  })

  it.each([
    ['위 창부터', [1, 0]],
    ['먼저 연 창부터', [0, 1]],
  ])('창 위에 창을 열면 %s 닫아도 마지막 창을 닫을 때까지 잠금과 처음 잰 막대 폭이 남는다', (_, order) => {
    clientWidth = 1009
    const lower = open('아래 창')
    clientWidth = 1024
    const frames = [lower, open('위 창')]
    expect(page()).toEqual({ locked: true, gap: '15px' })
    close(frames[order[0]])
    expect(page()).toEqual({ locked: true, gap: '15px' })
    close(frames[order[1]])
    expect(page()).toEqual({ locked: false, gap: '' })
  })
})
