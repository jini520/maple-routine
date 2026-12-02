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

import { assetFilesTable } from '../../../lib/assets/asset-files'
import { GAME_DATA_CONTRACT, INITIAL_GAME_DATA, currentGameData } from '../../../lib/game-data/sections'
import { worldsTable } from '../../../lib/world/worlds'
import { fetchGameData, type GameDataFetch } from '../../../server/game-data'
import {
  clearGameDataCopy,
  loadGameDataCopy,
  saveGameDataCopy,
} from '../../../storage/game-data-copy'
import { __resetStoragePortsForTest, setAssetFilesPort, type AssetFilesPort } from '../../../storage/ports'
import type { GameData } from '../../../types/game-data'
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
function 응답(files: ReturnType<typeof file>[], worldsUpdatedAt = 't1', etag = '"e1"'): GameDataFetch {
  const sections: GameData = {
    ...INITIAL_GAME_DATA,
    worlds: { ...INITIAL_GAME_DATA.worlds, updatedAt: worldsUpdatedAt },
    assets: { updatedAt: 't', files },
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

  it('작은 그림이 많으면 한 연결에서 16장씩 함께 받고, 그보다 많이 받지 않는다', async () => {
    const shas = Array.from({ length: 40 }, (_, i) => i.toString(16).padStart(2, '0').repeat(32))
    fetchRemote.mockResolvedValue(응답(shas.map((sha, i) => file(`icons/${i}.webp`, sha, 1000))))
    const inFlight: Array<() => void> = []
    let most = 0
    jest.mocked(files.download).mockImplementation(async (url: string, fileName: string) => {
      files.downloads.push(url)
      await new Promise<void>((resolve) => {
        inFlight.push(resolve)
        most = Math.max(most, inFlight.length)
      })
      files.names.add(fileName)
      return 1000
    })
    const tick = () => new Promise((resolve) => setImmediate(resolve))

    const started = startGameData()
    while (getGameDataStatus().progress.dataBytes === null) await tick()
    confirmGameData()
    // 4장씩이면 왕복을 기다리는 동안 연결이 놀아, 1KB 안팎 그림 1,292장에 12초가 들었다.
    while (inFlight.length < 16) await tick()
    for (let i = 0; i < 5; i += 1) await tick()
    expect(inFlight).toHaveLength(16)

    while (files.downloads.length < shas.length || inFlight.length > 0) {
      inFlight.shift()?.()
      await tick()
    }
    await started

    expect(most).toBe(16)
    expect(getGameDataStatus().phase).toBe('ready')
  })

  it('한 장이 실패하면 새 그림을 더 받지 않고, 받고 있던 그림이 끝난 뒤 실패로 남는다. 받던 그림의 진행이 실패를 덮지 않는다', async () => {
    const shas = Array.from({ length: 20 }, (_, i) => i.toString(16).padStart(2, '0').repeat(32))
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
    while (inFlight.length < 15) await new Promise((resolve) => setImmediate(resolve))

    // 받고 있던 그림이 끝나기 전에는 실패를 보이지 않는다. 보이면 다시 시도가 이 받기와 겹친다.
    expect(getGameDataStatus().phase).toBe('downloading')

    for (const resolve of inFlight) resolve()
    await started

    expect(getGameDataStatus().phase).toBe('failed')
    expect(files.downloads).toHaveLength(16)

    jest.mocked(files.download).mockImplementation(async (url: string, fileName: string) => {
      files.downloads.push(url)
      files.names.add(fileName)
      return 100
    })
    await retryGameData()
    expect(files.downloads.slice(16).sort()).toEqual(
      [shas[0], ...shas.slice(16)].map((sha) => `https://test/assets/${sha}.webp`).sort(),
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
