// 대표 캐릭터 동작 그림을 미리 받는 어댑터. 넥슨은 평범한 그림 요청에만 프레임을 주어 `<img>` 와 같은 그림 객체로 받는다.
// 300×300 이 아닌 그림(빈 그림)은 못 받은 것으로 치고, 같은 페이지에서 받은 그림은 다시 받지 않는다.
import { createLookFramePreloader, type PreloadImage } from '../web-look-frame-preload'

const frame = (value: string) => `https://open.api.nexon.com/static/maplestory/character/look/AAA?action=${value}`

/** 주소마다 정한 결과를 내는 가짜 그림 객체. 크기를 주지 않으면 300×300 으로 받힌다 */
function setup(results: Readonly<Record<string, number | 'error'>> = {}) {
  const made: string[] = []
  const createImage = (): PreloadImage => {
    const image = {
      src: '',
      naturalWidth: 0,
      naturalHeight: 0,
      decode: async () => {
        made.push(image.src)
        const result = results[image.src] ?? 300
        if (result === 'error') throw new Error('EncodingError')
        image.naturalWidth = result
        image.naturalHeight = result
      },
    }
    return image
  }
  return { made, preloader: createLookFramePreloader({ createImage }) }
}

describe('동작 그림 미리 받기', () => {
  it('다 받으면 참이고, 같은 페이지에서 다시 부르면 받지 않는다', async () => {
    const { made, preloader } = setup()
    const urls = [frame('A00.0'), frame('A00.1')]

    expect(await preloader.load(urls)).toBe(true)
    expect(await preloader.load(urls)).toBe(true)

    expect(made).toEqual(urls)
  })

  it('넥슨이 빈 그림(256×256)으로 넘기면 못 받은 것으로 치고, 다음에 다시 받는다', async () => {
    const { made, preloader } = setup({ [frame('A00.1')]: 256 })

    expect(await preloader.load([frame('A00.0'), frame('A00.1')])).toBe(false)
    await preloader.load([frame('A00.0'), frame('A00.1')])

    // 받은 장은 다시 받지 않고, 못 받은 장만 다시 받는다.
    expect(made).toEqual([frame('A00.0'), frame('A00.1'), frame('A00.1')])
  })

  it('그림을 읽지 못하면 못 받은 것으로 친다', async () => {
    const { preloader } = setup({ [frame('A00.0')]: 'error' })

    expect(await preloader.load([frame('A00.0')])).toBe(false)
  })

  it('정상 그림 주소만 골라 낸다. 빈 그림과 읽지 못한 그림은 빠진다', async () => {
    const { preloader } = setup({ [frame('A00.1')]: 256, [frame('A00.2')]: 'error' })

    const good = await preloader.check([frame('A00.0'), frame('A00.1'), frame('A00.2')])

    expect([...good]).toEqual([frame('A00.0')])
  })
})
