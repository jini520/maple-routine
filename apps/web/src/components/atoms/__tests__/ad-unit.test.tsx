/**
 * @jest-environment jsdom
 */
/** AdSense 광고 단위 하나. 크기를 못박은 `ins` 를 그리고, 붙을 때 광고를 한 번만 요청하는지 본다 */
import { act, StrictMode } from 'react'
import { createRoot, type Root } from 'react-dom/client'

import { AdUnit } from '../AdUnit'

let host: HTMLDivElement
let root: Root

beforeAll(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
})

beforeEach(() => {
  delete window.adsbygoogle
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})

afterEach(() => {
  act(() => root.unmount())
  host.remove()
})

const ins = () => host.querySelector('ins')!

describe('AdUnit', () => {
  it('게시자 ID · 광고 단위 ID 와 못박은 크기로 광고 자리를 그린다', () => {
    act(() => root.render(<AdUnit client="ca-pub-1234567890123456" slot="1111111111" width={970} height={90} test={false} />))

    expect(ins().className).toBe('adsbygoogle')
    expect(ins().dataset.adClient).toBe('ca-pub-1234567890123456')
    expect(ins().dataset.adSlot).toBe('1111111111')
    expect([ins().style.display, ins().style.width, ins().style.height]).toEqual(['inline-block', '970px', '90px'])
    expect(ins().dataset.adtest).toBeUndefined()
  })

  it('테스트 광고면 테스트 광고만 받도록 표시한다', () => {
    act(() => root.render(<AdUnit client="ca-pub-1234567890123456" slot="1111111111" width={300} height={600} test />))

    expect(ins().dataset.adtest).toBe('on')
  })

  // 개발 서버의 StrictMode 는 효과를 두 번 돌린다. 두 번 요청하면 두 번째 요청이 채울 자리가 없어 오류를 남긴다
  it('붙을 때 광고를 한 번만 요청한다', () => {
    act(() =>
      root.render(
        <StrictMode>
          <AdUnit client="ca-pub-1234567890123456" slot="1111111111" width={300} height={600} test />
        </StrictMode>,
      ),
    )

    expect(window.adsbygoogle).toEqual([{}])
  })
})
