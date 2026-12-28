/**
 * 추적 캐릭터 일부를 빼는 한 벌. 계정 관리의 부계정 삭제와 무효가 된 부계정 키가 부른다.
 *
 * 하나도 남지 않으면 앱을 쓸 수 없어 진입 단계를 다시 판정한다. 그 판정이 캐릭터 설정으로 보낸다.
 */
import { getTrackedCharacterOcids, setTrackedCharacterOcids } from '../../storage/character-selection'
import { writePreferenceRecords, type SaveSession } from '../../storage/save-session'
import { useAppEntryStore } from '../app-entry/store'
import { SAVE_ROUTES } from '../manual-save/routes'
import { runManualSave } from '../manual-save/run'
import { queryClient } from '../query/client'
import { queryKeys } from '../query/keys'
import { useCharacterSelectionStore } from './store'

/** 그 캐릭터들을 뺀 목록을 쓰고 돌려준다. 뺄 것이 없으면 쓰지 않고 `null` 이다. */
async function writeWithout(ocids: ReadonlySet<string>, session?: SaveSession): Promise<string[] | null> {
  const tracked = await getTrackedCharacterOcids(session)
  if (tracked === null) return null
  const remaining = tracked.filter((ocid) => !ocids.has(ocid))
  if (remaining.length === tracked.length) return null
  await setTrackedCharacterOcids(remaining, session)
  return remaining
}

/** 줄어든 추적 목록을 화면에 올린다. */
async function showUntracked(remaining: string[]): Promise<void> {
  queryClient.setQueryData(queryKeys.trackedOcids(), remaining)
  await useCharacterSelectionStore.getState().reloadRepresentative()
}

/**
 * 기기가 스스로 빼는 추적 해제. 무효가 된 부계정 키와 다른 기기에서 해제한 부계정이 부른다. 대기 표로 올린다.
 *
 * Preferences 기록 쓰기의 줄에서 읽고 쓴다. 추적 목록을 바꾸는 저장이 답을 기다리는 사이에 빼면, 그 저장이 기다리기 전에 읽은 목록으로
 * 덮어 뺀 캐릭터가 되살아난다.
 */
export async function untrackCharacters(ocids: ReadonlySet<string>): Promise<void> {
  const remaining = await writePreferenceRecords(() => writeWithout(ocids))
  if (remaining === null) return
  await showUntracked(remaining)
  if (remaining.length === 0) await useAppEntryStore.getState().resolveFromStorage()
}

/**
 * 사용자가 부계정을 지울 때의 추적 해제. 서버가 받은 뒤에 기기에 남긴다. 받지 않으면 추적 목록을 그대로 두고 던진다.
 *
 * 서버의 부계정 등록을 해제하기 전에 부른다. 등록을 해제한 뒤에는 서버가 그 메이플 ID 의 추적 줄을 받지 않는다.
 *
 * 하나도 남지 않아도 진입 단계는 다시 판정하지 않는다. 부른 쪽이 등록 해제와 키 삭제를 마친 뒤에 한다. 먼저 하면 해제가 실패했을 때
 * 묻는 창이 선 화면이 사라진다.
 *
 * @see docs/foundation/server-sync.md `손으로 적는 저장`
 */
export async function saveUntrackedCharacters(ocids: ReadonlySet<string>): Promise<void> {
  const remaining = await runManualSave(SAVE_ROUTES.characterUntrackAccount, (session) => writeWithout(ocids, session))
  if (remaining !== null) await showUntracked(remaining)
}
