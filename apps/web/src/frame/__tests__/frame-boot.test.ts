// 첫 그림 전에 `<html>` 에 거는 폭 구간. 경계 폭에서 구간을 고르고, 창 크기나 스크롤 막대가 바뀌면 다시 걸고, 구간이 꺼져 있으면 늘 넓은
// 폭인지 본다. 함께 거는 맨 위 광고 자리 크기가 광고 부품이 고르는 크기와 같은지도 본다. 둘이 다르면 자리와 광고 크기가 어긋나 본문이 밀린다.
import { topAdSlot } from '../../features/ads/ad-placement'
import { frameBootScript, frameOf } from '../frame-boot'

/** 스크립트가 만지는 브라우저 표면만 흉내 낸 것 */
function browser(width: number, responsive: boolean) {
  const attributes = new Set<string>()
  const root = {
    clientWidth: width,
    dataset: {} as Record<string, string>,
    hasAttribute: (name: string) => attributes.has(name),
  }
  const resizeListeners: (() => void)[] = []
  const observers: (() => void)[] = []
  const attributeWatchers: (() => void)[] = []
  const window = { addEventListener: (type: string, listener: () => void) => type === 'resize' && resizeListeners.push(listener) }
  class FakeResizeObserver {
    constructor(callback: () => void) {
      observers.push(callback)
    }

    observe(): void {}
  }
  class FakeMutationObserver {
    constructor(callback: () => void) {
      attributeWatchers.push(callback)
    }

    observe(): void {}
  }

  new Function('window', 'document', 'ResizeObserver', 'MutationObserver', frameBootScript(responsive))(
    window,
    { documentElement: root },
    FakeResizeObserver,
    FakeMutationObserver,
  )

  return {
    frame: () => root.dataset.frame,
    ad: () => root.dataset.frameAd,
    resize: (next: number) => {
      root.clientWidth = next
      resizeListeners.forEach((listener) => listener())
    },
    /** 창 크기는 그대로 두고 스크롤 막대가 생기거나 사라져 문서 폭만 바뀐다 */
    scrollbar: (next: number) => {
      root.clientWidth = next
      observers.forEach((observer) => observer())
    },
    openModal: () => {
      attributes.add('data-modal-open')
      attributeWatchers.forEach((watcher) => watcher())
    },
    closeModal: () => {
      attributes.delete('data-modal-open')
      attributeWatchers.forEach((watcher) => watcher())
    },
  }
}

describe('첫 그림 전에 거는 폭 구간', () => {
  it('600 미만은 좁음, 1024 미만은 중간, 그 위는 넓음이다', () => {
    expect([599, 600, 1023, 1024].map((width) => browser(width, true).frame())).toEqual(['phone', 'mid', 'mid', 'wide'])
  })

  it('구간이 꺼져 있으면 폰 폭에서도 넓음이다', () => {
    const page = browser(390, false)

    expect(page.frame()).toBe('wide')
    page.resize(700)
    expect(page.frame()).toBe('wide')
  })

  it('창 크기가 바뀌면 다시 건다', () => {
    const page = browser(1280, true)

    page.resize(820)

    expect(page.frame()).toBe('mid')
  })

  // 내용이 늦게 차서 스크롤 막대가 생기면 창 크기는 그대로인데 쓸 수 있는 폭이 줄어든다
  it('스크롤 막대가 생겨 폭이 경계 아래로 내려가면 창 크기를 바꾸지 않아도 다시 건다', () => {
    const page = browser(1030, true)

    page.scrollbar(1015)

    expect(page.frame()).toBe('mid')
  })

  // 창이 스크롤을 잠그면 막대가 사라져 폭이 늘어난다. 경계에서 창 뒤의 배치가 바뀌면 안 된다
  it('창이 열려 있는 동안에는 막대가 사라져 폭이 늘어도 구간을 바꾸지 않는다', () => {
    const page = browser(1015, true)

    page.openModal()
    page.scrollbar(1030)

    expect(page.frame()).toBe('mid')
  })

  // 막대가 없는 짧은 페이지는 창을 닫아도 폭이 바뀌지 않아, 닫는 것만으로 다시 걸어야 연 동안 바뀐 창 크기를 따라간다
  it('창이 열린 동안 창 크기가 바뀌었으면, 닫을 때 폭이 그대로여도 다시 건다', () => {
    const page = browser(820, true)

    page.openModal()
    page.resize(1100)
    expect(page.frame()).toBe('mid')

    page.closeModal()
    expect(page.frame()).toBe('wide')
  })

  it('함께 거는 맨 위 광고 자리 크기는 광고 부품이 그 폭에서 고르는 크기다', () => {
    for (const responsive of [true, false]) {
      for (const width of [360, 599, 600, 775, 776, 1023, 1024, 1903]) {
        const slot = topAdSlot(frameOf(width, responsive), width)

        expect({ responsive, width, ad: browser(width, responsive).ad() }).toEqual({ responsive, width, ad: `${slot.width}x${slot.height}` })
      }
    }
  })
})
