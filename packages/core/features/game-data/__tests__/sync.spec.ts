jest.mock('../../../server/game-data', () => ({
  __esModule: true,
  fetchGameData: jest.fn(),
  assetFileUrl: (file: string) => `https://test/assets/${file}`,
}))
jest.mock('../../../storage/game-data-copy', () => ({
  __esModule: true,
  loadGameDataCopy: jest.fn(),
  saveGameDataCopy: jest.fn(),
  clearGameDataCopy: jest.fn(),
}))

import { act, renderHook } from '@testing-library/react-native'

import { assetFilesTable, tileImagesReady } from '../../../lib/assets/asset-files'
import { GAME_DATA_CONTRACT, INITIAL_GAME_DATA, currentGameData } from '../../../lib/game-data/sections'
import { worldsTable } from '../../../lib/world/worlds'
import { fetchGameData, type GameDataFetch } from '../../../server/game-data'
import {
  clearGameDataCopy,
  loadGameDataCopy,
  saveGameDataCopy,
} from '../../../storage/game-data-copy'
import { __resetStoragePortsForTest, setAssetFilesPort, type AssetFilesPort } from '../../../storage/ports'
import type { AssetPackRow, GameData } from '../../../types/game-data'
import {
  __resetGameDataSyncForTest,
  confirmGameData,
  getGameDataStatus,
  refreshGameData,
  retryGameData,
  startGameData,
  useGameTable,
  whenGameDataReady,
} from '../sync'

const fetchRemote = jest.mocked(fetchGameData)
const loadCopy = jest.mocked(loadGameDataCopy)
const saveCopy = jest.mocked(saveGameDataCopy)
const clearCopy = jest.mocked(clearGameDataCopy)

const SHA_A = 'a'.repeat(64)
const SHA_B = 'b'.repeat(64)
const file = (id: string, sha: string, sizeBytes = 100) => ({ id, file: `${sha}.webp`, sha256: sha, sizeBytes, width: 1, height: 1 })

/** fixture 칸 전부에 그림 목록만 바꾼 서버 응답. */
function 응답(
  files: ReturnType<typeof file>[],
  worldsUpdatedAt = 't1',
  etag = '"e1"',
  pack?: AssetPackRow,
  webFiles?: ReturnType<typeof file>[],
): GameDataFetch {
  const sections: GameData = {
    ...INITIAL_GAME_DATA,
    worlds: { ...INITIAL_GAME_DATA.worlds, updatedAt: worldsUpdatedAt },
    assets: { updatedAt: 't', files, ...(pack === undefined ? {} : { pack }), ...(webFiles === undefined ? {} : { webFiles }) },
  }
  return { kind: 'ok', etag, bytes: 1000, sections, raw: sections as unknown as Record<string, unknown> }
}

function fakeFiles(initial: string[] = []): AssetFilesPort & { names: Set<string>; downloads: string[] } {
  const names = new Set(initial)
  const downloads: string[] = []
  return {
    names,
    downloads,
    directoryUri: () => 'file:///docs/game-assets/',
    list: async () => [...names],
    download: jest.fn(async (url: string, fileName: string) => {
      downloads.push(url)
      names.add(fileName)
      return 100
    }),
    remove: jest.fn(async (fileName: string) => {
      names.delete(fileName)
    }),
  }
}

let files: ReturnType<typeof fakeFiles>

const ascii = (text: string) => Uint8Array.from(text, (char) => char.charCodeAt(0))

/** 서버가 만드는 모양의 묶음. 그림 바이트는 크기만 맞춘 채운 값이다. */
function 묶음(members: ReturnType<typeof file>[]): Uint8Array {
  const head = ascii(JSON.stringify(members.map((member) => [member.file, member.sizeBytes])))
  const length = [head.length & 0xff, (head.length >> 8) & 0xff, (head.length >> 16) & 0xff, (head.length >>> 24) & 0xff]
  return Uint8Array.from([...ascii('MRPK'), ...length, ...head, ...members.flatMap((member) => Array<number>(member.sizeBytes).fill(7))])
}

const SHA_PACK = 'f'.repeat(64)
const packOf = (count: number): AssetPackRow => ({ file: `${SHA_PACK}.pack`, sha256: SHA_PACK, sizeBytes: 1, count, maxFileBytes: 1000 })

/** 묶음 함수가 있는 포트(앱). `bytes` 가 받은 묶음이고, 던지면 받다가 끊긴 것이다. */
function fakePackFiles(initial: string[], bytes: () => Promise<Uint8Array>) {
  const port = fakeFiles(initial)
  const saved: Array<[string, number]> = []
  return Object.assign(port, {
    saved,
    downloadPack: jest.fn(async () => bytes()),
    save: jest.fn(async (fileName: string, body: Uint8Array) => {
      saved.push([fileName, body.length])
      port.names.add(fileName)
    }),
  })
}

/** 기기 사본. 그림 하나가 든 fixture 칸 전부다. */
const copy = (contract = GAME_DATA_CONTRACT) => {
  const sections = { ...INITIAL_GAME_DATA, assets: { updatedAt: 't', files: [file('bosses/a.webp', SHA_A)] } }
  return { contract, etag: '"e0"', sections: sections as unknown as Record<string, unknown> }
}

/** 확인 패널에 크기가 서면 `확인` 을 누르며 받기가 끝날 때까지 기다리는 도우미. */
async function 확인하며(run: () => Promise<void>): Promise<void> {
  let finished = false
  const done = run().then(() => {
    finished = true
  })
  while (!finished) {
    const now = getGameDataStatus()
    if (now.phase === 'confirm' && now.progress.dataBytes !== null) confirmGameData()
    await new Promise((resolve) => setImmediate(resolve))
  }
  await done
}

beforeEach(() => {
  jest.clearAllMocks()
  __resetGameDataSyncForTest()
  files = fakeFiles()
  setAssetFilesPort(files)
  loadCopy.mockResolvedValue(null)
  saveCopy.mockResolvedValue()
  clearCopy.mockResolvedValue()
})

afterAll(() => {
  __resetGameDataSyncForTest()
  __resetStoragePortsForTest()
})

describe('처음 켤 때 (사본 없음)', () => {
  it('게임 데이터만 받고 받을 크기를 보인 채 확인을 기다린다. 확인하기 전에는 그림을 받지 않는다', async () => {
    fetchRemote.mockResolvedValue(응답([file('bosses/a.webp', SHA_A, 300), file('items/b.webp', SHA_B, 700)]))
    files = fakeFiles([`${SHA_A}.webp`])
    setAssetFilesPort(files)

    const started = startGameData()
    for (let i = 0; i < 20; i += 1) await new Promise((resolve) => setImmediate(resolve))

    // 이미 있는 그림은 받을 크기에서 뺀다.
    expect(getGameDataStatus()).toEqual({ phase: 'confirm', progress: { dataBytes: 1000, imageBytes: 0, imageTotal: 700 } })
    expect(files.downloads).toEqual([])
    expect(saveCopy).not.toHaveBeenCalled()

    confirmGameData()
    await started
    expect(getGameDataStatus().phase).toBe('ready')
  })

  it('잠그고 받는다. 그림을 다 받은 뒤 사본을 쓰고 표를 바꾸고 풀린다', async () => {
    fetchRemote.mockResolvedValue(응답([file('bosses/a.webp', SHA_A), file('items/b.webp', SHA_B)]))

    await 확인하며(startGameData)

    expect(fetchRemote).toHaveBeenCalledWith(null)
    expect(files.downloads.sort()).toEqual([`https://test/assets/${SHA_A}.webp`, `https://test/assets/${SHA_B}.webp`])
    expect(saveCopy).toHaveBeenCalledWith(expect.objectContaining({ contract: GAME_DATA_CONTRACT, etag: '"e1"' }))
    expect(saveCopy.mock.invocationCallOrder[0]).toBeGreaterThan(jest.mocked(files.download).mock.invocationCallOrder[1]!)
    expect(assetFilesTable.get().files.map((f) => f.id)).toEqual(['bosses/a.webp', 'items/b.webp'])
    expect(getGameDataStatus().phase).toBe('ready')
  })

  // 기기 변환이 이 약속을 기다린다. 실패에서 끝나면 줄 id 가 없는 빈 표로 변환이 돌아 기록을 지운다.
  it('준비를 기다리는 약속은 실패에서 끝나지 않고, 다시 시도로 준비될 때 끝난다', async () => {
    fetchRemote.mockResolvedValue(응답([file('bosses/a.webp', SHA_A)]))
    jest.mocked(files.download).mockRejectedValueOnce(new Error('offline'))
    let ready = false
    void whenGameDataReady().then(() => {
      ready = true
    })

    await 확인하며(startGameData)
    await new Promise((resolve) => setImmediate(resolve))
    expect(getGameDataStatus().phase).toBe('failed')
    expect(ready).toBe(false)

    await retryGameData()
    await new Promise((resolve) => setImmediate(resolve))
    expect(ready).toBe(true)
  })

  it('그림 하나라도 못 받으면 실패로 남고 사본도 표도 그대로다. 다시 시도하면 묻지 않고 받는다', async () => {
    fetchRemote.mockResolvedValue(응답([file('bosses/a.webp', SHA_A)]))
    jest.mocked(files.download).mockRejectedValueOnce(new Error('offline'))
    const before = currentGameData()

    await 확인하며(startGameData)

    expect(getGameDataStatus().phase).toBe('failed')
    expect(saveCopy).not.toHaveBeenCalled()
    expect(currentGameData()).toEqual(before)

    await retryGameData()
    expect(getGameDataStatus().phase).toBe('ready')
  })

  it('한 장이 실패하면 새 그림을 더 받지 않고, 받고 있던 그림이 끝난 뒤 실패로 남는다. 받던 그림의 진행이 실패를 덮지 않는다', async () => {
    const shas = ['1', '2', '3', '4', '5', '6'].map((c) => c.repeat(64))
    fetchRemote.mockResolvedValue(응답(shas.map((sha, i) => file(`bosses/${i}.webp`, sha))))
    const inFlight: Array<() => void> = []
    jest.mocked(files.download).mockImplementation(async (url: string, fileName: string) => {
      files.downloads.push(url)
      if (fileName === `${shas[0]}.webp`) throw new Error('released')
      await new Promise<void>((resolve) => inFlight.push(resolve))
      files.names.add(fileName)
      return 100
    })

    const started = startGameData()
    while (getGameDataStatus().progress.dataBytes === null) await new Promise((resolve) => setImmediate(resolve))
    confirmGameData()
    while (inFlight.length < 3) await new Promise((resolve) => setImmediate(resolve))

    // 받고 있던 그림이 끝나기 전에는 실패를 보이지 않는다. 보이면 다시 시도가 이 받기와 겹친다.
    expect(getGameDataStatus().phase).toBe('downloading')

    for (const resolve of inFlight) resolve()
    await started

    expect(getGameDataStatus().phase).toBe('failed')
    expect(files.downloads).toHaveLength(4)

    jest.mocked(files.download).mockImplementation(async (url: string, fileName: string) => {
      files.downloads.push(url)
      files.names.add(fileName)
      return 100
    })
    await retryGameData()
    expect(files.downloads.slice(4).sort()).toEqual(
      [shas[0], shas[4], shas[5]].map((sha) => `https://test/assets/${sha}.webp`),
    )
    expect(getGameDataStatus().phase).toBe('ready')
  })

  it('응답을 못 받거나 칸 하나라도 계약을 어기면 실패다', async () => {
    fetchRemote.mockResolvedValue(null)
    await startGameData()
    expect(getGameDataStatus().phase).toBe('failed')

    const broken = 응답([file('bosses/a.webp', SHA_A)])
    if (broken.kind === 'ok') broken.sections = { ...broken.sections, mvpGrades: null } as never
    fetchRemote.mockResolvedValue(broken)
    await retryGameData()
    expect(getGameDataStatus().phase).toBe('failed')
  })

  it('받는 동안 진행에 게임 데이터 크기와 받은 그림 바이트가 쌓인다', async () => {
    fetchRemote.mockResolvedValue(응답([file('bosses/a.webp', SHA_A, 300), file('items/b.webp', SHA_B, 700)]))
    files = fakeFiles([`${SHA_A}.webp`])
    setAssetFilesPort(files)

    await 확인하며(startGameData)

    // 이미 있는 그림은 다시 받지 않고 받을 양에서도 뺀다.
    expect(files.downloads).toEqual([`https://test/assets/${SHA_B}.webp`])
    expect(getGameDataStatus().progress).toEqual({ dataBytes: 1000, imageBytes: 700, imageTotal: 700 })
  })
})

// 작은 그림을 한 장씩 넷씩 받으면 바이트가 아니라 왕복이 시간을 다 쓴다. 처음 받을 때는 서버가 묶은 파일 하나로 받는다.
describe('작은 그림 묶음', () => {
  const SHA_C = 'c'.repeat(64)
  const SHA_D = 'd'.repeat(64)
  const smallA = file('items/a.webp', SHA_A, 100)
  const smallB = file('items/b.webp', SHA_B, 200)
  const smallC = file('items/c.webp', SHA_C, 300)
  const big = file('maps/d.webp', SHA_D, 5000)
  const all = [smallA, smallB, smallC, big]

  it('작은 그림이 절반 넘게 없으면 묶음을 받아 기기에 없는 그림만 쓰고, 큰 그림은 한 장씩 받는다', async () => {
    fetchRemote.mockResolvedValue(응답(all, 't1', '"e1"', packOf(3)))
    const port = fakePackFiles([`${SHA_C}.webp`], async () => 묶음([smallA, smallB, smallC]))
    setAssetFilesPort(port)

    await 확인하며(startGameData)

    expect(port.downloadPack).toHaveBeenCalledWith(`https://test/assets/${SHA_PACK}.pack`, SHA_PACK)
    expect(port.saved).toEqual([
      [`${SHA_A}.webp`, 100],
      [`${SHA_B}.webp`, 200],
    ])
    expect(port.downloads).toEqual([`https://test/assets/${SHA_D}.webp`])
    // 묶음에서 꺼낸 그림의 크기도 진행에 쌓여 끝에 꽉 찬다.
    expect(getGameDataStatus()).toEqual({ phase: 'ready', progress: { dataBytes: 1000, imageBytes: 5300, imageTotal: 5300 } })
  })

  it('작은 그림이 절반 이하로 없으면 묶음을 받지 않고 없는 그림만 한 장씩 받는다', async () => {
    fetchRemote.mockResolvedValue(응답(all, 't1', '"e1"', packOf(3)))
    const port = fakePackFiles([`${SHA_B}.webp`, `${SHA_C}.webp`], async () => 묶음([smallA, smallB, smallC]))
    setAssetFilesPort(port)

    await 확인하며(startGameData)

    expect(port.downloadPack).not.toHaveBeenCalled()
    expect(port.downloads.sort()).toEqual([`https://test/assets/${SHA_A}.webp`, `https://test/assets/${SHA_D}.webp`])
  })

  // 묶음이 어긋난 채 그림으로 쓰면 이름을 믿는 기기에 틀린 그림이 남는다. 버리고 한 장씩 받아도 같은 사본이 된다.
  it.each([
    ['깨진 묶음', async () => ascii('not a pack')],
    ['크기가 목록과 다른 묶음', async () => 묶음([smallA, { ...smallB, sizeBytes: 199 }, smallC])],
    ['받다가 끊긴 묶음', async (): Promise<Uint8Array> => Promise.reject(new Error('끊김'))],
  ])('%s은 버리고 그 그림들을 한 장씩 받는다', async (_, bytes) => {
    fetchRemote.mockResolvedValue(응답(all, 't1', '"e1"', packOf(3)))
    const port = fakePackFiles([], bytes)
    setAssetFilesPort(port)

    await 확인하며(startGameData)

    expect(port.saved).toEqual([])
    expect(port.downloads.sort()).toEqual([SHA_A, SHA_B, SHA_C, SHA_D].map((sha) => `https://test/assets/${sha}.webp`))
    expect(getGameDataStatus()).toEqual({ phase: 'ready', progress: { dataBytes: 1000, imageBytes: 5600, imageTotal: 5600 } })
  })

  it('목록에 있는데 묶음에 없는 그림은 묶음 뒤에 한 장씩 받는다', async () => {
    fetchRemote.mockResolvedValue(응답(all, 't1', '"e1"', packOf(3)))
    const port = fakePackFiles([], async () => 묶음([smallA, smallC]))
    setAssetFilesPort(port)

    await 확인하며(startGameData)

    expect(port.saved.map(([name]) => name)).toEqual([`${SHA_A}.webp`, `${SHA_C}.webp`])
    expect(port.downloads.sort()).toEqual([`https://test/assets/${SHA_B}.webp`, `https://test/assets/${SHA_D}.webp`])
    expect(jest.mocked(port.download).mock.invocationCallOrder.at(-1)).toBeGreaterThan(port.save.mock.invocationCallOrder.at(-1)!)
  })

  it('묶음 함수가 없는 포트(웹)는 묶음이 있어도 한 장씩 받는다', async () => {
    fetchRemote.mockResolvedValue(응답(all, 't1', '"e1"', packOf(3)))

    await 확인하며(startGameData)

    expect(files.downloads).toHaveLength(4)
  })
})

// OTA 가 게임 데이터보다 먼저다. 새 번들이 계약 판을 바꾸면 먼저 받은 게임 데이터를 재시작 뒤 또 받는다.
describe('부팅 때 OTA 와의 순서', () => {
  it('처음 켤 때는 받는 양이 작아도 묻는다', async () => {
    fetchRemote.mockResolvedValue(응답([file('bosses/a.webp', SHA_A, 10)]))

    void startGameData()
    for (let i = 0; i < 20; i += 1) await new Promise((resolve) => setImmediate(resolve))

    expect(getGameDataStatus().phase).toBe('confirm')
  })

  // 웹은 그림을 내려받지 않고 서버 주소를 그대로 써서, 받기 전에 물을 용량이 없다.
  it('묻지 말라고 하면 처음 켤 때도 확인 없이 받아 연다', async () => {
    fetchRemote.mockResolvedValue(응답([file('bosses/a.webp', SHA_A, 10_000_000)]))
    const phases: string[] = []

    const started = startGameData(undefined, { askBeforeDownload: false })
    while (getGameDataStatus().phase !== 'ready') {
      phases.push(getGameDataStatus().phase)
      await new Promise((resolve) => setImmediate(resolve))
    }
    await started

    expect(phases).not.toContain('confirm')
  })

  it('잠근 채 켜지면 OTA 확인이 끝난 뒤에 받는다', async () => {
    fetchRemote.mockResolvedValue(응답([file('bosses/a.webp', SHA_A)]))
    let release: () => void = () => {}
    const onBoot = jest.fn(
      () =>
        new Promise<void>((resolve) => {
          release = resolve
        }),
    )

    const started = startGameData(onBoot)
    for (let i = 0; i < 20; i += 1) await new Promise((resolve) => setImmediate(resolve))
    expect(onBoot).toHaveBeenCalledWith({ locked: true, firstRun: true })
    expect(fetchRemote).not.toHaveBeenCalled()
    expect(getGameDataStatus().phase).toBe('checking')

    release()
    await 확인하며(() => started)
    expect(fetchRemote).toHaveBeenCalledTimes(1)
  })

  it('계약 판이 바뀐 잠금은 처음 실행이 아니다', async () => {
    loadCopy.mockResolvedValue(copy('옛 판'))
    fetchRemote.mockResolvedValue(응답([file('bosses/a.webp', SHA_A)]))
    const onBoot = jest.fn(async () => {})

    await 확인하며(() => startGameData(onBoot))

    expect(onBoot).toHaveBeenCalledWith({ locked: true, firstRun: false })
  })

  it('OTA 확인이 던져도 게임 데이터를 받는다', async () => {
    fetchRemote.mockResolvedValue(응답([file('bosses/a.webp', SHA_A)]))

    await 확인하며(() => startGameData(async () => Promise.reject(new Error('boom'))))

    expect(getGameDataStatus().phase).toBe('ready')
  })

  it('사본이 있으면 OTA 를 기다리지 않고 연다', async () => {
    loadCopy.mockResolvedValue(copy())
    fetchRemote.mockResolvedValue({ kind: 'not-modified' })
    const onBoot = jest.fn(() => new Promise<void>(() => {}))

    await startGameData(onBoot)

    expect(onBoot).toHaveBeenCalledWith({ locked: false, firstRun: false })
    expect(getGameDataStatus().phase).toBe('ready')
  })
})

describe('사본이 있을 때', () => {

  it('잠그지 않고 사본으로 연 뒤 ETag 로 묻고, 304 면 아무것도 쓰지 않는다', async () => {
    loadCopy.mockResolvedValue(copy())
    fetchRemote.mockResolvedValue({ kind: 'not-modified' })

    await startGameData()
    await refreshGameData()

    expect(getGameDataStatus().phase).toBe('ready')
    expect(fetchRemote).toHaveBeenCalledWith('"e0"')
    expect(saveCopy).not.toHaveBeenCalled()
  })

  it('서버 값이 바뀌면 조용히 받아 한 번에 바꾸고, 목록에서 빠진 옛 그림 파일을 지운다', async () => {
    loadCopy.mockResolvedValue(copy())
    files = fakeFiles([`${SHA_A}.webp`])
    setAssetFilesPort(files)
    fetchRemote.mockResolvedValue({ kind: 'not-modified' })
    await startGameData()

    fetchRemote.mockResolvedValue(응답([file('bosses/a.webp', SHA_B)], 't2', '"e2"'))
    await refreshGameData()

    expect(worldsTable.get().updatedAt).toBe('t2')
    expect(saveCopy).toHaveBeenLastCalledWith(expect.objectContaining({ etag: '"e2"' }))
    expect([...files.names]).toEqual([`${SHA_B}.webp`])
    expect(getGameDataStatus().phase).toBe('ready')
  })

  it('조용히 받다 실패하면 알리지 않고 가진 사본을 쓴다', async () => {
    loadCopy.mockResolvedValue(copy())
    fetchRemote.mockResolvedValue(null)

    await startGameData()
    await refreshGameData()

    expect(getGameDataStatus().phase).toBe('ready')
  })

  it('계약 판이 다른 사본은 지우고 잠근 채 처음부터 받는다', async () => {
    loadCopy.mockResolvedValue(copy('옛 판'))
    fetchRemote.mockResolvedValue(응답([file('bosses/a.webp', SHA_A)]))

    await 확인하며(startGameData)

    expect(clearCopy).toHaveBeenCalled()
    expect(fetchRemote).toHaveBeenCalledWith(null)
    expect(getGameDataStatus().phase).toBe('ready')
  })

  // 그림이 기기에 대부분 있어 받을 양이 작다. 그 정도에 매번 확인을 누르게 할 이유가 없다.
  it('계약 판이 바뀌어 잠겨도 받을 양이 5MB 이하면 묻지 않고 받는다', async () => {
    loadCopy.mockResolvedValue(copy('옛 판'))
    fetchRemote.mockResolvedValue(응답([file('bosses/a.webp', SHA_A, 4_998_999)]))
    const phases: string[] = []

    const started = startGameData()
    while (getGameDataStatus().phase !== 'ready') {
      phases.push(getGameDataStatus().phase)
      await new Promise((resolve) => setImmediate(resolve))
    }
    await started

    expect(phases).not.toContain('confirm')
  })

  it('계약 판이 바뀌어 잠기고 받을 양이 5MB 를 넘으면 묻는다', async () => {
    loadCopy.mockResolvedValue(copy('옛 판'))
    fetchRemote.mockResolvedValue(응답([file('bosses/a.webp', SHA_A, 4_999_001)]))

    void startGameData()
    for (let i = 0; i < 20; i += 1) await new Promise((resolve) => setImmediate(resolve))

    expect(getGameDataStatus().phase).toBe('confirm')
  })

  it('겹쳐 부른 받기는 한 번만 돈다', async () => {
    loadCopy.mockResolvedValue(copy())
    fetchRemote.mockResolvedValue({ kind: 'not-modified' })
    await startGameData()
    fetchRemote.mockClear()

    await Promise.all([refreshGameData(), refreshGameData()])

    expect(fetchRemote).toHaveBeenCalledTimes(1)
  })
})

// 타일 모양으로 자른 그림(`webFiles`)은 스케줄러 두 화면만 쓴다. 잠근 채 함께 받으면 처음 여는 시간이 늘어서 화면을 연 뒤에 받는다.
describe('타일 그림', () => {
  const card = file('bosses/a.webp', SHA_A)
  const tile = (sha: string, sizeBytes = 100) => file(`cut:boss_portrait_tile:${sha[0]}`, sha, sizeBytes)
  const TILE_B = tile(SHA_B)
  const TILE_C = tile('c'.repeat(64))
  /** 카드 그림과 타일 그림 목록이 든 기기 사본 */
  const copyWithTiles = () => {
    const sections = { ...INITIAL_GAME_DATA, assets: { updatedAt: 't', files: [card], webFiles: [TILE_B, TILE_C] } }
    return { contract: GAME_DATA_CONTRACT, etag: '"e0"', sections: sections as unknown as Record<string, unknown> }
  }
  const settle = async (): Promise<void> => {
    for (let i = 0; i < 20; i += 1) await new Promise((resolve) => setImmediate(resolve))
  }

  it('처음 켜면 카드 그림만 받고 화면을 연 뒤에 타일 그림을 받는다. 모두 받아야 타일 그림을 쓴다', async () => {
    fetchRemote.mockResolvedValue(응답([card], 't1', '"e1"', undefined, [TILE_B, TILE_C]))
    let release: () => void = () => {}
    const base = jest.mocked(files.download).getMockImplementation()!
    jest.mocked(files.download).mockImplementation(async (url, fileName, sha256) => {
      if (fileName === TILE_C.file) await new Promise<void>((resolve) => (release = resolve))
      return base(url, fileName, sha256)
    })

    const started = startGameData()
    await settle()
    confirmGameData()
    await settle()

    expect(getGameDataStatus().phase).toBe('ready')
    expect(files.downloads).toEqual([`https://test/assets/${SHA_A}.webp`, `https://test/assets/${SHA_B}.webp`])
    expect(tileImagesReady.get()).toBe(false)

    release()
    await started
    expect(tileImagesReady.get()).toBe(true)
  })

  it('받기 전 확인의 크기에 타일 그림을 더하고, 잠긴 동안의 진행은 카드 그림만 센다', async () => {
    fetchRemote.mockResolvedValue(응답([file('bosses/a.webp', SHA_A, 300)], 't1', '"e1"', undefined, [tile(SHA_B, 700)]))

    const started = startGameData()
    await settle()
    expect(getGameDataStatus().progress.imageTotal).toBe(1000)

    confirmGameData()
    await started
    expect(getGameDataStatus().progress).toEqual({ dataBytes: 1000, imageBytes: 300, imageTotal: 300 })
  })

  // OTA 로 올라온 사용자는 사본이 이미 최신이라 서버가 바뀌지 않았다고 답한다.
  it('게임 데이터가 바뀌지 않았어도 기기에 없는 타일 그림을 받는다', async () => {
    loadCopy.mockResolvedValue(copyWithTiles())
    fetchRemote.mockResolvedValue({ kind: 'not-modified' })
    files = fakeFiles([card.file, TILE_B.file])
    setAssetFilesPort(files)

    await startGameData()
    await refreshGameData()

    expect(files.downloads).toEqual([`https://test/assets/${TILE_C.file}`])
    expect(tileImagesReady.get()).toBe(true)
  })

  it('타일 그림이 기기에 모두 있으면 서버가 답하지 않아도 쓴다', async () => {
    loadCopy.mockResolvedValue(copyWithTiles())
    fetchRemote.mockImplementation(() => new Promise(() => {}))
    files = fakeFiles([card.file, TILE_B.file, TILE_C.file])
    setAssetFilesPort(files)

    await startGameData()
    await settle()

    expect(tileImagesReady.get()).toBe(true)
  })

  it('타일 그림을 받지 못하면 알리지 않고 두었다가 다음에 물을 때 다시 받는다', async () => {
    loadCopy.mockResolvedValue(copyWithTiles())
    fetchRemote.mockResolvedValue({ kind: 'not-modified' })
    files = fakeFiles([card.file, TILE_B.file])
    setAssetFilesPort(files)
    jest.mocked(files.download).mockRejectedValueOnce(new Error('offline'))

    await startGameData()
    await refreshGameData()
    expect(getGameDataStatus().phase).toBe('ready')
    expect(tileImagesReady.get()).toBe(false)

    await refreshGameData()
    expect(tileImagesReady.get()).toBe(true)
  })

  it('목록에서 빠진 그림을 지울 때 타일 그림은 남긴다. 새 타일 그림을 받는 동안에는 타일 그림을 쓰지 않는다', async () => {
    loadCopy.mockResolvedValue(copyWithTiles())
    files = fakeFiles([card.file, TILE_B.file, TILE_C.file])
    setAssetFilesPort(files)
    const added = tile('d'.repeat(64))
    fetchRemote.mockResolvedValue(응답([card], 't2', '"e2"', undefined, [TILE_B, added]))
    const ready: boolean[] = []
    tileImagesReady.subscribe(() => ready.push(tileImagesReady.get()))

    await startGameData()
    await refreshGameData()
    await settle()

    expect([...files.names].sort()).toEqual([card.file, TILE_B.file, added.file].sort())
    expect(ready).toEqual([false, true, false, true])
  })

  it('그림을 서버 주소로 그리는 포트(웹)는 타일 그림을 받지 않고 처음부터 쓴다', async () => {
    fetchRemote.mockResolvedValue(응답([card], 't1', '"e1"', undefined, [TILE_B, TILE_C]))
    setAssetFilesPort({ ...files, remote: true })
    const ready: boolean[] = []
    tileImagesReady.subscribe(() => ready.push(tileImagesReady.get()))

    await startGameData(undefined, { askBeforeDownload: false })

    expect(files.downloads).toEqual([`https://test/assets/${SHA_A}.webp`])
    expect(tileImagesReady.get()).toBe(true)
    expect(ready).toEqual([])
  })
})

describe('useGameTable', () => {
  it('그 칸이 바뀔 때만 다시 그린다', async () => {
    let renders = 0
    const { result } = await renderHook(() => {
      renders += 1
      return useGameTable('worlds')
    })
    const before = renders

    await act(async () => {
      assetFilesTable.set({ updatedAt: 'x', files: [] })
    })
    expect(renders).toBe(before)

    const next = { ...worldsTable.get(), updatedAt: 'changed' }
    await act(async () => {
      worldsTable.set(next)
    })
    expect(result.current).toBe(next)
  })
})
