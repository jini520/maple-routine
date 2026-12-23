/**
 * @jest-environment jsdom
 */
/**
 * 위젯 제목 줄의 드롭다운. 버튼과 목록이 같은 폭이어야 한다(사용자 지정).
 *
 * jsdom 은 글자 폭을 재지 않아 폭을 숫자로 볼 수 없다. 그래서 폭을 정하는 배선을 본다. 버튼은 모든 이름을 목록 줄과 같은 글자로
 * 품어 가장 긴 이름의 목록 줄 폭으로 서고, 목록은 연 순간의 버튼 폭보다 좁아지지 않는다.
 */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'

import { WidgetSelect } from '../WidgetSelect'

const 이름들 = [
  { value: 'main', label: '주계정' },
  { value: 'sub', label: '부계정' },
  { value: 'default', label: '메이플ID-7f3c9a2e' },
] as const

let host: HTMLDivElement
let root: Root

beforeAll(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
})

beforeEach(async () => {
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  await act(async () => {
    root.render(<WidgetSelect label="공유 컨텐츠를 볼 메이플 ID" options={이름들} selected="main" onSelect={() => undefined} />)
  })
})

afterEach(() => {
  act(() => root.unmount())
  host.remove()
  jest.restoreAllMocks()
})

function 버튼(): HTMLButtonElement {
  return host.querySelector('button[aria-label="공유 컨텐츠를 볼 메이플 ID"]')!
}

/** 글자 폭을 정하는 클래스만 */
function 글자모양(element: Element): string[] {
  return [...element.classList].filter((name) => /^(text-(xs|sm|base|lg)|font-)/.test(name)).sort()
}

async function 열기(buttonWidth: number): Promise<void> {
  // jsdom 에는 `DOMRect` 가 없다.
  const rect = { left: 200, right: 200 + buttonWidth, top: 40, bottom: 65, width: buttonWidth, height: 25, x: 200, y: 40 }
  jest.spyOn(버튼(), 'getBoundingClientRect').mockReturnValue({ ...rect, toJSON: () => rect })
  await act(async () => {
    버튼().click()
  })
}

describe('WidgetSelect', () => {
  it('버튼이 모든 이름을 목록 줄과 같은 글자로 품어 가장 긴 이름의 목록 줄 폭(최소 100)으로 선다', async () => {
    await 열기(150)

    const sizer = 버튼().querySelector('[aria-hidden="true"]:not(svg)')!
    for (const { label } of 이름들) {
      const inButton = [...sizer.children].find((child) => child.textContent === label)!
      const inList = [...document.querySelectorAll('[role="option"]')].find((option) => option.textContent === label)!
      expect(글자모양(inButton)).toEqual(글자모양(inList))
    }
    // 이름이 짧아도 버튼이 이 아래로 줄지 않는다(사용자 지정).
    expect(버튼().classList).toContain('min-w-[100px]')
  })

  // 이름이 짧으면 목록이 제 폭으로는 100 보다 좁다. 버튼이 줄었을 때는 목록이 가장 긴 이름의 폭을 지킨다.
  it('목록이 연 순간의 버튼 폭보다 좁아지지 않는다', async () => {
    await 열기(133)

    expect((document.querySelector('[role="listbox"]') as HTMLElement).style.minWidth).toBe('133px')
  })

  // 폭을 재려고 품은 이름까지 읽으면 버튼 하나가 이름을 넷 읽는다.
  it('폭을 재려고 품은 이름은 화면 읽기 프로그램이 읽지 않는다', () => {
    const sizer = 버튼().querySelector('[aria-hidden="true"]:not(svg)')
    expect(sizer?.textContent).toBe(이름들.map((option) => option.label).join(''))
  })
})
