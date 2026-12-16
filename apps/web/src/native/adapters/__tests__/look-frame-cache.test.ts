// 대표 캐릭터 동작 그림을 브라우저에 남기는 어댑터. 넥슨 응답은 HTTP 캐시에 남지 않아, 받은 그림을 Cache Storage 에 넣고 다음 방문에는 거기서 꺼낸다.
// 빈 그림으로 넘어간 응답은 넣지 않고, 추적 캐릭터의 지금 그림 주소가 아닌 그림은 지운다.
import { createLookFrameCache, type FrameCacheStorage, type FrameResponse } from '../look-frame-cache'

const BASE = 'https://open.api.nexon.com/static/maplestory/character/look/AAA'
const OTHER = 'https://open.api.nexon.com/static/maplestory/character/look/BBB'
const frame = (base: string, value: string) => `${base}?action=${value}`

function response(url: string, overrides: Partial<FrameResponse> = {}): FrameResponse {
  const blob = new Blob([url], { type: 'image/png' })
  const made: FrameResponse = { ok: true, redirected: false, url, blob: async () => blob, clone: () => made, ...overrides }
  return made
}

/** 이름마다 주소 → 응답을 든 가짜 Cache Storage */
function fakeStorage(): FrameCacheStorage & { stored: Map<string, FrameResponse> } {
  const stored = new Map<string, FrameResponse>()
  return {
    stored,
    open: async () => ({
      match: async (url: string) => stored.get(url),
      put: async (url: string, value: FrameResponse) => {
        stored.set(url, value)
      },
      keys: async () => [...stored.keys()].map((url) => ({ url })),
      delete: async (url: string) => stored.delete(url),
    }),
  }
}

function setup(fetchFrame: (url: string) => Promise<FrameResponse> = async (url) => response(url)) {
  const storage = fakeStorage()
  const fetch = jest.fn(fetchFrame)
  let made = 0
  const createObjectUrl = jest.fn(() => `blob:frame-${(made += 1)}`)
  return { storage, fetch, createObjectUrl, cache: () => createLookFrameCache({ storage: () => storage, fetch, createObjectUrl }) }
}

describe('받은 그림을 남기기', () => {
  it('처음에는 받아 넣고, 다음 방문에는 받지 않고 넣어 둔 것을 꺼낸다', async () => {
    const { storage, fetch, cache } = setup()
    const urls = [frame(BASE, 'A00.0'), frame(BASE, 'A00.1')]

    const first = await cache().load(urls)
    expect(fetch).toHaveBeenCalledTimes(2)
    expect([...storage.stored.keys()]).toEqual(urls)
    expect(first === null ? [] : urls.map((url) => first.get(url))).toEqual(['blob:frame-1', 'blob:frame-2'])

    // 새 페이지는 메모리가 비어 있어 Cache Storage 에서 꺼낸다.
    const second = await cache().load(urls)
    expect(fetch).toHaveBeenCalledTimes(2)
    expect(second?.size).toBe(2)
  })

  it('같은 페이지에서 다시 부르면 그림 주소를 새로 만들지 않는다', async () => {
    const { createObjectUrl, cache } = setup()
    const shared = cache()
    const urls = [frame(BASE, 'A00.0')]

    await shared.load(urls)
    await shared.load(urls)

    expect(createObjectUrl).toHaveBeenCalledTimes(1)
  })

  it('빈 그림으로 넘어간 응답은 넣지 않고 못 받은 것으로 친다', async () => {
    const { storage, cache } = setup(async (url) =>
      url.endsWith('A00.1') ? response('https://open.api.nexon.com/static/empty_img.png', { redirected: true }) : response(url),
    )

    const loaded = await cache().load([frame(BASE, 'A00.0'), frame(BASE, 'A00.1')])

    expect(loaded).toBeNull()
    // 받은 장은 넣어 두어 다시 받을 때 남은 것만 받는다.
    expect([...storage.stored.keys()]).toEqual([frame(BASE, 'A00.0')])
  })

  it.each([
    ['실패 응답', async () => response('x', { ok: false })],
    ['네트워크 오류', async (): Promise<FrameResponse> => Promise.reject(new TypeError('Failed to fetch'))],
  ])('%s 이면 못 받은 것으로 친다', async (_name, failing) => {
    const { storage, cache } = setup(failing)

    expect(await cache().load([frame(BASE, 'A00.0')])).toBeNull()
    expect(storage.stored.size).toBe(0)
  })
})

describe('Cache Storage 를 쓸 수 없는 브라우저', () => {
  // 파이어폭스 사생활 보호 창은 여는 순간 거절하고, 안전하지 않은 주소에는 `caches` 가 없다.
  it.each([
    ['열기를 거절할 때', () => ({ open: () => Promise.reject(new DOMException('denied', 'SecurityError')) })],
    ['`caches` 가 없을 때', (): FrameCacheStorage => {
      throw new ReferenceError('caches is not defined')
    }],
  ])('%s 남기지 않고 받아서 그린다', async (_name, storage) => {
    const fetch = jest.fn(async (url: string) => response(url))
    const cache = createLookFrameCache({ storage, fetch, createObjectUrl: () => 'blob:frame' })

    expect((await cache.load([frame(BASE, 'A00.0')]))?.size).toBe(1)
    await expect(cache.prune([BASE])).resolves.toBeUndefined()
  })
})

describe('옛 그림 지우기', () => {
  it('추적 캐릭터의 지금 그림 주소로 받지 않은 그림을 지운다', async () => {
    const { storage, cache } = setup()
    await cache().load([frame(BASE, 'A00.0'), frame(OTHER, 'A00.0'), frame(`${BASE}OLD`, 'A00.0')])

    await cache().prune([BASE])

    expect([...storage.stored.keys()]).toEqual([frame(BASE, 'A00.0')])
  })
})
