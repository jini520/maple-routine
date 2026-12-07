/**
 * @jest-environment jsdom
 */
/**
 * 따라다니는 커서 그림(손가락 · 잡기, 화면 끝 띠의 기본 · 글자 칸). 시스템 커서가 숨은 자리 위에서만 그 자리의 그림이 서야 커서가 둘이 되거나
 * 하나도 없는 자리가 생기지 않는다. jsdom 은 그림을 받지 않아 `decode` 를 손으로 끝내고, 상속과 CSS 변수를 풀지 않아 커서와 그림 종류는 마우스
 * 밑 요소에 바로 적는다. 기본 · 글자 칸 자리는 `globals.css` 처럼 화면 끝 속성이 걸리면 커서가 `none` 이 되는 규칙을 문서에 넣는다.
 */
import fs from 'node:fs'
import path from 'node:path'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'

import {
  ANIMATED_CURSOR_ATTRIBUTE,
  ANIMATED_CURSORS,
  AnimatedCursor,
  type AnimatedCursorKind,
  CURSOR_EDGE_ATTRIBUTE,
} from '../AnimatedCursor'

const KINDS = Object.keys(ANIMATED_CURSORS) as AnimatedCursorKind[]

/** 평소에는 CSS 그림 커서이고 화면 끝 띠에서만 그림이 서는 종류 */
const EDGE_KINDS = ['arrow', 'text'] as const

/** 스크롤 막대를 뺀 화면 크기. jsdom 은 레이아웃이 없어 0 이라 손으로 준다 */
const VIEW = { width: 1000, height: 600 }

/** `globals.css` 의 기본 · 글자 칸 커서와 화면 끝 속성. jsdom 은 변수를 풀지 않아 커서 값을 바로 적는다 */
const EDGE_STYLE = `
  .arrow-area { cursor: url(/cursors/arrow.png) 0 0, default; --animated-cursor: arrow }
  .text-area { cursor: url(/cursors/text.png) 4 9, text; --animated-cursor: text }
  :root[${CURSOR_EDGE_ATTRIBUTE}] .arrow-area,
  :root[${CURSOR_EDGE_ATTRIBUTE}] .text-area { cursor: none }
`

let host: HTMLDivElement
let root: Root
let mounted: boolean
let decodes: { resolve: () => void; reject: (reason: unknown) => void }[]
let link: HTMLButtonElement
let move: HTMLDivElement
let unnamed: HTMLDivElement
let plain: HTMLParagraphElement
let areas: Record<(typeof EDGE_KINDS)[number], HTMLDivElement>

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
  areas = { arrow: document.createElement('div'), text: document.createElement('div') }
  areas.arrow.className = 'arrow-area'
  areas.text.className = 'text-area'
  const style = document.createElement('style')
  style.textContent = EDGE_STYLE
  document.head.append(style)
  for (const [prop, value] of Object.entries({ clientWidth: VIEW.width, clientHeight: VIEW.height })) {
    Object.defineProperty(document.documentElement, prop, { configurable: true, value })
  }
  host = document.createElement('div')
  document.body.append(link, move, unnamed, plain, areas.arrow, areas.text, host)
  root = createRoot(host)
  act(() => root.render(<AnimatedCursor />))
  mounted = true
})

afterEach(() => {
  if (mounted) act(() => root.unmount())
  document.body.replaceChildren()
  document.head.replaceChildren()
  for (const prop of ['clientWidth', 'clientHeight']) Reflect.deleteProperty(document.documentElement, prop)
})

function atEdge(): boolean {
  return document.documentElement.hasAttribute(CURSOR_EDGE_ATTRIBUTE)
}

/**
 * Chrome 이 그 종류의 CSS 커서를 시스템 커서로 바꾸는 자리. 그림 사각형(마우스 자리 - 핫스팟, 그림 크기)이 스크롤 막대를 뺀 화면 밖으로
 * 나가는 자리이고, 쪽마다 그 띠의 첫 칸과 띠 앞의 마지막 칸(아직 들어오는 칸)이다. 그림이 그쪽으로 뻗지 않으면 띠가 없다.
 */
function chromeBands(kind: (typeof EDGE_KINDS)[number]) {
  const { frame, hotspot } = ANIMATED_CURSORS[kind]
  const middle = { x: VIEW.width / 2, y: VIEW.height / 2 }
  const right = VIEW.width - (frame.width - hotspot.x)
  const bottom = VIEW.height - (frame.height - hotspot.y)
  return [
    { side: 'right', inBand: { x: right + 1, y: middle.y }, lastFit: { x: right, y: middle.y } },
    { side: 'bottom', inBand: { x: middle.x, y: bottom + 1 }, lastFit: { x: middle.x, y: bottom } },
    ...(hotspot.x > 0 ? [{ side: 'left', inBand: { x: hotspot.x - 1, y: middle.y }, lastFit: { x: hotspot.x, y: middle.y } }] : []),
    ...(hotspot.y > 0 ? [{ side: 'top', inBand: { x: middle.x, y: hotspot.y - 1 }, lastFit: { x: middle.x, y: hotspot.y } }] : []),
  ]
}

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

    pointer('pointermove', areas.arrow, { x: VIEW.width - 1, y: 10 })
    expect(atEdge()).toBe(true)

    unmount()
    expect(document.documentElement.hasAttribute(ANIMATED_CURSOR_ATTRIBUTE)).toBe(false)
    expect(atEdge()).toBe(false)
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

  it('그림을 다 받기 전에는 화면 끝 띠에서도 속성을 걸지 않는다', () => {
    pointer('pointermove', areas.arrow, { x: VIEW.width - 1, y: 10 })

    expect(atEdge()).toBe(false)
    expect(shown()).toEqual([])
  })

  it.each(EDGE_KINDS)('%s 자리는 Chrome 이 시스템 커서로 바꾸는 띠에 앞서 화면 끝 속성을 걸고, 띠 안에서 그 그림을 세운다', async (kind) => {
    await loadSprites()
    const { hotspot } = ANIMATED_CURSORS[kind]

    pointer('pointermove', areas[kind], { x: VIEW.width / 2, y: VIEW.height / 2 })
    expect({ edge: atEdge(), shown: shown() }).toEqual({ edge: false, shown: [] })

    for (const { side, inBand, lastFit } of chromeBands(kind)) {
      pointer('pointermove', areas[kind], { x: VIEW.width / 2, y: VIEW.height / 2 })
      pointer('pointermove', areas[kind], lastFit)
      // Chrome 은 이 움직임의 커서를 속성을 걸기 전에 정한다. 아직 들어오는 칸에서 걸려 있어야 다음 칸(띠)에서 시스템 커서가 보이지 않는다.
      expect({ side, edge: atEdge() }).toEqual({ side, edge: true })

      pointer('pointermove', areas[kind], inBand)
      expect({ side, edge: atEdge(), shown: shown() }).toEqual({ side, edge: true, shown: [kind] })
      expect(sprite(kind).style.transform).toBe(`translate(${inBand.x - hotspot.x}px, ${inBand.y - hotspot.y}px)`)
    }
  })

  it('화살표는 핫스팟이 그림의 왼쪽 위 끝이라 화면 왼쪽 · 위 끝에서는 속성을 걸지 않는다', async () => {
    await loadSprites()

    pointer('pointermove', areas.arrow, { x: 0, y: 0 })

    expect({ edge: atEdge(), shown: shown() }).toEqual({ edge: false, shown: [] })
  })

  it('띠를 나가는 그 한 번은 그림을 남기고 속성을 걷으며, 다음 움직임에서 그림이 숨는다', async () => {
    // 나가는 움직임의 커서는 Chrome 이 속성을 걷기 전에 정해 시스템 커서가 숨어 있다. 그때 그림까지 숨기면 커서가 하나도 없다.
    await loadSprites()
    pointer('pointermove', areas.arrow, { x: VIEW.width - 1, y: 100 })

    pointer('pointermove', areas.arrow, { x: 100, y: 100 })
    expect({ edge: atEdge(), shown: shown() }).toEqual({ edge: false, shown: ['arrow'] })

    pointer('pointermove', areas.arrow, { x: 101, y: 100 })
    expect(shown()).toEqual([])
  })

  it('마우스가 창 밖으로 나가도 화면 끝 속성은 남는다', async () => {
    // 걷으면 띠로 다시 들어오는 첫 움직임의 커서를 Chrome 이 속성 없이 정해 시스템 화살표가 보인다.
    await loadSprites()
    pointer('pointermove', areas.arrow, { x: VIEW.width - 1, y: 100 })

    pointer('pointerout', areas.arrow, { x: VIEW.width - 1, y: 100, relatedTarget: null })
    expect({ edge: atEdge(), shown: shown() }).toEqual({ edge: true, shown: [] })
  })

  it('손가락 · 잡기 자리를 지나도 화면 끝 속성은 그대로다', async () => {
    // 띠 안의 단추를 지나며 속성을 걷으면 단추를 나와 다시 띠의 기본 자리로 오는 첫 움직임에 시스템 화살표가 보인다.
    await loadSprites()
    pointer('pointermove', areas.arrow, { x: VIEW.width - 1, y: 100 })

    pointer('pointermove', link, { x: VIEW.width - 1, y: 120 })
    expect({ edge: atEdge(), shown: shown() }).toEqual({ edge: true, shown: ['link'] })
  })

  it('페이지 스크롤 막대 위에서는 그림을 세우지 않고, 속성은 남겨 띠로 돌아오면 바로 그림이 선다', async () => {
    await loadSprites()
    pointer('pointermove', areas.arrow, { x: VIEW.width - 1, y: 100 })

    pointer('pointermove', document.documentElement, { x: VIEW.width + 5, y: 100 })
    expect({ edge: atEdge(), shown: shown() }).toEqual({ edge: true, shown: [] })

    pointer('pointermove', document.documentElement, { x: 100, y: VIEW.height + 5 })
    expect({ edge: atEdge(), shown: shown() }).toEqual({ edge: true, shown: [] })

    pointer('pointermove', areas.arrow, { x: VIEW.width - 3, y: 100 })
    expect(shown()).toEqual(['arrow'])
  })

  it('창 · 목록 안의 스크롤 막대 위에서는 그림을 세우지 않는다', async () => {
    // 오른쪽 끝에 붙은 목록. 폭 100 에 테두리 1 · 세로 막대 15 · 가로 막대 15 다.
    const list = areas.arrow
    list.style.borderWidth = '1px'
    const box = { left: VIEW.width - 100, top: 100, width: 100, height: 200 }
    const rect = { x: box.left, y: box.top, left: box.left, top: box.top, right: box.left + box.width, bottom: box.top + box.height }
    list.getBoundingClientRect = () => ({ ...rect, width: box.width, height: box.height, toJSON: () => rect })
    for (const [prop, value] of Object.entries({
      offsetWidth: box.width,
      offsetHeight: box.height,
      clientLeft: 1,
      clientTop: 1,
      clientWidth: box.width - 2 - 15,
      clientHeight: box.height - 2 - 15,
    })) {
      Object.defineProperty(list, prop, { configurable: true, value })
    }
    await loadSprites()
    const contentRight = box.left + 1 + list.clientWidth
    const contentBottom = box.top + 1 + list.clientHeight

    pointer('pointermove', list, { x: contentRight + 3, y: box.top + 50 })
    expect({ edge: atEdge(), shown: shown() }).toEqual({ edge: true, shown: [] })

    pointer('pointermove', list, { x: contentRight - 30, y: contentBottom + 3 })
    expect(shown()).toEqual([])

    pointer('pointermove', list, { x: contentRight - 3, y: box.top + 50 })
    expect(shown()).toEqual(['arrow'])
  })

  it('누르거나 스크롤해 마우스 밑이 바뀌면 그 자리로 화면 끝 속성을 다시 정한다', async () => {
    await loadSprites()
    pointer('pointermove', link, { x: VIEW.width - 1, y: 10 })
    expect(atEdge()).toBe(false)

    // 띠 안의 단추가 사라져 마우스 밑이 기본 자리가 된 때다.
    document.elementFromPoint = () => areas.arrow
    act(() => {
      document.dispatchEvent(new Event('scroll'))
    })
    await act(() => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())))

    expect({ edge: atEdge(), shown: shown() }).toEqual({ edge: true, shown: ['arrow'] })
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
