/**
 * @jest-environment jsdom
 */
/**
 * 움직이는 커서(손가락 · 잡기). 시스템 커서가 숨은 자리 위에서만 그 자리의 그림이 서야 커서가 둘이 되거나 하나도 없는 자리가 생기지 않는다.
 * jsdom 은 그림을 받지 않아 `decode` 를 손으로 끝내고, 상속을 풀지 않아 커서와 그림 종류는 마우스 밑 요소에 바로 적는다.
 */
import fs from 'node:fs'
import path from 'node:path'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'

import { ANIMATED_CURSOR_ATTRIBUTE, ANIMATED_CURSORS, AnimatedCursor, type AnimatedCursorKind } from '../AnimatedCursor'

const KINDS = Object.keys(ANIMATED_CURSORS) as AnimatedCursorKind[]

let host: HTMLDivElement
let root: Root
let mounted: boolean
let decodes: { resolve: () => void; reject: (reason: unknown) => void }[]
let link: HTMLButtonElement
let move: HTMLDivElement
let unnamed: HTMLDivElement
let plain: HTMLParagraphElement

beforeAll(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
})

/** 시스템 커서를 숨기고 그림 종류를 적은 요소. 종류를 주지 않으면 숨기기만 한다 */
function hiddenCursor<T extends HTMLElement>(element: T, kind?: AnimatedCursorKind): T {
  element.style.cursor = 'none'
  if (kind !== undefined) element.style.setProperty('--animated-cursor', kind)
  return element
}

beforeEach(() => {
  decodes = []
  HTMLImageElement.prototype.decode = () =>
    new Promise<void>((resolve, reject) => {
      decodes.push({ resolve, reject })
    })
  link = hiddenCursor(document.createElement('button'), 'link')
  move = hiddenCursor(document.createElement('div'), 'move')
  unnamed = hiddenCursor(document.createElement('div'))
  plain = document.createElement('p')
  host = document.createElement('div')
  document.body.append(link, move, unnamed, plain, host)
  root = createRoot(host)
  act(() => root.render(<AnimatedCursor />))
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

async function loadSprites() {
  await act(async () => {
    for (const decode of decodes) decode.resolve()
  })
}

function sprite(kind: AnimatedCursorKind): HTMLElement {
  const element = [...host.querySelectorAll('span')].find((span) => span.style.backgroundImage.includes(ANIMATED_CURSORS[kind].src))
  if (element === undefined) throw new Error(`${kind} 커서 판이 없다`)
  return element
}

/** 서 있는 판의 종류. 둘 이상이 서면 그대로 드러나게 목록으로 낸다 */
function shown(): AnimatedCursorKind[] {
  return KINDS.filter((kind) => sprite(kind).style.display !== 'none')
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

describe('AnimatedCursor', () => {
  it('그림을 모두 받기 전에는 시스템 커서를 숨기지 않고, 다 받으면 숨기며, 내리면 되돌린다', async () => {
    expect(decodes).toHaveLength(KINDS.length)

    await act(async () => decodes[0].resolve())
    expect(document.documentElement.hasAttribute(ANIMATED_CURSOR_ATTRIBUTE)).toBe(false)

    await loadSprites()
    expect(document.documentElement.hasAttribute(ANIMATED_CURSOR_ATTRIBUTE)).toBe(true)

    unmount()
    expect(document.documentElement.hasAttribute(ANIMATED_CURSOR_ATTRIBUTE)).toBe(false)
  })

  it('그림 하나라도 받지 못하면 시스템 커서를 숨기지 않는다', async () => {
    await act(async () => {
      decodes[0].resolve()
      decodes[1].reject(new Error('받지 못함'))
    })

    expect(document.documentElement.hasAttribute(ANIMATED_CURSOR_ATTRIBUTE)).toBe(false)
  })

  it('시스템 커서가 숨은 자리 위에서만 그 자리의 종류에 맞는 그림이 서고, 핫스팟이 마우스 자리에 온다', async () => {
    expect(shown()).toEqual([])
    await loadSprites()

    pointer('pointermove', link, { x: 100, y: 50 })
    expect(shown()).toEqual(['link'])
    const { hotspot: linkHotspot } = ANIMATED_CURSORS.link
    expect(sprite('link').style.transform).toBe(`translate(${100 - linkHotspot.x}px, ${50 - linkHotspot.y}px)`)

    pointer('pointermove', move, { x: 200, y: 70 })
    expect(shown()).toEqual(['move'])
    const { hotspot: moveHotspot } = ANIMATED_CURSORS.move
    expect(sprite('move').style.transform).toBe(`translate(${200 - moveHotspot.x}px, ${70 - moveHotspot.y}px)`)

    pointer('pointermove', plain, { x: 120, y: 80 })
    expect(shown()).toEqual([])
  })

  it('시스템 커서가 숨었어도 그림 종류를 모르는 자리에서는 그림이 서지 않는다', async () => {
    await loadSprites()

    pointer('pointermove', link, { x: 10, y: 10 })
    pointer('pointermove', unnamed, { x: 20, y: 20 })
    expect(shown()).toEqual([])
  })

  it('터치로 누를 때와 마우스가 창 밖으로 나가면 숨는다', async () => {
    await loadSprites()

    pointer('pointermove', link, { x: 10, y: 10 })
    pointer('pointerdown', link, { x: 10, y: 10, pointerType: 'touch' })
    expect(shown()).toEqual([])

    pointer('pointermove', move, { x: 10, y: 10 })
    expect(shown()).toEqual(['move'])
    pointer('pointerout', move, { x: 10, y: 10, relatedTarget: null })
    expect(shown()).toEqual([])
  })

  it('누르거나 스크롤하면 마우스를 움직이지 않아도 그 자리의 요소를 다시 본다', async () => {
    await loadSprites()
    pointer('pointermove', link, { x: 10, y: 10 })
    expect(shown()).toEqual(['link'])

    // 누른 단추가 막히거나 창이 닫혀 마우스 밑이 손가락 커서 자리가 아니게 된 때다.
    document.elementFromPoint = () => plain
    act(() => {
      document.dispatchEvent(new Event('scroll'))
    })
    await act(() => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())))

    expect(shown()).toEqual([])
  })

  it.each(KINDS)('%s 그림 파일은 프레임을 옆으로 이은 한 장이고 크기가 프레임 수와 맞으며, 핫스팟이 프레임 안이다', (kind) => {
    const { src, frame, hotspot } = ANIMATED_CURSORS[kind]
    const png = fs.readFileSync(path.join(__dirname, '../../../../public', src))
    // PNG 머리(IHDR)의 폭 · 높이.
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([frame.width * frame.count, frame.height])
    expect(hotspot.x).toBeLessThan(frame.width)
    expect(hotspot.y).toBeLessThan(frame.height)
  })
})
