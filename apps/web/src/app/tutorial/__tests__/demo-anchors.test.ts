/** @jest-environment jsdom */
import { scrollerOf, seenSpanOf } from '../demo/demo-anchors'

/** jsdom 은 배치를 재지 않아 높이와 위치를 정해 준다 */
function measured(element: HTMLElement, { top, height, content = height }: { top: number; height: number; content?: number }): HTMLElement {
  Object.defineProperties(element, { clientHeight: { value: height }, scrollHeight: { value: content } })
  element.getBoundingClientRect = () => new DOMRect(0, top, 390, height)
  return element
}

function pageOf(html: string): HTMLElement {
  document.body.innerHTML = `<div id="page" style="overflow-y: auto">${html}</div>`
  return measured(document.getElementById('page')!, { top: 0, height: 800, content: 2000 })
}

beforeAll(() => {
  globalThis.DOMRect ??= class {
    constructor(
      readonly x: number,
      readonly y: number,
      readonly width: number,
      readonly height: number,
    ) {}
    get top() {
      return this.y
    }
    get bottom() {
      return this.y + this.height
    }
  } as unknown as typeof DOMRect
})

describe('밝힐 곳을 굴리는 스크롤 영역', () => {
  it('본문의 요소는 페이지를 굴린다', () => {
    const page = pageOf('<p id="target"></p>')
    expect(scrollerOf(document.getElementById('target')!)).toBe(page)
  })

  it('화면에 붙은 창 안의 요소는 뒤 페이지를 굴리지 않는다', () => {
    pageOf('<div style="position: fixed"><button id="target"></button></div>')
    expect(scrollerOf(document.getElementById('target')!)).toBeNull()
  })

  it('보이는 끝은 페이지의 끝이고, 바닥 고정 영역이 있으면 그 위까지다', () => {
    expect(seenSpanOf(pageOf(''))).toEqual({ top: 0, bottom: 800 })

    const page = pageOf('<div data-bottom-dock></div>')
    measured(page.querySelector<HTMLElement>('[data-bottom-dock]')!, { top: 700, height: 100 })
    expect(seenSpanOf(page)).toEqual({ top: 0, bottom: 700 })
  })
})
