/**
 * @jest-environment jsdom
 */
// 모든 페이지의 틀. 본문 밖 여백에 그린 것이 창 밖으로 나가도 페이지가 가로로 넘어가지 않는지, 폭 구간이 꺼져 있는 동안은 창이 본문보다
// 좁을 때만 본문을 다 보려고 넘어가는지 본다. 짧은 페이지에서도 footer 의 단풍잎 칸이 첫 화면에 들어오지 않게 본문이 남는 높이를 채우는지 본다.
import { act } from 'react'
import { createRoot } from 'react-dom/client'

import { PageFrame } from '../PageFrame'

let mockResponsive = false

jest.mock('../../../frame/frame-boot', () => ({
  ...jest.requireActual('../../../frame/frame-boot'),
  get FRAME_RESPONSIVE() {
    return mockResponsive
  },
}))

beforeAll(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
})

beforeEach(() => {
  mockResponsive = false
})

function render(slots: { banner?: boolean; rails?: boolean; endBanner?: boolean } = {}) {
  const host = document.createElement('div')
  const root = createRoot(host)
  act(() =>
    root.render(
    <PageFrame
      topBar={<header />}
      noticeBar={<b />}
      footer={<footer />}
      banner={slots.banner === true ? <i data-slot="banner" /> : undefined}
      rails={slots.rails === true ? <i data-slot="rails" /> : undefined}
      endBanner={slots.endBanner === true ? <i data-slot="end" /> : undefined}
    >
      본문
    </PageFrame>,
    ),
  )
  const classes = (element: Element | null | undefined) => (element?.getAttribute('class') ?? '').split(' ')
  const outer = host.firstElementChild
  const frame = outer?.firstElementChild
  const main = host.querySelector('main')
  return { host, outer: classes(outer), frame: classes(frame), main, classes }
}

/** `w-[1200px]` · `min-w-[1200px]` 같은 글자에서 폭을 꺼낸다 */
function widthOf(classes: readonly string[], prefix: string): number | undefined {
  const name = classes.find((one) => one.startsWith(`${prefix}-[`))
  return name === undefined ? undefined : Number(name.slice(prefix.length + 2, -3))
}

describe('페이지 틀의 폭', () => {
  it('구간이 꺼져 있으면 바깥 판이 창 밖으로 나간 것을 자르고 본문 폭보다 좁아지지 않아, 가로 스크롤은 창이 본문보다 좁을 때만 생긴다', () => {
    const { outer, frame } = render()

    expect(outer).toContain('overflow-x-clip')
    expect(frame).toContain('mx-auto')
    // 바깥 판이 본문보다 좁아질 수 있으면 좁은 창에서 본문 오른쪽이 잘려 넘겨도 볼 수 없다.
    expect(widthOf(frame, 'w')).toBe(1200)
    expect(widthOf(outer, 'min-w')).toBe(widthOf(frame, 'w'))
  })

  it('구간이 켜지면 본문 폭 1200 에 양옆 여백 24 를 더한 폭까지만 넓어지고, 창이 그보다 좁으면 창에 맞춰 줄어든다', () => {
    mockResponsive = true
    const { outer, frame } = render()

    expect(outer).toContain('overflow-x-clip')
    expect(widthOf(outer, 'min-w')).toBeUndefined()
    expect(frame).toEqual(expect.arrayContaining(['mx-auto', 'w-full', 'px-6']))
    expect(widthOf(frame, 'max-w')).toBe(1200 + 2 * 24)
  })
})

describe('페이지 틀의 높이', () => {
  // 단풍잎 칸은 footer 위끝에서 228 아래에 있다. footer 위끝이 화면 높이 − 228 보다 위로 오지 않으면 첫 화면에 들어오지 않는다
  it('상단 바부터 본문까지 묶은 판은 화면 높이에서 위 여백 24 · footer 위 여백 48 · 228 을 뺀 높이보다 짧지 않고, 본문이 남는 높이를 채운다', () => {
    const { host, main, classes } = render({ banner: true })
    const column = host.querySelector('header')?.parentElement

    expect(classes(column)).toEqual(expect.arrayContaining(['flex', 'flex-col', 'min-h-[calc(100dvh-300px)]']))
    expect(column?.contains(main ?? null)).toBe(true)
    expect(column?.contains(host.querySelector('[data-slot="banner"]'))).toBe(true)
    // 본문이 세로 flex 라 페이지의 판(없는 주소의 빈 목록 판)이 `flex-1` 로 남는 높이를 채울 수 있다
    expect(classes(main)).toEqual(expect.arrayContaining(['flex', 'flex-col', 'flex-1']))
    expect(classes(main?.parentElement)).toEqual(expect.arrayContaining(['flex', 'flex-col', 'flex-1']))
  })
})

describe('광고 자리', () => {
  it('공지 줄 아래 광고 자리는 공지 줄과 본문 사이에 서고, 광고를 주지 않으면 자리도 없다', () => {
    const order = (host: HTMLElement) =>
      [...(host.querySelector('header')?.parentElement?.children ?? [])].map((child) =>
        child.matches('header') ? 'header' : child.querySelector('b') !== null ? 'notice' : child.querySelector('main') !== null ? 'main' : child.querySelector('[data-slot]') !== null ? 'banner' : '?',
      )

    expect(order(render({ banner: true }).host)).toEqual(['header', 'notice', 'banner', 'main'])
    expect(order(render().host)).toEqual(['header', 'notice', 'main'])
  })

  // 여백 광고는 본문 위끝에서 시작해 본문 끝에서 멈춘다. 본문을 감싼 판이 기준이어야 footer 로 내려가지 않는다
  it('여백 광고는 본문과 같은 판 안에 본문 다음으로 놓인다', () => {
    const { host, main } = render({ rails: true })

    expect(main?.nextElementSibling).toBe(host.querySelector('[data-slot="rails"]'))
    expect(main?.parentElement?.classList.contains('relative')).toBe(true)
  })

  it('본문 끝 광고는 본문을 묶은 판 다음, footer 앞에 놓인다', () => {
    const { host } = render({ endBanner: true })
    const end = host.querySelector('[data-slot="end"]')

    expect(end?.previousElementSibling?.contains(host.querySelector('main'))).toBe(true)
    expect(end?.nextElementSibling?.querySelector('footer')).not.toBeNull()
  })
})
