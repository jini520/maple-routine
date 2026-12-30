/**
 * @jest-environment jsdom
 */
/**
 * 웹 `대표 캐릭터 동작` 창과 그 창을 여는 인사 줄의 그림 칸. 앱 시트와 같은 고르기 규칙(세그먼트의 고른 수 · 개수 제한과 잠금 · `적용` 과
 * 닫기)을 웹 창에서 본다. 후보와 이름은 core `config.test` 가 본다.
 */
import { DEFAULT_FIGURE_MOTION } from '@maple-routine/core/features/figure-motion/config'
import { ManualSaveError } from '@maple-routine/core/features/manual-save/run'
import type { RepresentativeView } from '@maple-routine/core/features/today/view-model'
import type { FigureMotion } from '@maple-routine/core/types/figure-motion'
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'

import { FigureMotionModal } from '../FigureMotionModal'
import { TodayGreeting } from '../TodayGreeting'

const mockCheck = jest.fn<Promise<ReadonlySet<string>>, [readonly string[]]>(() => new Promise(() => {}))
jest.mock('../../../native/adapters/web-look-frame-preload', () => ({
  lookFramePreloader: { check: (urls: readonly string[]) => mockCheck(urls) },
}))

const IMAGE = 'https://open.api.nexon.com/static/maplestory/character/look/AAA'

const representative = (overrides: Partial<RepresentativeView> = {}): RepresentativeView => ({
  ocid: 'ocid-a',
  name: '아델',
  level: 298,
  imageUrl: IMAGE,
  worldKey: 'scania',
  jobClass: '아델',
  guildName: '리더',
  expRate: 37.265,
  unavailable: false,
  motion: DEFAULT_FIGURE_MOTION,
  ...overrides,
})

describe('대표 캐릭터 동작', () => {
  let host: HTMLDivElement
  let root: Root

  const render = (element: React.ReactElement) => act(() => root.render(element))
  const buttons = () => [...document.querySelectorAll('button')]
  const button = (label: string) => {
    const found = buttons().find((each) => each.getAttribute('aria-label') === label || each.textContent === label)
    if (found === undefined) throw new Error(`${label} 단추가 없다`)
    return found
  }
  const click = (label: string) => act(() => button(label).click())
  /** 저장의 답은 누른 뒤에 온다. 그 뒤의 갱신까지 `act` 안에서 끝낸다 */
  const clickAndSettle = (label: string) => act(async () => button(label).click())
  const radios = () => [...document.querySelectorAll('[role="radio"]')].map((each) => each.textContent)

  beforeAll(() => {
    ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
    window.matchMedia = (() => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} })) as unknown as typeof window.matchMedia
  })

  beforeEach(() => {
    host = document.createElement('div')
    document.body.appendChild(host)
    root = createRoot(host)
  })

  afterEach(() => {
    act(() => root.unmount())
    host.remove()
  })

  describe('여는 자리', () => {
    const greeting = (view: RepresentativeView, onOpenMotion: () => void) =>
      createElement(TodayGreeting, { representative: view, awaitsInfo: false, fetchedAt: null, dailyResetAtMs: 0, weeklyResetAtMs: 0, onOpenMotion })

    it('인사 줄의 전신 그림 칸을 누르면 창을 연다', async () => {
      const open = jest.fn()
      await render(greeting(representative(), open))

      await click('대표 캐릭터 동작')

      expect(open).toHaveBeenCalledTimes(1)
    })

    it('조회 불가로 실루엣이 서 있으면 누를 칸이 없다', async () => {
      await render(greeting(representative({ unavailable: true }), jest.fn()))

      expect(buttons().some((each) => each.getAttribute('aria-label') === '대표 캐릭터 동작')).toBe(false)
    })
  })

  describe('창', () => {
    const open = (motion: FigureMotion = DEFAULT_FIGURE_MOTION) => {
      const onApply = jest.fn<void | Promise<void>, [FigureMotion]>()
      const onClose = jest.fn()
      return {
        onApply,
        onClose,
        render: () => render(createElement(FigureMotionModal, { name: '아델', imageUrl: IMAGE, motion, onApply, onClose })),
      }
    }
    const pressed = (label: string) => button(label).getAttribute('aria-pressed') === 'true'

    it('세그먼트에 행동 · 표정마다 고른 수와 최대 수가 선다', async () => {
      const modal = open()
      await modal.render()
      expect(radios()).toContain('행동 1/3')
      expect(radios()).toContain('표정 1/5')

      await click('걷기 1')

      expect(pressed('걷기 1')).toBe(true)
      expect(radios()).toContain('행동 2/3')
    })

    it('표정 쪽으로 넘기면 표정 칸이 서고, 고른 표정은 표정 쪽 수에 든다', async () => {
      const modal = open()
      await modal.render()

      await click('표정 1/5')
      await click('웃음')

      expect(pressed('웃음')).toBe(true)
      expect(radios()).toContain('표정 2/5')
      expect(buttons().some((each) => each.getAttribute('aria-label') === '걷기 1')).toBe(false)
    })

    it('행동을 셋 다 고르면 고르지 않은 칸은 누를 수 없고, 고른 칸을 빼면 다시 열린다', async () => {
      const modal = open()
      await modal.render()
      await click('걷기 1')
      await click('점프')

      expect(button('날기').disabled).toBe(true)
      expect(button('점프').disabled).toBe(false)

      await click('점프')
      expect(button('날기').disabled).toBe(false)
    })

    it('`적용` 은 동작 시간 · 쉬는 시간까지 고른 값을 넘긴다', async () => {
      const modal = open()
      await modal.render()
      await click('한손 휘두르기 1')
      await click('10초')
      await act(() => (document.querySelector('[role="checkbox"][aria-label="쉬는 시간"]') as HTMLElement).click())

      await click('적용')

      expect(modal.onApply).toHaveBeenCalledWith({ actions: ['A00', 'A13'], emotions: ['E00'], durationMs: 10000, rest: true })
    })

    it('하나도 고르지 않으면 `적용` 이 눌리지 않는다', async () => {
      const modal = open()
      await modal.render()

      await click('서기 1')

      expect(button('적용').disabled).toBe(true)
    })

    it('서버 답을 기다리는 동안 `적용` 은 스피너를 그리고 눌리지 않으며, 받은 뒤에 닫는다', async () => {
      const modal = open()
      let received: () => void = () => undefined
      modal.onApply.mockImplementationOnce(() => new Promise<void>((resolve) => (received = resolve)))
      await modal.render()

      await clickAndSettle('적용')

      expect(button('적용').getAttribute('aria-busy')).toBe('true')
      expect(button('적용').disabled).toBe(true)
      expect(modal.onClose).not.toHaveBeenCalled()

      await act(async () => received())

      expect(modal.onClose).toHaveBeenCalledTimes(1)
    })

    // 닫으면 실패했을 때 고른 것이 사라진다.
    it('서버 답을 기다리는 동안에는 X 와 Esc 로 닫히지 않는다', async () => {
      const modal = open()
      modal.onApply.mockImplementationOnce(() => new Promise<void>(() => undefined))
      await modal.render()
      await clickAndSettle('적용')

      await click('닫기')
      await act(async () => {
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
      })

      expect(modal.onClose).not.toHaveBeenCalled()
    })

    // 닫으면 고른 것이 사라지고, 실패 문구가 무엇에 대한 것인지 알 수 없다.
    it('서버가 받지 않으면 창을 연 채로 두고 다시 누를 수 있다', async () => {
      const modal = open()
      modal.onApply.mockRejectedValueOnce(new ManualSaveError('failed'))
      await modal.render()

      await clickAndSettle('적용')

      expect(modal.onClose).not.toHaveBeenCalled()
      expect(button('적용').disabled).toBe(false)
      expect(button('적용').getAttribute('aria-busy')).toBe('false')
    })

    // 다시 눌러도 같은 답이다.
    it('다른 기기 때문에 거절되면 창을 닫는다', async () => {
      const modal = open()
      modal.onApply.mockRejectedValueOnce(new ManualSaveError('rejected', 'duplicate_record'))
      await modal.render()

      await clickAndSettle('적용')

      expect(modal.onClose).toHaveBeenCalledTimes(1)
    })

    // 넥슨은 프레임을 주지 못하면 회색 그림 표시가 든 빈 그림으로 넘긴다. 칸이 그 차례에 빈 그림을 그리면 안 된다.
    describe('칸 그림', () => {
      const tileSources = (label: string) => [...button(label).querySelectorAll('img')].map((image) => image.getAttribute('src'))
      const BAD = [`${IMAGE}?action=A00.1`, `${IMAGE}?action=A00.2`, `${IMAGE}?action=A05.0`, `${IMAGE}?action=A05.1`]

      afterEach(() => mockCheck.mockReset().mockImplementation(() => new Promise(() => {})))

      it('프레임을 다 살펴보기 전에는 칸에 그림을 그리지 않는다', async () => {
        await open().render()

        expect(tileSources('서기 1')).toEqual([])
      })

      it('빈 그림인 프레임은 칸에 깔지 않고, 정상 프레임이 하나도 없는 칸은 비워 둔다', async () => {
        mockCheck.mockImplementation(async (urls) => new Set(urls.filter((url) => !BAD.includes(url))))
        await open().render()
        await act(async () => {})

        expect(tileSources('서기 1')).toEqual([`${IMAGE}?action=A00.0`])
        expect(tileSources('날기')).toEqual([])
        expect(tileSources('걷기 1')).toHaveLength(4)
      })
    })

    it('닫으면 고른 것을 버린다', async () => {
      const modal = open()
      await modal.render()
      await click('걷기 1')

      await click('닫기')

      expect(modal.onClose).toHaveBeenCalledTimes(1)
      expect(modal.onApply).not.toHaveBeenCalled()
    })
  })
})
