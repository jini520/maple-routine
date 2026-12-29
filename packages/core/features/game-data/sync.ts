/**
 * 게임 데이터와 그림을 받아 기기에 두고 표를 바꾸는 흐름.
 *
 * - 켤 때 기기 사본이 있으면 그것으로 표를 세우고 바로 연다. 그 뒤 ETag 로 서버에 묻고, 바뀌었으면 조용히 받는다.
 * - 사본이 없거나 계약 판이 다르면 잠근다(`phase` 가 `ready` 가 아니다). 게임 데이터를 받아 받을 크기를 보이고, `확인` 뒤에
 *   그림을 받는다. 다 받으면 풀린다.
 * - 스케줄러 타일의 그림(`webFiles`)은 화면을 연 뒤에 받는다. 잠근 채 받으면 처음 여는 시간이 늘어난다.
 * - 데이터와 그림을 다 받은 뒤 사본을 한 트랜잭션으로 쓰고, 그다음 표를 한 번에 바꾼다. 데이터만 새것이고 그림은 옛것인
 *   상태를 화면에 내지 않는다.
 */
import { useSyncExternalStore } from 'react'

import { assetFilesTable, setAssetBaseUri, tileImagesReady } from '../../lib/assets/asset-files'
import { readAssetPack } from '../../lib/assets/asset-pack'
import { GAME_DATA_CONTRACT, INITIAL_GAME_DATA, SECTIONS } from '../../lib/game-data/sections'
import { assetFileUrl, fetchGameData } from '../../server/game-data'
import { clearGameDataCopy, loadGameDataCopy, saveGameDataCopy } from '../../storage/game-data-copy'
import { getAssetFilesPort } from '../../storage/ports'
import {
  GAME_DATA_SECTIONS,
  type AssetFilesTable,
  type AssetPackRow,
  type GameData,
  type GameDataSection,
} from '../../types/game-data'

/** `checking` 은 사본을 읽는 짧은 순간이다. `confirm` 은 받기 전 확인이다. `ready` 가 아니면 화면을 열지 않는다. */
export type GameDataPhase = 'checking' | 'confirm' | 'downloading' | 'failed' | 'ready'

export interface GameDataProgress {
  /** 받은 게임 데이터 바이트. 아직 받는 중이면 `null` */
  dataBytes: number | null
  /** 받은 그림 바이트 */
  imageBytes: number
  /** 받아야 할 그림 바이트. 이미 기기에 있는 그림은 빠진다 */
  imageTotal: number
}

export interface GameDataStatus {
  phase: GameDataPhase
  progress: GameDataProgress
}

const NO_PROGRESS: GameDataProgress = { dataBytes: null, imageBytes: 0, imageTotal: 0 }

/** 동시에 받는 그림 수. 너무 많으면 느린 망에서 하나하나가 늦어져 진행이 멈춘 것처럼 보인다. */
const CONCURRENCY = 4

/** 처음 실행이 아닌 잠금에서 묻지 않고 받는 양의 상한. OTA 를 묻지 않고 받는 상한과 같은 값이다. */
const CONFIRM_ABOVE_BYTES = 5_000_000

/** 부팅 때 OTA 확인에 알리는 것. 잠근 채 켜졌는지와 기기 사본이 아예 없는지. */
export interface GameDataBootContext {
  locked: boolean
  firstRun: boolean
}

let status: GameDataStatus = { phase: 'checking', progress: NO_PROGRESS }
const listeners = new Set<() => void>()
let etag: string | null = null
let running: Promise<void> | null = null
/** 한 번 확인하면 `다시 시도` 는 다시 묻지 않는다. */
let confirmed = false
/** 기기 사본이 아예 없이 켜졌는가. 처음 실행에는 받는 양과 상관없이 묻는다. */
let firstRun = false
let resolveConfirm: (() => void) | null = null

function setStatus(next: GameDataStatus): void {
  status = next
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function getGameDataStatus(): GameDataStatus {
  return status
}

/**
 * 게임 데이터가 `ready` 가 되면 끝나는 약속. 이미 `ready` 면 곧바로 끝난다. 받기에 실패해도 끝나지 않고 `다시 시도` 로 준비될 때
 * 끝난다. 기기 변환이 줄 id 를 새 게임 데이터에서 찾으므로 이것을 기다린다.
 */
export function whenGameDataReady(): Promise<void> {
  if (status.phase === 'ready') return Promise.resolve()
  return new Promise((resolve) => {
    const unsubscribe = subscribe(() => {
      if (status.phase !== 'ready') return
      unsubscribe()
      resolve()
    })
  })
}

/** 잠금 화면이 구독하는 상태. */
export function useGameDataStatus(): GameDataStatus {
  return useSyncExternalStore(subscribe, getGameDataStatus)
}

/**
 * 표 하나를 구독하는 훅. 그 칸이 바뀔 때만 다시 그린다.
 *
 * 값은 조회 모듈이 읽는 표와 같은 객체다. 화면은 대개 값을 쓰지 않고 다시 그릴 때를 알기 위해 부른다.
 *
 * 구운 HTML 과 그 하이드레이션은 받기 전의 처음 표로 그린다. 웹은 로그인 없는 페이지(유틸리티)를 서버에서 굽는데, 서버에는 받은 표가 없다.
 * 하이드레이션이 끝나면 지금 표로 다시 그린다.
 *
 * @example const catalog = useGameTable('bosses')
 */
export function useGameTable<K extends GameDataSection>(section: K): GameData[K] {
  const table = SECTIONS[section].table
  return useSyncExternalStore(table.subscribe, table.get, () => INITIAL_GAME_DATA[section])
}

/** 타일이 타일 그림을 그려도 되는가를 구독하는 훅. 바뀌면 타일이 `bossPortraitTileArt` · `contentTileArtOf` 를 다시 부른다. */
export function useTileImagesReady(): boolean {
  return useSyncExternalStore(tileImagesReady.subscribe, tileImagesReady.get, () => true)
}

/** 칸 열아홉이 전부 계약을 지키면 그 값, 하나라도 어기거나 빠지면 `null`. 표 하나가 빈 채로 화면을 열 수 없다. */
function parseAll(sections: Partial<Record<GameDataSection, unknown>>): GameData | null {
  const data: Partial<Record<GameDataSection, unknown>> = {}
  for (const key of GAME_DATA_SECTIONS) {
    const value = SECTIONS[key].parse(sections[key])
    if (value === null) return null
    data[key] = value
  }
  return data as GameData
}

/** 표 열아홉을 한 번에 바꾼다. 사이에 렌더가 끼지 않게 같은 틱에서 돈다. */
function apply(data: GameData): void {
  for (const key of GAME_DATA_SECTIONS) (SECTIONS[key].table as { set(next: unknown): void }).set(data[key])
}

/** 기기에 없는 그림. 같은 파일을 가리키는 경로가 여럿이면 한 번만 센다. */
async function missingImages(files: AssetFilesTable['files']): Promise<AssetFilesTable['files']> {
  const present = new Set(await getAssetFilesPort().list())
  return [...new Map(files.filter((f) => !present.has(f.file)).map((f) => [f.file, f])).values()]
}

/** 기기에 없는 타일 그림. 그림을 서버 주소로 그리는 웹은 받을 것이 없다. */
async function missingTileImages(assets: AssetFilesTable): Promise<AssetFilesTable['files']> {
  return getAssetFilesPort().remote === true ? [] : missingImages(assets.webFiles ?? [])
}

function bytesOf(files: AssetFilesTable['files']): number {
  return files.reduce((sum, f) => sum + f.sizeBytes, 0)
}

type Job = () => Promise<void>

/**
 * 작은 그림 묶음을 받아 기기에 없는 그림만 쓰는 일. 쓴 그림의 이름을 `unpacked` 에 넣는다.
 *
 * 묶음이 깨졌거나 크기가 목록과 다르거나 받다가 끊기면 아무것도 쓰지 않고 끝난다. 남은 그림은 뒤에서 한 장씩 받는다. 망이
 * 끊긴 것이면 그 한 장이 실패해 `다시 시도` 가 선다. 어긋난 바이트를 그림으로 쓰면 이름을 믿는 기기에 틀린 그림이 남는다.
 */
async function unpackImages(
  pack: AssetPackRow,
  small: AssetFilesTable['files'],
  unpacked: Set<string>,
  onBytes: (bytes: number) => void,
): Promise<void> {
  const port = getAssetFilesPort()
  let members: Map<string, Uint8Array> | null
  try {
    members = readAssetPack(await port.downloadPack!(assetFileUrl(pack.file), pack.sha256))
  } catch {
    return
  }
  if (members === null || small.some((file) => (members.get(file.file)?.length ?? file.sizeBytes) !== file.sizeBytes)) return
  let bytes = 0
  try {
    for (const file of small) {
      const body = members.get(file.file)
      if (body === undefined) continue
      await port.save!(file.file, body)
      unpacked.add(file.file)
      bytes += file.sizeBytes
    }
  } catch {
    // 쓰지 못한 그림은 뒤에서 한 장씩 받는다. 디스크가 찼으면 그 한 장도 실패해 `다시 시도` 가 선다.
  } finally {
    onBytes(bytes)
  }
}

/**
 * 그림을 받는 함수. 한 장이 실패하면 새 그림을 더 받지 않고, 받고 있던 그림이 끝난 뒤 첫 실패를 던진다.
 *
 * 기다리지 않고 던지면 남은 받기의 진행이 `failed` 를 덮어 99% 에서 멈추고, `다시 시도` 가 이 받기와 겹친다.
 *
 * 작은 그림이 묶음에 든 수의 절반 넘게 없으면(처음 실행) 묶음을 첫 일로 받고, 다른 일꾼은 그동안 큰 그림을 받는다. 작은
 * 그림을 한 장씩 받으면 바이트가 아니라 왕복이 시간을 다 쓴다. 몇 장만 없을 때는 그 몇 장만 받는 편이 적다.
 */
async function downloadImages(
  needed: AssetFilesTable['files'],
  pack: AssetPackRow | undefined,
  onBytes: (bytes: number, total: number) => void,
): Promise<void> {
  const port = getAssetFilesPort()
  const total = bytesOf(needed)
  const errors: unknown[] = []
  let done = 0
  onBytes(0, total)
  const add = (bytes: number): void => {
    done += bytes
    onBytes(done, total)
  }
  const fileJob =
    (file: AssetFilesTable['files'][number]): Job =>
    async () => {
      await port.download(assetFileUrl(file.file), file.file, file.sha256)
      add(file.sizeBytes)
    }
  const run = async (jobs: Job[]): Promise<void> => {
    let next = 0
    const worker = async (): Promise<void> => {
      while (errors.length === 0 && next < jobs.length) {
        const job = jobs[next]!
        next += 1
        try {
          await job()
        } catch (error) {
          errors.push(error)
          return
        }
      }
    }
    await Promise.all(Array.from({ length: Math.min(CONCURRENCY, jobs.length) }, worker))
  }

  const small = pack === undefined ? [] : needed.filter((file) => file.sizeBytes <= pack.maxFileBytes)
  const viaPack =
    pack !== undefined && port.downloadPack !== undefined && port.save !== undefined && small.length * 2 > pack.count
  if (!viaPack) {
    await run(needed.map(fileJob))
  } else {
    const unpacked = new Set<string>()
    const big = needed.filter((file) => file.sizeBytes > pack.maxFileBytes)
    await run([() => unpackImages(pack, small, unpacked, add), ...big.map(fileJob)])
    if (errors.length === 0) await run(small.filter((file) => !unpacked.has(file.file)).map(fileJob))
  }
  if (errors.length > 0) throw errors[0]
}

/** 목록에 없는 파일을 지운다. 실패해도 다음 정리 때 다시 지운다. */
async function pruneImages(assets: AssetFilesTable): Promise<void> {
  const port = getAssetFilesPort()
  const keep = new Set([...assets.files, ...(assets.webFiles ?? [])].map((f) => f.file))
  for (const name of await port.list()) if (!keep.has(name)) await port.remove(name).catch(() => undefined)
}

/** 타일 그림이 기기에 모두 있으면 타일이 쓰게 한다. */
async function checkTileImages(): Promise<void> {
  if (tileImagesReady.get()) return
  const missing = await missingTileImages(assetFilesTable.get()).catch(() => null)
  if (missing?.length === 0) tileImagesReady.set(true)
}

/**
 * 기기에 없는 타일 그림을 받아, 모두 받으면 타일이 쓰게 한다. 실패해도 알리지 않는다. 타일은 카드 그림을 깐 채로 있고, 다음에 서버에
 * 물을 때 다시 받는다.
 */
async function downloadTileImages(): Promise<void> {
  if (tileImagesReady.get()) return
  try {
    await downloadImages(await missingTileImages(assetFilesTable.get()), undefined, () => undefined)
    tileImagesReady.set(true)
  } catch {
    // 위 설명대로 조용히 끝낸다.
  }
}

/** 서버에 묻고 바뀌었으면 받아서 표를 바꾼다. */
async function fetchAndApply(locked: boolean): Promise<void> {
  if (locked) setStatus({ phase: confirmed ? 'downloading' : 'confirm', progress: NO_PROGRESS })
  try {
    const result = await fetchGameData(locked ? null : etag)
    if (result === null) throw new Error('게임 데이터를 받지 못했습니다')
    if (result.kind === 'not-modified') return
    const data = parseAll(result.sections)
    if (data === null) throw new Error('게임 데이터가 계약을 어겼습니다')
    const needed = await missingImages(data.assets.files)
    const tiles = await missingTileImages(data.assets)
    // 화면을 연 뒤에 받는 타일 그림도 크기에 넣는다. 확인을 누른 뒤 말없이 더 받지 않는다.
    const imageTotal = bytesOf(needed) + bytesOf(tiles)
    if (locked && !confirmed && (firstRun || result.bytes + imageTotal > CONFIRM_ABOVE_BYTES)) {
      setStatus({ phase: 'confirm', progress: { dataBytes: result.bytes, imageBytes: 0, imageTotal } })
      await new Promise<void>((resolve) => {
        resolveConfirm = resolve
      })
      confirmed = true
    }
    if (locked) setStatus({ phase: 'downloading', progress: { ...NO_PROGRESS, dataBytes: result.bytes } })
    await downloadImages(needed, data.assets.pack, (imageBytes, total) => {
      if (locked) setStatus({ phase: 'downloading', progress: { dataBytes: result.bytes, imageBytes, imageTotal: total } })
    })
    const raw = Object.fromEntries(GAME_DATA_SECTIONS.map((key) => [key, result.raw[key]]))
    await saveGameDataCopy({ contract: GAME_DATA_CONTRACT, etag: result.etag, sections: raw })
    // 표보다 먼저 바꾼다. 나중이면 새 표의 아직 받지 않은 타일 그림을 그린다.
    tileImagesReady.set(tiles.length === 0)
    apply(data)
    etag = result.etag
    void pruneImages(data.assets).catch(() => undefined)
    if (locked) setStatus({ phase: 'ready', progress: status.progress })
  } catch {
    if (locked) setStatus({ phase: 'failed', progress: status.progress })
  }
}

/**
 * 받아서 바꾼다. 잠근 채(`locked`)면 진행을 알리고 실패를 `failed` 로 남긴다. 아니면 조용히 돌고 실패해도 가진 사본을 쓴다.
 * 화면이 열려 있으면 이어서 타일 그림을 받는다. 겹쳐 부르면 돌고 있는 것을 기다린다.
 */
function download(locked: boolean): Promise<void> {
  if (running !== null) return running
  running = (async () => {
    // 서버에 묻기 전에 본다. 망이 없어도 받아 둔 타일 그림을 그린다.
    if (!locked) await checkTileImages()
    await fetchAndApply(locked)
    if (status.phase === 'ready') await downloadTileImages()
    running = null
  })()
  return running
}

export interface StartGameDataOptions {
  /** 거짓이면 받기 전 용량 확인을 건너뛴다. 웹은 그림을 내려받지 않고 서버 주소를 그대로 써서 물을 용량이 없다. 기본은 참 */
  askBeforeDownload?: boolean
}

/**
 * 켤 때 한 번. 포트 주입 뒤에 부른다. **던지지 않는다.**
 *
 * 사본이 있으면 열고 나서 조용히 묻는다. 없거나 읽을 수 없으면 잠근 채 받는다. 잠글 때는 `onBoot`(OTA 확인)가 끝난 뒤에
 * 받는다. 새 번들이 계약 판을 바꾸면 먼저 받은 게임 데이터를 재시작 뒤 또 받게 된다. 열 때는 기다리지 않는다.
 *
 * @param onBoot 부팅 때의 OTA 확인. 게임 데이터 받기를 시작해도 될 때 끝난다
 * @param options 받기 전 확인을 할지
 */
export async function startGameData(
  onBoot?: (context: GameDataBootContext) => Promise<void>,
  options?: StartGameDataOptions,
): Promise<void> {
  if (options?.askBeforeDownload === false) confirmed = true
  setAssetBaseUri(getAssetFilesPort().directoryUri())
  tileImagesReady.set(getAssetFilesPort().remote === true)
  const copy = await loadGameDataCopy().catch(() => null)
  const data = copy?.contract === GAME_DATA_CONTRACT ? parseAll(copy.sections) : null
  if (copy !== null && data !== null) {
    apply(data)
    etag = copy.etag
    setStatus({ phase: 'ready', progress: NO_PROGRESS })
    void onBoot?.({ locked: false, firstRun: false }).catch(() => undefined)
    void refreshGameData()
    return
  }
  firstRun = copy === null
  if (copy !== null) await clearGameDataCopy().catch(() => undefined)
  // 확인이 던져도 받는다. OTA 가 잠금을 막으면 고칠 길이 없다.
  await onBoot?.({ locked: true, firstRun }).catch(() => undefined)
  await download(true)
}

/** 받기 전 확인 패널의 `확인`. 크기를 보이기 전에 누르면 아무것도 안 한다. */
export function confirmGameData(): void {
  const resolve = resolveConfirm
  resolveConfirm = null
  resolve?.()
}

/** 잠금 화면의 `다시 시도`. */
export function retryGameData(): Promise<void> {
  return download(true)
}

/** 앱을 켜 둔 동안 서버 값이 바뀌었는지 묻는다. 백그라운드에서 돌아올 때 부른다. 잠겨 있으면 아무것도 안 한다. */
export function refreshGameData(): Promise<void> {
  if (status.phase !== 'ready') return running ?? Promise.resolve()
  return download(false)
}

/** 기억한 ETag 를 버리는 함수. 다음 받기는 바뀌었나를 묻지 않고 전부 받는다. */
export function forgetGameDataEtag(): void {
  etag = null
}

/** 테스트 전용. 상태와 표를 첫 값으로 되돌린다. */
export function __resetGameDataSyncForTest(): void {
  status = { phase: 'checking', progress: NO_PROGRESS }
  listeners.clear()
  etag = null
  running = null
  confirmed = false
  firstRun = false
  resolveConfirm = null
  tileImagesReady.set(true)
  apply(INITIAL_GAME_DATA)
}
