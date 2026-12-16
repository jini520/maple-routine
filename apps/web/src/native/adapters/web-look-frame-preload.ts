/**
 * 대표 캐릭터 동작 그림을 미리 받는 어댑터.
 *
 * 넥슨은 브라우저가 내용을 읽을 수 있게 받는 요청(`fetch` · `crossorigin` 그림)을 빈 그림으로 넘기고, 평범한 그림 요청에만 프레임을 준다.
 * 그래서 `<img>` 와 같은 그림 객체로 받아 둔다. 받은 그림은 페이지에 있는 동안 브라우저 메모리에 남아, 화면이 같은 주소의 `<img>` 를 그릴 때
 * 다시 받지 않는다.
 */
import { FIGURE_SOURCE_SIZE } from '@maple-routine/core/lib/figure-crop'

/** 어댑터가 쓰는 그림 객체의 부분. 브라우저 `HTMLImageElement` 가 이 모양이다 */
export interface PreloadImage {
  src: string
  readonly naturalWidth: number
  readonly naturalHeight: number
  decode(): Promise<void>
}

export interface LookFramePreloader {
  /**
   * 그림을 모두 받는다. 같은 페이지에서 받은 그림은 다시 받지 않는다.
   *
   * @returns 하나라도 못 받았으면 거짓. 받은 장은 남겨 두어 다시 부를 때 남은 것만 받는다
   */
  load(urls: readonly string[]): Promise<boolean>
  /**
   * 그림을 모두 받아 보고 정상 그림의 주소만 낸다. 넥슨이 빈 그림으로 넘긴 장과 읽지 못한 장은 빠진다.
   *
   * @returns 정상 그림의 주소. 못 받은 장은 다음에 부를 때 다시 받는다
   */
  check(urls: readonly string[]): Promise<ReadonlySet<string>>
}

/**
 * 가짜를 넣어 시험할 수 있는 어댑터.
 *
 * @example createLookFramePreloader({ createImage: () => new Image() })
 */
export function createLookFramePreloader(deps: { readonly createImage: () => PreloadImage }): LookFramePreloader {
  // 받은 그림 객체를 들고 있어야 브라우저가 메모리에서 그림을 버리지 않는다.
  const loaded = new Map<string, PreloadImage>()

  async function one(url: string): Promise<boolean> {
    if (loaded.has(url)) return true
    const image = deps.createImage()
    image.src = url
    try {
      await image.decode()
    } catch {
      return false
    }
    // 넥슨은 그림을 주지 못하면 빈 그림(256×256)으로 넘긴다. 프레임은 모두 300×300 이다.
    if (image.naturalWidth !== FIGURE_SOURCE_SIZE || image.naturalHeight !== FIGURE_SOURCE_SIZE) return false
    loaded.set(url, image)
    return true
  }

  return {
    async load(urls) {
      const results = await Promise.all(urls.map(one))
      return results.every(Boolean)
    },

    async check(urls) {
      const results = await Promise.all(urls.map(one))
      return new Set(urls.filter((_, index) => results[index]))
    },
  }
}

/** 브라우저의 그림 객체로 받는 어댑터. 정적 HTML 을 굽는 동안에는 부르지 않는다 */
export const lookFramePreloader: LookFramePreloader = createLookFramePreloader({ createImage: () => new Image() })
