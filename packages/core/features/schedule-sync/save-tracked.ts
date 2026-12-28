/**
 * 추적 캐릭터 목록을 저장하는 한 벌. 캐릭터 관리 · 키를 바꿀 때의 되살리기 · 월드 이전 안내가 부른다.
 *
 * 전에는 컨텐츠 · 보스 스토어가 같은 일을 각자 들고 있었고, 월드 이전 안내는 한쪽만 불러 보스 탭이 옛 목록으로 남았다.
 * 저장은 캐시의 추적 목록을 덮고, 그것을 보는 화면이 전부 함께 바뀐다.
 *
 * ```
 * 수동 모드면 새로 더한 캐릭터의 목록을 넥슨에서 읽는다
 * 추적 목록 · 대표 · 읽은 목록을 한 요청으로 보내고 기다린다
 *   받지 않았다 → 아무것도 남기지 않고 던진다
 * 추적 목록을 캐시에 올린다
 * 새로 더한 캐릭터를 넥슨에서 받는다
 * ```
 *
 * @see docs/foundation/server-sync.md `손으로 적는 저장`
 */
import { setCharacterSelection, setTrackedCharacterOcids } from '../../storage/character-selection'
import { seedRememberedLevels } from '../cashbook/remembered-levels'
import { useWorldLeapStore } from '../character-manage/world-leap-store'
import { useCharacterSelectionStore } from '../character-selection/store'
import { SAVE_FAILED } from '../manual-save/copy'
import { SAVE_ROUTES } from '../manual-save/routes'
import { isSaveRejected, runManualSave, type SaveRoute } from '../manual-save/run'
import { askNotificationPermissionOnce } from '../notice/permission-gate'
import { queryClient } from '../query/client'
import { queryKeys } from '../query/keys'
import { useToastStore } from '../toast/store'
import { readManualSeeds, writeManualSeeds, type ManualSeed } from '../tracking-mode/seed'
import { useTrackingModeStore } from '../tracking-mode/store'
import { toScheduleSyncError } from './errors'
import { formatScheduleSyncError } from './format'
import { readTrackedOcids, syncAddedCharacters } from './schedule-query'

export interface SaveTrackedOptions {
  /** 함께 저장할 대표. `null` 이면 저장된 대표를 지우고, 주지 않으면 대표는 그대로 */
  representative?: string | null
  onProgress?: (completed: number, total: number) => void
}

/**
 * 수동 모드에서 새로 추적하는 캐릭터에 채울 목록. 넥슨에서 못 읽은 캐릭터는 빠진다. 그 캐릭터의 실패는 새 캐릭터를 받는 회차가
 * 알린다.
 */
async function manualSeedsOf(added: string[]): Promise<ManualSeed[]> {
  if (added.length === 0 || useTrackingModeStore.getState().mode !== 'manual') return []
  return (await readManualSeeds(added)).seeds
}

/**
 * 서버가 받은 추적 목록을 앱에 올리고 새로 더한 캐릭터를 넥슨에서 받는 일.
 *
 * 목록을 캐시에 올리는 것은 저장 뒤다. 올리면 화면이 그 순간 수동 목록을 읽는데, 저장 전이면 빈 목록이 선다.
 */
async function afterTrackedSaved(
  ocids: string[],
  added: string[],
  onProgress?: (completed: number, total: number) => void,
): Promise<void> {
  // today 는 탭이라 다시 마운트되지 않고 선택 스토어의 대표를 그린다.
  await useCharacterSelectionStore.getState().reloadRepresentative()

  // 캐릭터를 고른 직후가 알림 권한을 묻는 단 한 번의 자리다. 두 번째부터는 스스로 물러난다.
  // `await` 하지 않는 이유는 이 흐름이 캐릭터 저장이고 알림은 곁가지라서다. 팝업을 기다리느라
  // 아래 조회가 멈추면 사용자는 저장이 느린 것으로 읽는다.
  void askNotificationPermissionOnce()

  // 새로 추적한 캐릭터의 심볼 · 헥사 레벨을 기억해 둔다. 가계부 폼의 곁가지라 저장을 기다리게 하지 않는다.
  void seedRememberedLevels(added)

  queryClient.setQueryData(queryKeys.trackedOcids(), ocids)

  // 새로 추가된 캐릭터만 조회한다. 유지되는 캐릭터는 이미 든 값을 그대로 쓰고, 제거만 했거나 아무것도 안 바뀌었으면 조회 자체를
  // 하지 않는다.
  if (added.length > 0) {
    try {
      await syncAddedCharacters(added, onProgress)
    } catch (error) {
      // 회차 자체가 던지는 실패(키 없음 등). 캐릭터마다의 실패는 결과에 실려 화면이 말한다.
      useToastStore.getState().showError(formatScheduleSyncError(toScheduleSyncError(error)))
      return
    }
  }

  useToastStore.getState().showSuccess('캐릭터 정보를 모두 불러왔어요')
}

async function saveTracked(route: SaveRoute, ocids: string[], options: SaveTrackedOptions): Promise<void> {
  const previous = (await readTrackedOcids()) ?? []
  const added = ocids.filter((ocid) => !previous.includes(ocid))
  const seeds = await manualSeedsOf(added)
  const { representative } = options
  try {
    await runManualSave(route, async (session) => {
      if (representative === undefined) await setTrackedCharacterOcids(ocids, session)
      else await setCharacterSelection(ocids, representative, session)
      await writeManualSeeds(seeds, session)
    })
  } catch (error) {
    if (!isSaveRejected(error)) useToastStore.getState().showError(SAVE_FAILED)
    throw error
  }
  await afterTrackedSaved(ocids, added, options.onProgress)
}

/**
 * 캐릭터 관리의 저장. 서버가 받지 않으면 실패 문구를 띄우고 던진다. 다른 기기 때문에 거절된 저장은 문구 없이 던진다.
 *
 * @example await saveTrackedCharacters(manage.selectedOcids, { representative: manage.representativeOcid, onProgress })
 */
export function saveTrackedCharacters(ocids: string[], options: SaveTrackedOptions = {}): Promise<void> {
  return saveTracked(SAVE_ROUTES.characterTracked, ocids, options)
}

/**
 * 키가 무효가 됐을 때 뺀 캐릭터를 되살린 목록의 저장. 대표는 건드리지 않는다.
 *
 * @param ocids 지금 추적 목록 끝에 되살릴 캐릭터를 더한 목록
 */
export function restoreTrackedCharacters(ocids: string[]): Promise<void> {
  return saveTracked(SAVE_ROUTES.characterRestoreTracked, ocids, {})
}

/**
 * 월드 이전 안내의 주 버튼. 추적 목록의 ocid 바꾸기 · 두 ocid 의 연결 · 수동 모드에서 옮겨간 캐릭터의 목록을 한 요청으로 저장하고,
 * 서버가 받으면 옮겨간 캐릭터를 넥슨에서 받는다.
 *
 * 던지지 않는다. 서버가 받지 않으면 실패 문구를 띄우고 안내를 그대로 둔다. 다른 기기 때문에 거절되면 안내를 닫는다.
 *
 * 넥슨에서 읽는 일과 앱 상태 전파를 리프 스토어에 두지 않는 것은 모듈 순환 때문이다(`schedule-sync.ts` → `character-roster.ts` → 리프 스토어).
 */
export async function confirmWorldLeap(): Promise<void> {
  const { notice, confirm, dismiss } = useWorldLeapStore.getState()
  if (notice === null || notice.kind === 'unknown') return
  const previous = (await readTrackedOcids()) ?? []
  // 옮겨간 캐릭터를 이미 관리 중이면 새로 추적하는 캐릭터가 없다.
  const seeds = notice.kind === 'confirmed' && !previous.includes(notice.to.ocid) ? await manualSeedsOf([notice.to.ocid]) : []
  let saved: string[] | null
  try {
    saved = await confirm(seeds)
  } catch (error) {
    if (isSaveRejected(error)) dismiss()
    else useToastStore.getState().showError(SAVE_FAILED)
    return
  }
  if (saved === null) return
  await afterTrackedSaved(
    saved,
    saved.filter((ocid) => !previous.includes(ocid)),
  )
}
