import { assetFilesTable, assetImage, parseAssetFiles } from '../asset-files'

const SHA = 'a'.repeat(64)
const row = (id: string, sha = SHA) => ({ id, file: `${sha}.webp`, sha256: sha, sizeBytes: 10, width: 4, height: 2 })

describe('parseAssetFiles', () => {
  // 내용이 같은 그림은 여러 줄일 수 있어 해시는 겹쳐도 된다. 줄 id 로만 가린다.
  it('id 가 없거나 겹치거나, 파일 이름이 해시와 다르거나, 크기가 없으면 표 전체를 버리고, 해시가 같은 줄은 받는다', () => {
    expect(parseAssetFiles({ updatedAt: 't', files: [row('a1')] })?.files).toHaveLength(1)
    expect(parseAssetFiles({ updatedAt: 't', files: [{ ...row('a1'), id: '' }] })).toBeNull()
    expect(parseAssetFiles({ updatedAt: 't', files: [row('a1'), row('a1')] })).toBeNull()
    expect(parseAssetFiles({ updatedAt: 't', files: [{ ...row('a1'), file: `${'b'.repeat(64)}.webp` }] })).toBeNull()
    expect(parseAssetFiles({ updatedAt: 't', files: [{ ...row('a1'), width: 0 }] })).toBeNull()
    expect(parseAssetFiles({ updatedAt: 't', files: [{ ...row('a1'), sizeBytes: 0 }] })).toBeNull()
    expect(parseAssetFiles({ updatedAt: 't', files: [row('a1'), row('a2')] })?.files).toHaveLength(2)
  })

  // 묶음은 받는 길을 빠르게 할 뿐이라 없어도 한 장씩 받으면 된다. 묶음이 어긋났다고 그림 목록까지 버리면 앱이 잠긴다.
  it('작은 그림 묶음을 읽고, 형식을 어긴 묶음은 뺀 채 목록은 쓴다', () => {
    const pack = { file: `${'c'.repeat(64)}.pack`, sha256: 'c'.repeat(64), sizeBytes: 50, count: 3, maxFileBytes: 16_384 }
    const withPack = (value: unknown) => parseAssetFiles({ updatedAt: 't', files: [row('a1')], pack: value })

    expect(withPack(pack)?.pack).toEqual(pack)
    for (const broken of [
      null,
      'x',
      { ...pack, file: `${'c'.repeat(64)}.webp` },
      { ...pack, sha256: 'd'.repeat(64) },
      { ...pack, sizeBytes: 0 },
      { ...pack, count: 1.5 },
      { ...pack, maxFileBytes: undefined },
    ]) {
      expect(withPack(broken)).toEqual({ updatedAt: 't', files: [row('a1')] })
    }
  })
})

describe('parseAssetFiles 의 타일 그림 목록', () => {
  // 타일 그림이 없으면 카드 그림을 깔면 된다. 그 목록이 어긋났다고 나머지까지 버리면 앱이 잠긴다. id 가 겹치면 어느 그림인지 가를 수 없다.
  it('타일 그림 목록을 읽고, 형식을 어기거나 나머지 목록과 id 가 겹치는 목록은 뺀 채 나머지 목록은 쓴다', () => {
    const tile = row('cut:boss_portrait_tile:a1', 'd'.repeat(64))
    expect(parseAssetFiles({ updatedAt: 't', files: [row('a1')], webFiles: [tile] })?.webFiles).toEqual([tile])
    for (const broken of ['x', [{ ...tile, id: '' }], [tile, tile], [row('a1')]]) {
      expect(parseAssetFiles({ updatedAt: 't', files: [row('a1')], webFiles: broken })).toEqual({ updatedAt: 't', files: [row('a1')] })
    }
  })
})

describe('assetImage', () => {
  afterEach(() => assetFilesTable.set({ updatedAt: null, files: [] }))

  it('그림 id 로 기기 파일을 찾고, 모르는 id 와 빈 칸은 null 이다. 같은 그림은 같은 객체다', () => {
    assetFilesTable.set(parseAssetFiles({ updatedAt: 't', files: [row('a1')] })!)
    expect(assetImage('a1')).toEqual({ uri: `${SHA}.webp`, width: 4, height: 2 })
    expect(assetImage('a1')).toBe(assetImage('a1'))
    expect(assetImage('nope')).toBeNull()
    expect(assetImage(undefined)).toBeNull()
  })
})
