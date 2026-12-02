/**
 * @jest-environment jsdom
 */
/**
 * 움직이는 링크 커서. 시스템 커서가 숨은 자리 위에서만 그림이 서야 커서가 둘이 되거나 하나도 없는 자리가 생기지 않는다. jsdom 은 그림을
 * 받지 않아 `decode` 를 손으로 끝내고, 상속을 풀지 않아 커서는 마우스 밑 요소에 바로 적는다.
 */
import fs from 'node:fs'
import path from 'node:path'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'

import { LINK_CURSOR_ATTRIBUTE, LINK_CURSOR_FRAME, LINK_CURSOR_HOTSPOT, LINK_CURSOR_SRC, LinkCursor } from '../LinkCursor'

let host: HTMLDivElement
let root: Root
let mounted: boolean
let decode: { resolve: () => void; reject: (reason: unknown) => void }
let hidden: HTMLButtonElement
let plain: HTMLParagraphElement

beforeAll(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
})

beforeEach(() => {
  HTMLImageElement.prototype.decode = () =>
    new Promise<void>((resolve, reject) => {
      decode = { resolve, reject }
    })
  hidden = document.createElement('button')
  hidden.style.cursor = 'none'
  plain = document.createElement('p')
  host = document.createElement('div')
  document.body.append(hidden, plain, host)
  root = createRoot(host)
  act(() => root.render(<LinkCursor />))
  mounted = true
})

afterEach(() => {
  if (mounted) act(() => root.unmount())
  document.body.replaceChildren()
})

function unmount() {
  act(() => root.unmount())
  mounted = false
}

async function loadSprite() {
  await act(async () => decode.resolve())
}

function sprite(): HTMLElement {
  const element = host.querySelector('span')
  if (element === null) throw new Error('링크 커서 판이 없다')
  return element
}

function pointer(
  type: string,
  target: EventTarget,
  { x = 0, y = 0, pointerType = 'mouse', relatedTarget = target as EventTarget | null } = {},
) {
  const event = new MouseEvent(type, { bubbles: true, clientX: x, clientY: y, relatedTarget })
  Object.defineProperty(event, 'pointerType', { value: pointerType })
  act(() => {
    target.dispatchEvent(event)
  })
}

describe('LinkCursor', () => {
  it('그림을 다 받기 전에는 시스템 커서를 숨기지 않고, 받으면 숨기며, 내리면 되돌린다', async () => {
    expect(document.documentElement.hasAttribute(LINK_CURSOR_ATTRIBUTE)).toBe(false)

    await loadSprite()
    expect(document.documentElement.hasAttribute(LINK_CURSOR_ATTRIBUTE)).toBe(true)

    unmount()
    expect(document.documentElement.hasAttribute(LINK_CURSOR_ATTRIBUTE)).toBe(false)
  })

  it('그림을 받지 못하면 시스템 커서를 숨기지 않는다', async () => {
    await act(async () => decode.reject(new Error('받지 못함')))

    expect(document.documentElement.hasAttribute(LINK_CURSOR_ATTRIBUTE)).toBe(false)
  })

  it('시스템 커서가 숨은 자리 위에서만 그림이 서고, 핫스팟이 마우스 자리에 온다', async () => {
    expect(sprite().style.display).toBe('none')
    await loadSprite()

    pointer('pointermove', hidden, { x: 100, y: 50 })
    expect(sprite().style.display).toBe('block')
    expect(sprite().style.transform).toBe(`translate(${100 - LINK_CURSOR_HOTSPOT.x}px, ${50 - LINK_CURSOR_HOTSPOT.y}px)`)

    pointer('pointermove', plain, { x: 120, y: 80 })
    expect(sprite().style.display).toBe('none')
  })

  it('터치로 누를 때와 마우스가 창 밖으로 나가면 숨는다', async () => {
    await loadSprite()

    pointer('pointermove', hidden, { x: 10, y: 10 })
    pointer('pointerdown', hidden, { x: 10, y: 10, pointerType: 'touch' })
    expect(sprite().style.display).toBe('none')

    pointer('pointermove', hidden, { x: 10, y: 10 })
    expect(sprite().style.display).toBe('block')
    pointer('pointerout', hidden, { x: 10, y: 10, relatedTarget: null })
    expect(sprite().style.display).toBe('none')
  })

  it('누르거나 스크롤하면 마우스를 움직이지 않아도 그 자리의 요소를 다시 본다', async () => {
    await loadSprite()
    pointer('pointermove', hidden, { x: 10, y: 10 })
    expect(sprite().style.display).toBe('block')

    // 누른 단추가 막히거나 창이 닫혀 마우스 밑이 손가락 커서 자리가 아니게 된 때다.
    document.elementFromPoint = () => plain
    act(() => {
      document.dispatchEvent(new Event('scroll'))
    })
    await act(() => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())))

    expect(sprite().style.display).toBe('none')
  })

  it('그림 파일은 프레임을 옆으로 이은 한 장이고 크기가 프레임 수와 맞다', () => {
    const png = fs.readFileSync(path.join(__dirname, '../../../../public', LINK_CURSOR_SRC))
    // PNG 머리(IHDR)의 폭 · 높이.
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([LINK_CURSOR_FRAME.width * LINK_CURSOR_FRAME.count, LINK_CURSOR_FRAME.height])
  })
})
