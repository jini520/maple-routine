import { readAssetPack } from '../asset-pack'

const ascii = (text: string) => Uint8Array.from(text, (char) => char.charCodeAt(0))

/** 서버가 만드는 모양 그대로 묶는다. `MRPK` · 머리 길이(u32 LE) · 머리 JSON · 이은 바이트. */
function packOf(entries: Array<[string, number[]]>, header = JSON.stringify(entries.map(([name, body]) => [name, body.length]))): Uint8Array {
  const head = ascii(header)
  const length = [head.length & 0xff, (head.length >> 8) & 0xff, (head.length >> 16) & 0xff, (head.length >>> 24) & 0xff]
  return Uint8Array.from([...ascii('MRPK'), ...length, ...head, ...entries.flatMap(([, body]) => body)])
}

describe('readAssetPack', () => {
  it('머리에 적은 차례대로 바이트를 나눠 파일 이름마다 준다', () => {
    const members = readAssetPack(
      packOf([
        ['a.png', [1, 2, 3]],
        ['b.webp', [4]],
        ['c.jpg', [5, 6]],
      ]),
    )

    expect(members).not.toBeNull()
    expect([...members!.keys()]).toEqual(['a.png', 'b.webp', 'c.jpg'])
    expect([...members!.get('a.png')!]).toEqual([1, 2, 3])
    expect([...members!.get('b.webp')!]).toEqual([4])
    expect([...members!.get('c.jpg')!]).toEqual([5, 6])
  })

  it('머리 길이가 1바이트를 넘어도 읽는다', () => {
    const entries = Array.from({ length: 40 }, (_, i): [string, number[]] => [`${String(i).padStart(64, '0')}.png`, [i]])
    const members = readAssetPack(packOf(entries))

    expect(members?.size).toBe(40)
    expect([...members!.get(`${'0'.repeat(62)}39.png`)!]).toEqual([39])
  })

  // 묶음이 깨지면 앱은 그 그림들을 한 장씩 받는다. 어긋난 바이트를 그림으로 쓰면 이름을 믿는 기기에 틀린 그림이 남는다.
  it('머리말 · 머리 길이 · 머리 JSON 이 어긋나거나, 바이트가 모자라거나 남으면 null 이다', () => {
    const good = packOf([['a.png', [1, 2]]])
    expect(readAssetPack(good)).not.toBeNull()

    expect(readAssetPack(new Uint8Array(0))).toBeNull()
    expect(readAssetPack(Uint8Array.from([...ascii('MRPX'), ...good.slice(4)]))).toBeNull()
    expect(readAssetPack(Uint8Array.from([...good.slice(0, 4), 0xff, 0xff, 0, 0, ...good.slice(8)]))).toBeNull()
    expect(readAssetPack(packOf([['a.png', [1, 2]]], '{"a.png":2}'))).toBeNull()
    expect(readAssetPack(packOf([['a.png', [1, 2]]], '[["a.png",2]'))).toBeNull()
    expect(readAssetPack(packOf([['a.png', [1, 2]]], '[["a.png",-2]]'))).toBeNull()
    expect(readAssetPack(packOf([['a.png', [1, 2]]], '[["a.png",2],["a.png",0]]'))).toBeNull()
    expect(readAssetPack(good.slice(0, good.length - 1))).toBeNull()
    expect(readAssetPack(Uint8Array.from([...good, 9]))).toBeNull()
  })
})
