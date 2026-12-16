/**
 * 대표 캐릭터 동작 그림을 브라우저 Cache Storage 에 남기고 꺼내는 어댑터.
 *
 * 넥슨 그림 응답에는 `Cache-Control` · `ETag` 가 없어 브라우저 HTTP 캐시에 남지 않는다. 그래서 받은 응답을 그림 주소를 열쇠로 직접 넣고,
 * 화면은 꺼낸 그림의 `blob:` 주소를 그린다. 움직이는 동안 네트워크에 다시 묻지 않게 하려는 것이다.
 */

/** 어댑터가 쓰는 응답의 부분. 브라우저 `Response` 가 이 모양이다 */
export interface FrameResponse {
  readonly ok: boolean
  readonly redirected: boolean
  readonly url: string
  blob(): Promise<Blob>
  clone(): FrameResponse
}

/** 어댑터가 쓰는 캐시 하나의 부분. 브라우저 `Cache` 가 이 모양이다 */
export interface FrameCache {
  match(url: string): Promise<FrameResponse | undefined>
  put(url: string, response: FrameResponse): Promise<void>
  keys(): Promise<readonly { readonly url: string }[]>
  delete(url: string): Promise<boolean>
}

/** 어댑터가 쓰는 Cache Storage 의 부분. 브라우저 `caches` 가 이 모양이다 */
export interface FrameCacheStorage {
  open(name: string): Promise<FrameCache>
}

export interface LookFrameCache {
  /**
   * 주소마다 그릴 `blob:` 주소. 없는 그림은 받아 넣는다.
   *
   * @returns 하나라도 못 받았으면 `null`. 받은 장은 넣어 두어 다시 부를 때 남은 것만 받는다
   */
  load(urls: readonly string[]): Promise<ReadonlyMap<string, string> | null>
  /**
   * 지금 그림 주소로 받지 않은 그림을 지운다. 외형이 바뀌면 넥슨이 새 그림 주소를 주어 옛 그림은 다시 쓰이지 않는다.
   *
   * @param imageUrls 추적 캐릭터마다의 지금 그림 주소(`character/basic` 의 그림 주소)
   */
  prune(imageUrls: readonly string[]): Promise<void>
}

const CACHE_NAME = 'look-frames'

/** 넥슨이 그림을 주지 못할 때 넘기는 빈 그림. 넣으면 다음에 열 때도 빈 그림으로 움직인다 */
const EMPTY_IMAGE_PATH = '/static/empty_img.png'

/** 남기지 않는 캐시. Cache Storage 를 쓸 수 없는 브라우저에서도 그림은 받아 그린다 */
const NO_CACHE: FrameCache = {
  match: async () => undefined,
  put: async () => {},
  keys: async () => [],
  delete: async () => false,
}

function usable(response: FrameResponse): boolean {
  return response.ok && !response.redirected && !response.url.endsWith(EMPTY_IMAGE_PATH)
}

/**
 * 가짜를 넣어 시험할 수 있는 어댑터.
 *
 * @example createLookFrameCache({ storage: () => caches, fetch: (url) => fetch(url), createObjectUrl: (blob) => URL.createObjectURL(blob) })
 */
export function createLookFrameCache(deps: {
  readonly storage: () => FrameCacheStorage
  readonly fetch: (url: string) => Promise<FrameResponse>
  readonly createObjectUrl: (blob: Blob) => string
}): LookFrameCache {
  // 같은 페이지에서는 같은 그림을 다시 꺼내지 않는다. `blob:` 주소가 쌓이지 않게 하려는 것이다.
  const objectUrls = new Map<string, string>()

  // 파이어폭스 사생활 보호 창은 여는 순간 거절하고, 안전하지 않은 주소에는 `caches` 가 없다.
  async function open(): Promise<FrameCache> {
    try {
      return await deps.storage().open(CACHE_NAME)
    } catch {
      return NO_CACHE
    }
  }

  async function one(cache: FrameCache, url: string): Promise<string | null> {
    const known = objectUrls.get(url)
    if (known !== undefined) return known
    let response = await cache.match(url)
    if (response === undefined) {
      const fetched = await deps.fetch(url).catch(() => null)
      if (fetched === null || !usable(fetched)) return null
      // 넣지 못해도(저장 공간 부족 등) 이번에 그릴 그림은 받았다.
      await cache.put(url, fetched.clone()).catch(() => {})
      response = fetched
    }
    const objectUrl = deps.createObjectUrl(await response.blob())
    objectUrls.set(url, objectUrl)
    return objectUrl
  }

  return {
    async load(urls) {
      const cache = await open()
      const found = await Promise.all(urls.map((url) => one(cache, url)))
      if (found.some((objectUrl) => objectUrl === null)) return null
      return new Map(urls.map((url, index) => [url, found[index] as string]))
    },

    async prune(imageUrls) {
      const cache = await open()
      // 프레임 주소는 그림 주소 뒤에 `?` 나 `&` 로 값을 붙인 것이다(`lookFrameUrl`). 이름만 겹치는 다른 그림 주소를 남기지 않게 붙임표까지 본다.
      const kept = (url: string) => imageUrls.some((imageUrl) => url.startsWith(`${imageUrl}?`) || url.startsWith(`${imageUrl}&`))
      const keys = await cache.keys()
      await Promise.all(keys.filter((request) => !kept(request.url)).map((request) => cache.delete(request.url)))
    },
  }
}

/** 브라우저의 Cache Storage 를 쓰는 어댑터. 정적 HTML 을 굽는 동안에는 부르지 않는다 */
export const lookFrameCache: LookFrameCache = createLookFrameCache({
  storage: () => caches as unknown as FrameCacheStorage,
  fetch: (url) => fetch(url) as Promise<unknown> as Promise<FrameResponse>,
  createObjectUrl: (blob) => URL.createObjectURL(blob),
})
