// 대표 캐릭터 위젯의 움직임. 언제 무엇을 받고, 언제 움직이고 멈추는가를 본다. 무엇을 하는지는 `figure-motion` 테스트가 본다.

// 모션 줄이기는 분기로만 관측된다(`components/__tests__/reduced-motion.ts`).
jest.mock('react-native-reanimated', () =>
  // 팩토리는 import 위로 끌어올려져 **밖의 값을 참조할 수 없다**. `require` 로만 된다.
  require('../../../../components/__tests__/reduced-motion').reanimatedWithReducedMotion(),
)
import { mockReducedMotion } from '../../../../components/__tests__/reduced-motion'

import { focusManager } from '@tanstack/react-query'
import { act, fireEvent } from '@testing-library/react-native'
import { Image } from 'expo-image'

import { flattenStyle, renderAtom } from '../../../../components/__tests__/render-atom'
import { DEFAULT_FIGURE_MOTION } from '@maple-routine/core/features/figure-motion/config'
import { lookFrameUrl } from '@maple-routine/core/lib/character-look'
import { RETRY_DELAY_MS } from '../../../../hooks/useRetryAfterFailure'
import { useScreenFocused } from '../../../../hooks/useScreenFocused'
import type { FigureMotion, LookFrame } from '@maple-routine/core/types/figure-motion'
import { SHEET_FRAMES, figureFrames } from '@maple-routine/core/features/figure-motion/steps'
import { RepresentativeCharacterWidget } from '../RepresentativeCharacterWidget'
import { FIGURE_CACHE_POLICY } from '../useFigureStep'
import { 대표_캐릭터, 뷰모델 } from './widget-fixture'

jest.mock('../../../../hooks/useScreenFocused', () => ({ useScreenFocused: jest.fn() }))
// 시트 안은 시트 테스트가 본다. 여기서는 열리는지만 본다.
jest.mock('../../FigureMotionSheet', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native')
  return { FigureMotionSheet: () => <View testID="figure-motion-sheet" /> }
})

/** 가짜 디스크 캐시. 주소마다 캐시 파일의 바이트를 둔다. 없는 주소는 디스크에 없다 */
const mockDisk = new Map<string, Uint8Array>()
/** 캐시 파일을 지운 주소 */
const mockDeleted: string[] = []
const CACHE_DIR = '/cache/'

// 캐시 파일은 `Image.getCachePathAsync` 가 준 경로로 연다. 경로에서 주소를 되찾아 가짜 디스크를 읽는다.
jest.mock('expo-file-system', () => ({
  File: class {
    private readonly url: string
    constructor(uri: string) {
      this.url = decodeURIComponent(uri.replace('file:///cache/', ''))
    }
    get exists(): boolean {
      return mockDisk.has(this.url)
    }
    delete(): void {
      mockDisk.delete(this.url)
      mockDeleted.push(this.url)
    }
    async bytes(): Promise<Uint8Array> {
      const bytes = mockDisk.get(this.url)
      if (!bytes) throw new Error('없는 파일')
      return bytes
    }
  },
}))

const prefetch = jest.spyOn(Image, 'prefetch') as unknown as jest.Mock
const cachePath = jest.spyOn(Image, 'getCachePathAsync')

/** 가로 · 세로가 그 크기인 PNG 의 머리(서명과 IHDR) */
function png(width: number, height: number): Uint8Array {
  const bytes = new Uint8Array(33)
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52])
  const view = new DataView(bytes.buffer)
  view.setUint32(16, width)
  view.setUint32(20, height)
  return bytes
}

/** 넥슨 프레임. 300×300 이다 */
const FRAME = png(300, 300)
/** 넥슨이 프레임을 못 줄 때 넘기는 빈 그림. 256×256 이다 */
const EMPTY = png(256, 256)

/** 받은 그림을 가짜 디스크에 남기는 받기. `그림` 이 주소마다 받는 바이트를 정한다 */
function 받으면디스크에남는다(그림: (url: string) => Uint8Array = () => FRAME): void {
  prefetch.mockImplementation(async (urls: string[]) => {
    urls.forEach((url) => mockDisk.set(url, 그림(url)))
    return true
  })
}

const 찌르기: FigureMotion = { actions: ['A24'], emotions: ['E02'], durationMs: 5000, rest: false }

type View = Awaited<ReturnType<typeof renderAtom>>

async function 위젯(representative = 대표_캐릭터): Promise<View> {
  const view = await renderAtom(<RepresentativeCharacterWidget data={뷰모델({ representative })} />)
  // 미리 받기가 끝나는 것을 기다린다.
  await act(async () => {
    await jest.advanceTimersByTimeAsync(0)
  })
  return view
}

function 층(view: View): ReturnType<View['getAllByTestId']> {
  return view.queryAllByTestId(/^representative-figure-A\d\d\./)
}

function 보이는그림(view: View): string[] {
  return 층(view)
    .filter((node) => flattenStyle(node.props.style).opacity === 1)
    .map((node) => String(node.props.testID).replace('representative-figure-', ''))
}

function 주소들(imageUrl: string, frames: readonly LookFrame[]): string[] {
  return frames.map((frame) => lookFrameUrl(imageUrl, frame))
}

/** 깜빡임 간격이 3.5초가 되는 무작위 값. 7.5초 동안 깜빡임이 꼭 든다 */
const RANDOM_VALUE = 0.5

beforeEach(() => {
  jest.useFakeTimers()
  jest.clearAllMocks()
  mockReducedMotion(false)
  jest.mocked(useScreenFocused).mockReturnValue(true)
  prefetch.mockResolvedValue(true)
  mockDisk.clear()
  mockDeleted.length = 0
  cachePath.mockImplementation(async (url) => (mockDisk.has(url) ? `${CACHE_DIR}${encodeURIComponent(url)}` : null))
})

afterEach(() => {
  jest.useRealTimers()
})

describe('그림 받기', () => {
  it('고른 조합의 그림을 한 번에 받는다', async () => {
    await 위젯({ ...대표_캐릭터, motion: 찌르기 })

    expect(prefetch.mock.calls[0][0]).toEqual(주소들(대표_캐릭터.imageUrl, figureFrames(찌르기)))
  })

  // 시트를 열기 전에 미리 다 받아 둔다(사용자 지정). 칸 그림은 조합이 없어 캐릭터마다 일정하다.
  it('시트의 칸 그림도 미리 받는다', async () => {
    await 위젯()

    expect(prefetch.mock.calls.map((call) => call[0])).toContainEqual(주소들(대표_캐릭터.imageUrl, SHEET_FRAMES))
  })

  // 넥슨 응답에는 캐시 지시가 없다. 디스크에 남기지 않으면 앱을 켤 때마다 또 받는다.
  it('받은 그림을 기기 디스크에 남기고 화면도 같은 캐시를 읽는다', async () => {
    const view = await 위젯()

    expect(FIGURE_CACHE_POLICY).toBe('memory-disk')
    prefetch.mock.calls.forEach((call) => {
      expect(call[1]).toBe(FIGURE_CACHE_POLICY)
    })
    층(view).forEach((node) => {
      expect(node.props.cachePolicy).toBe(FIGURE_CACHE_POLICY)
    })
  })

  // 그때그때 받으면 네트워크가 없을 때 그림이 안 보인다(사용자 지정).
  it('움직이는 동안 그림을 새로 받지 않는다', async () => {
    await 위젯({ ...대표_캐릭터, motion: { ...찌르기, actions: ['A24', 'A03', 'A06'], rest: true } })
    const 받은횟수 = prefetch.mock.calls.length

    await act(async () => {
      await jest.advanceTimersByTimeAsync(120000)
    })

    expect(prefetch.mock.calls.length).toBe(받은횟수)
  })
})

describe('움직임', () => {
  // 그림을 그때 갈아 끼우면 다시 그리는 동안 깜빡인다.
  it('그림을 겹쳐 깔고 한 장만 보인다', async () => {
    const view = await 위젯()

    expect(층(view).length).toBeGreaterThan(1)
    expect(보이는그림(view)).toHaveLength(1)
  })

  it('고른 행동과 표정으로 움직인다', async () => {
    const view = await 위젯({ ...대표_캐릭터, motion: 찌르기 })
    const seen = new Set<string>()

    for (let tick = 0; tick < 100; tick += 1) {
      await act(async () => {
        await jest.advanceTimersByTimeAsync(50)
      })
      보이는그림(view).forEach((key) => seen.add(key))
    }

    expect([...seen].sort()).toEqual(['A24.0|E02.0', 'A24.1|E02.0'])
  })

  // 깜빡임 간격과 동작 길이가 무작위라, 무작위를 고정하지 않으면 7.5초 안에 깜빡임이 들지 않는 판이 가끔 나온다.
  it('고르지 않은 캐릭터는 서기 1 로 서 있고 사이사이 눈을 깜빡인다', async () => {
    const random = jest.spyOn(Math, 'random').mockReturnValue(RANDOM_VALUE)
    const view = await 위젯()
    const seen = new Set<string>()

    for (let tick = 0; tick < 300; tick += 1) {
      await act(async () => {
        await jest.advanceTimersByTimeAsync(25)
      })
      보이는그림(view).forEach((key) => seen.add(key))
    }
    random.mockRestore()

    expect([...seen].every((key) => key.startsWith('A00.'))).toBe(true)
    expect([...seen].some((key) => key.endsWith('|E06.1'))).toBe(true)
  })

  // 무기가 글자 위로 지나가게 한다(사용자 지정). 그림 칸에서 잘리거나 글자 뒤로 가면 안 된다.
  it('그림 칸에서 자르지 않고 글자 열 위에 그린다', async () => {
    const view = await 위젯()

    expect(flattenStyle(view.getByTestId('representative-figure-frame').props.style).overflow).toBe('visible')
    expect(flattenStyle(view.getByTestId('representative-figure-box').props.style).zIndex).toBeGreaterThan(0)
  })

  // 넥슨 그림은 모든 프레임이 같은 발 자리에 선다. 머리를 붙잡으면 발이 미끄러진다(사용자 지정).
  it('모든 그림을 같은 자리에 둔다', async () => {
    const view = await 위젯({ ...대표_캐릭터, motion: 찌르기 })
    const left = new Set(층(view).map((node) => flattenStyle(node.props.style).left))

    expect(left.size).toBe(1)
  })
})

// `Image.prefetch` 는 iOS 에서 캐시를 안 보고 항상 받는다. 실기기에서 앱을 켤 때마다 다시 받았다.
describe('이미 받은 그림', () => {
  const 모든주소 = 주소들(대표_캐릭터.imageUrl, [...figureFrames(DEFAULT_FIGURE_MOTION), ...SHEET_FRAMES])

  it('디스크에 다 있으면 받지 않고 바로 움직인다', async () => {
    모든주소.forEach((url) => mockDisk.set(url, FRAME))

    const view = await 위젯()

    expect(prefetch).not.toHaveBeenCalled()
    expect(층(view).length).toBeGreaterThan(0)
  })

  it('디스크에 없는 그림만 받는다', async () => {
    const 없는주소 = lookFrameUrl(대표_캐릭터.imageUrl, { action: 'A00', frame: 1, emotion: 'E00', emotionFrame: 0 })
    모든주소.filter((url) => url !== 없는주소).forEach((url) => mockDisk.set(url, FRAME))

    await 위젯()

    expect(prefetch.mock.calls[0][0]).toEqual([없는주소])
  })
})

// 넥슨은 프레임을 못 주면 빈 그림으로 넘기고, 그 그림이 프레임 주소로 디스크에 남는다. 거르지 않으면 회색 그림 표시가 움직인다.
describe('300×300 이 아닌 그림', () => {
  const 위젯주소 = 주소들(대표_캐릭터.imageUrl, figureFrames(DEFAULT_FIGURE_MOTION))
  const 빈그림주소 = 위젯주소[0]

  it('디스크에 있던 빈 그림은 지우고 다시 받아 움직인다', async () => {
    위젯주소.forEach((url) => mockDisk.set(url, url === 빈그림주소 ? EMPTY : FRAME))
    받으면디스크에남는다()

    const view = await 위젯()

    expect(mockDeleted).toEqual([빈그림주소])
    expect(prefetch.mock.calls[0][0]).toEqual([빈그림주소])
    expect(층(view).length).toBeGreaterThan(0)
  })

  it('받은 그림이 빈 그림이면 지우고 움직이지 않다가, 3초 뒤에 다시 받아 움직인다', async () => {
    let 빈그림을준다 = true
    받으면디스크에남는다((url) => (url === 빈그림주소 && 빈그림을준다 ? EMPTY : FRAME))

    const view = await 위젯()

    expect(층(view)).toHaveLength(0)
    expect(mockDeleted).toEqual([빈그림주소])
    expect(mockDisk.has(빈그림주소)).toBe(false)

    빈그림을준다 = false
    await act(async () => {
      await jest.advanceTimersByTimeAsync(RETRY_DELAY_MS)
    })

    expect(층(view).length).toBeGreaterThan(0)
  })

  it('PNG 가 아닌 파일도 지우고 다시 받는다', async () => {
    위젯주소.forEach((url) => mockDisk.set(url, url === 빈그림주소 ? new Uint8Array([0xff, 0xd8, 0xff, 0xe0]) : FRAME))
    받으면디스크에남는다()

    await 위젯()

    expect(mockDeleted).toEqual([빈그림주소])
    expect(prefetch.mock.calls[0][0]).toEqual([빈그림주소])
  })
})

// 외형이 바뀌면 `character/basic` 이 새 주소를 준다. 옛 주소는 옛 모습을 계속 주므로 주소가 곧 그 모습이다.
describe('캐릭터 그림이 바뀌면', () => {
  it('새 모습의 기본 그림이 먼저 서고, 새 그림을 받은 뒤 움직인다', async () => {
    const view = await 위젯()
    const 새주소 = 'https://example.test/new.png?wmotion=W02'
    let 받기끝: (ready: boolean) => void = () => {}
    prefetch.mockClear()
    prefetch.mockImplementation(
      () =>
        new Promise<boolean>((resolve) => {
          받기끝 = resolve
        }),
    )

    await view.rerender(
      <RepresentativeCharacterWidget data={뷰모델({ representative: { ...대표_캐릭터, imageUrl: 새주소 } })} />,
    )
    await act(async () => {
      await jest.advanceTimersByTimeAsync(0)
    })

    expect(view.getByTestId('representative-figure').props.source).toEqual([{ uri: 새주소 }])
    expect(prefetch.mock.calls[0][0]).toEqual(주소들(새주소, figureFrames(DEFAULT_FIGURE_MOTION)))

    await act(async () => {
      받기끝(true)
      await jest.advanceTimersByTimeAsync(0)
    })

    expect(JSON.stringify(층(view)[0].props.source)).toContain(`${새주소}&action=A00.`)
  })
})

describe('움직이지 않을 때', () => {
  it('그림을 하나라도 못 받으면 기본 그림 한 장이다', async () => {
    prefetch.mockResolvedValue(false)

    const view = await 위젯()

    expect(view.getByTestId('representative-figure')).toBeTruthy()
    expect(층(view)).toHaveLength(0)
  })

  it('받기가 실패해도 기본 그림 한 장이다', async () => {
    prefetch.mockRejectedValue(new Error('offline'))

    const view = await 위젯()

    expect(view.getByTestId('representative-figure')).toBeTruthy()
  })

  it('디스크 확인이 실패해도 기본 그림 한 장이다', async () => {
    cachePath.mockRejectedValue(new Error('cache'))

    const view = await 위젯()

    expect(view.getByTestId('representative-figure')).toBeTruthy()
  })

  it('움직임 줄이기면 위젯 그림은 받지 않고 기본 그림 한 장이다', async () => {
    mockReducedMotion(true)

    const view = await 위젯()

    expect(prefetch.mock.calls.map((call) => call[0])).not.toContainEqual(
      주소들(대표_캐릭터.imageUrl, figureFrames(DEFAULT_FIGURE_MOTION)),
    )
    expect(view.getByTestId('representative-figure')).toBeTruthy()
  })

  // 조회 불가면 동작 프레임 대신 흰 실루엣이 멈춰 선다.
  it('조회 불가 캐릭터는 아무것도 받지 않는다', async () => {
    const view = await 위젯({ ...대표_캐릭터, unavailable: true })

    expect(prefetch).not.toHaveBeenCalled()
    expect(view.getByTestId('representative-figure-unknown')).toBeTruthy()
  })

  it('화면이 안 보이면 한 그림에 멈춘다', async () => {
    jest.mocked(useScreenFocused).mockReturnValue(false)
    const view = await 위젯({ ...대표_캐릭터, motion: 찌르기 })
    const 처음 = 보이는그림(view)

    await act(async () => {
      await jest.advanceTimersByTimeAsync(20000)
    })

    expect(처음).toEqual(['A24.0|E02.0'])
    expect(보이는그림(view)).toEqual(처음)
  })
})

// 한 번 못 받은 뒤 다시 받지 않으면 앱을 다시 켤 때까지 움직이지 않는다. 다시 받는 때는 얼굴 그림과 같다.
describe('못 받은 그림', () => {
  const 위젯그림 = JSON.stringify(주소들(대표_캐릭터.imageUrl, figureFrames(DEFAULT_FIGURE_MOTION)))

  /** 위젯 그림 받기를 `실패횟수` 번 실패시킨다. 시트 칸 그림은 받는다. */
  function 위젯그림받기가실패한다(실패횟수: number): void {
    let 남은실패 = 실패횟수
    prefetch.mockImplementation(async (urls: string[]) => {
      if (JSON.stringify(urls) !== 위젯그림 || 남은실패 === 0) return true
      남은실패 -= 1
      return false
    })
  }

  afterEach(() => {
    // 포커스 값은 싱글턴에 남는다. 다음 테스트의 복귀가 변화로 안 잡힌다.
    focusManager.setFocused(undefined)
  })

  it('못 받으면 3초 뒤에 다시 받아 움직인다', async () => {
    위젯그림받기가실패한다(1)
    const view = await 위젯()
    expect(층(view)).toHaveLength(0)

    await act(async () => {
      await jest.advanceTimersByTimeAsync(RETRY_DELAY_MS)
    })

    expect(층(view).length).toBeGreaterThan(0)
  })

  it('3초 뒤에도 못 받으면 앱이 포그라운드로 돌아올 때 다시 받아 움직인다', async () => {
    위젯그림받기가실패한다(2)
    const view = await 위젯()
    await act(async () => {
      await jest.advanceTimersByTimeAsync(RETRY_DELAY_MS * 10)
    })
    expect(층(view)).toHaveLength(0)

    await act(async () => {
      focusManager.setFocused(false)
      focusManager.setFocused(true)
      await jest.advanceTimersByTimeAsync(0)
    })

    expect(층(view).length).toBeGreaterThan(0)
  })
})

describe('동작 고르기 시트', () => {
  it('그림 칸을 누르면 시트가 열린다', async () => {
    const view = await 위젯()

    expect(view.queryByTestId('figure-motion-sheet')).toBeNull()
    await fireEvent.press(view.getByTestId('representative-figure-press'))

    expect(view.getByTestId('figure-motion-sheet')).toBeTruthy()
  })

  // 휘두르는 무기가 글자 위로 나간다. 그림이 터치를 받으면 글자 쪽을 눌러도 시트가 열린다.
  it('그림은 터치를 받지 않고, 누르는 곳은 그림 칸뿐이다', async () => {
    const view = await 위젯()

    expect(view.getByTestId('representative-figure-layer').props.pointerEvents).toBe('none')
  })

  // 실루엣은 멈춰 서 있어 고른 동작을 보여 줄 수 없다(사용자 지정).
  it('조회 불가로 실루엣이 서 있으면 누를 곳이 없다', async () => {
    const view = await 위젯({ ...대표_캐릭터, unavailable: true })

    expect(view.queryByTestId('representative-figure-press')).toBeNull()
  })
})
