// 작은 그림 묶음을 받고 꺼내 쓰는 길을 본다. 목으로 흉내 내는 것은 파일 시스템 그 자체(주소 → 바이트 맵)와 서버(주소 → 바이트)다.
// 묶음 파일이 그림 디렉터리에 남으면 목록에 끼고, 반쯤 쓴 그림이 제 이름으로 남으면 다음 실행이 받은 것으로 믿는다.

// 이름의 `mock` 접두사는 필수다. `jest.mock` 팩토리는 호출부보다 위로 끌어올려지므로 그 접두사가 붙은 것만 바깥 변수로 쓴다.
const mockDisk = new Map<string, Uint8Array>()
const mockServer = new Map<string, Uint8Array>()
const mockWrites: string[] = []

jest.mock('expo-file-system', () => {
  const uriOf = (parent: { uri: string }, name: string) => `${parent.uri.replace(/\/$/, '')}/${name}`
  class Directory {
    uri: string
    constructor(parent: { uri: string }, name: string) {
      this.uri = `${uriOf(parent, name)}/`
    }
    get exists() {
      return [...mockDisk.keys()].some((uri) => uri.startsWith(this.uri))
    }
    create() {}
    list() {
      return [...mockDisk.keys()]
        .filter((uri) => uri.startsWith(this.uri) && !uri.slice(this.uri.length).includes('/'))
        .map((uri) => new File({ uri: this.uri }, uri.slice(this.uri.length)))
    }
  }
  class File {
    uri: string
    name: string
    constructor(parent: { uri: string }, name: string) {
      this.uri = uriOf(parent, name)
      this.name = name
    }
    get exists() {
      return mockDisk.has(this.uri)
    }
    delete() {
      mockDisk.delete(this.uri)
    }
    write(bytes: Uint8Array) {
      mockWrites.push(this.uri)
      mockDisk.set(this.uri, Uint8Array.from(bytes))
    }
    async bytes() {
      return mockDisk.get(this.uri)!
    }
    async move(target: File, options?: { overwrite?: boolean }) {
      if (mockDisk.has(target.uri) && options?.overwrite !== true) throw new Error('이미 있다')
      mockDisk.set(target.uri, mockDisk.get(this.uri)!)
      mockDisk.delete(this.uri)
      this.uri = target.uri
    }
    static async downloadFileAsync(url: string, file: File) {
      const body = mockServer.get(url)
      if (body === undefined) throw new Error('404')
      mockDisk.set(file.uri, body)
      return file
    }
  }
  return { Directory, File, Paths: { document: { uri: 'file:///doc/' }, cache: { uri: 'file:///cache/' } } }
})

jest.mock('expo-crypto', () => ({
  CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
  digest: async (_: string, bytes: Uint8Array) =>
    Uint8Array.from(jest.requireActual<typeof import('node:crypto')>('node:crypto').createHash('sha256').update(bytes).digest()).buffer,
}))

import { createHash } from 'node:crypto'

import { rnAssetFilesPort } from '../rn-asset-files'

const sha = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
const PACK = Uint8Array.from([1, 2, 3, 4])
const URL = 'https://test/assets/pack.pack'

beforeEach(() => {
  mockDisk.clear()
  mockServer.clear()
  mockWrites.length = 0
})

describe('rnAssetFilesPort.downloadPack', () => {
  it('해시가 같으면 받은 바이트를 주고, 묶음 파일은 기기에 남기지 않는다', async () => {
    mockServer.set(URL, PACK)

    await expect(rnAssetFilesPort.downloadPack!(URL, sha(PACK))).resolves.toEqual(PACK)
    expect([...mockDisk.keys()]).toEqual([])
  })

  it('해시가 다르면 던지고 받은 묶음을 지운다', async () => {
    mockServer.set(URL, PACK)

    await expect(rnAssetFilesPort.downloadPack!(URL, 'f'.repeat(64))).rejects.toThrow()
    expect([...mockDisk.keys()]).toEqual([])
  })
})

describe('rnAssetFilesPort.save', () => {
  it('그림을 임시 이름에 쓴 뒤 그림 디렉터리에 제 이름으로 옮기고, 있던 파일은 덮는다', async () => {
    const name = `${'a'.repeat(64)}.webp`
    mockDisk.set(`file:///doc/game-assets/${name}`, Uint8Array.from([9]))

    await rnAssetFilesPort.save!(name, Uint8Array.from([7, 7]))

    expect(mockWrites).toEqual([`file:///doc/game-assets/${name}.part`])
    expect([...mockDisk.entries()]).toEqual([[`file:///doc/game-assets/${name}`, Uint8Array.from([7, 7])]])
    await expect(rnAssetFilesPort.list()).resolves.toEqual([name])
  })
})
