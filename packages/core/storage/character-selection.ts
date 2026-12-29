import { preferences, type PreferencesPort } from './ports'
import { lastSelectedCharacterKey, representativeCharacterKey, trackedCharactersKey } from './keys'
import { prefsOf, type SaveSession } from './save-session'
import { enqueueChangedPreferenceRecords, preferenceRecordIdOf, removeServerSyncTable } from './server-sync-queue'

const LEGACY_TRACKED_KEYS = [
  'trackedCharacters:content',
  'trackedCharacters:boss',
  'trackedCharacters:daily',
  'trackedCharacters:weekly',
] as const

// 화면마다 따로 적던 옛 고른 캐릭터. 고른 캐릭터는 이제 저장하지 않으므로 옮기지 않고 함께 지운다.
const LEGACY_LAST_SELECTED_CONTENT_KEY = 'lastSelectedCharacter:content'
const LEGACY_LAST_SELECTED_BOSS_KEY = 'lastSelectedCharacter:boss'

function parseOcids(value: string | null): string[] | null {
  if (value === null) {
    return null
  }

  try {
    return JSON.parse(value) as string[]
  } catch {
    return null
  }
}

function dedupeByOcid(ocids: string[]): string[] {
  return Array.from(new Set(ocids))
}

// 마이그레이션(1회): 화면별로 갈려 있던 추적 목록을 단일 키로 합친다.
// content∪boss뿐 아니라 daily/weekly(이전 설치본)까지 흡수하는 이유. 통합 후에는
// content 키를 더 이상 쓰지 않아 기존 daily/weekly → content/boss 이관 체인이 끊기므로,
// 그 시대에서 바로 올라오는 설치본의 목록이 통째로 유실된다.
async function runUnifyMigration(): Promise<void> {
  const existing = await preferences.get(trackedCharactersKey())
  if (existing !== null) {
    return
  }

  const legacyLists = await Promise.all(
    LEGACY_TRACKED_KEYS.map(async (key) => parseOcids(await preferences.get(key))),
  )

  if (legacyLists.every((list) => list === null)) {
    return
  }

  const merged = dedupeByOcid(legacyLists.flatMap((list) => list ?? []))
  await preferences.set(trackedCharactersKey(), JSON.stringify(merged))

  await Promise.all(
    [
      ...LEGACY_TRACKED_KEYS,
      LEGACY_LAST_SELECTED_CONTENT_KEY,
      LEGACY_LAST_SELECTED_BOSS_KEY,
    ].map((key) => preferences.remove(key)),
  )
}

// 마이그레이션은 읽고-수정하고-쓰는 구간이라, 여러 화면이 추적 목록을 Promise.all로
// 동시에 조회하면 락 없이 겹쳐 돌다가 한쪽이 레거시 키를 지운 뒤 다른 쪽이 더 작은 합집합으로
// 덮어쓸 수 있다(character-basic-cache의 인덱스 락과 동일한 문제·동일한 해법).
let migrationLock: Promise<void> = Promise.resolve()

function migrateLegacyCharacterSelection(): Promise<void> {
  const result = migrationLock.then(runUnifyMigration, runUnifyMigration)
  migrationLock = result.then(
    () => undefined,
    () => undefined,
  )
  return result
}

/**
 * @param session 손으로 적는 저장이 주는 쓰는 곳. 주면 그 저장이 모아 둔 값을 먼저 읽음
 */
export async function getTrackedCharacterOcids(session?: SaveSession): Promise<string[] | null> {
  await migrateLegacyCharacterSelection()

  const value = await prefsOf(session).get(trackedCharactersKey())
  return parseOcids(value)
}

// 참조 무결성은 **쓰는 쪽**이 지킨다. 저장된 대표가 새 목록에 없으면 그 키를
// 지운다. 판정을 목록 저장 안에 두는 이유는 대표가 목록을 벗어날 수 있는 순간이 "저장 시점"
// 하나뿐이라서다. 지우고 나면 규칙대로 첫 번째가 (읽는 쪽에서) 임시 대표가 된다.
async function pruneDanglingRepresentative(prefs: PreferencesPort, ocids: string[]): Promise<void> {
  const representative = await prefs.get(representativeCharacterKey())
  if (representative !== null && !ocids.includes(representative)) {
    await prefs.remove(representativeCharacterKey())
  }
}

/** 추적 캐릭터마다 대기 줄 하나. 서버 줄은 차례와 대표 표시를 든다. 대표를 고르지 않았으면 모두 대표가 아니다. */
async function trackedRecords(prefs: PreferencesPort = preferences): Promise<Map<string, unknown>> {
  const ocids = parseOcids(await prefs.get(trackedCharactersKey())) ?? []
  const representative = await prefs.get(representativeCharacterKey())
  return new Map(
    ocids.map((ocid, index) => [
      preferenceRecordIdOf('trackedCharacters', [ocid]),
      { sortOrder: index, isRepresentative: ocid === representative },
    ]),
  )
}

/** 처음 동기화가 넣는 대기 줄 id. 저장 함수가 넣는 것과 같다. */
export async function trackedCharacterSyncRecordIds(): Promise<string[]> {
  return [...(await trackedRecords()).keys()]
}

/** 추적 목록이나 대표를 바꾸는 쓰기. 차례나 대표 표시가 바뀐 캐릭터를 대기 표에 넣는다. */
async function withTrackedRecords(session: SaveSession | undefined, write: (prefs: PreferencesPort) => Promise<void>): Promise<void> {
  const prefs = prefsOf(session)
  const before = await trackedRecords(prefs)
  await write(prefs)
  await enqueueChangedPreferenceRecords('trackedCharacters', before, await trackedRecords(prefs), session)
}

/**
 * @param session 손으로 적는 저장이 주는 쓰는 곳. 주면 서버가 받은 뒤에 Preferences 에 적힘
 */
export async function setTrackedCharacterOcids(ocids: string[], session?: SaveSession): Promise<void> {
  await withTrackedRecords(session, async (prefs) => {
    await prefs.set(trackedCharactersKey(), JSON.stringify(ocids))
    await pruneDanglingRepresentative(prefs, ocids)
  })
}

/**
 * 로그인할 때 앞 로그인의 목록을 비운다. 대기 표에 넣지 않는다. 넣으면 새 기기의 로그인이 서버의 추적 목록을 지운다. 추적 캐릭터의 대기
 * 줄도 지운다. 남기면 올리기가 원본이 없다고 지우기를 보내, 같은 사람이 다시 로그인했을 때 서버의 추적 목록을 지운다.
 */
export async function clearTrackedCharacterOcids(): Promise<void> {
  await preferences.remove(trackedCharactersKey())
  // 목록은 이미 비웠다. 대기 줄을 못 지웠다고 로그인을 막지 않는다.
  await removeServerSyncTable('trackedCharacters').catch(() => undefined)
}

/**
 * 추적 목록과 대표를 한 호출로 하는 저장.
 *
 * 호출부가 목록과 대표를 따로 저장하면 그 사이에 둘이 어긋난 상태가 실재한다(대표가 목록에 없는
 * 순간). 목록을 먼저 쓰고. 그래서 목록 저장이 실패하면 대표도 손대지 않은 채 끝난다. 대표는
 * 그 목록 기준으로만 확정한다. 대표가 `null`이거나 목록에 없으면 키를 지운다.
 *
 * @param session 손으로 적는 저장이 주는 쓰는 곳. 주면 서버가 받은 뒤에 Preferences 에 적힘
 */
export async function setCharacterSelection(
  ocids: string[],
  representativeOcid: string | null,
  session?: SaveSession,
): Promise<void> {
  await setTrackedCharacterOcids(ocids, session)

  if (representativeOcid !== null && ocids.includes(representativeOcid)) {
    await setRepresentativeCharacter(representativeOcid, session)
    return
  }

  await clearRepresentativeCharacter(session)
}

/**
 * 월드 이전으로 ocid 가 바뀐 캐릭터를 **추적 목록에서 갈아끼운다**.
 *
 * 사용자가 확인 모달에서 그렇다고 답할 때만 불린다. 앱이 스스로 부르는 자리는 없다.
 *
 * 바뀌는 것은 **추적 목록의 그 자리와, 옛 ocid 를 가리키던 대표 표식**뿐이다. 기록
 * (`boss_profit_records`)·프로필 스냅샷·조회 원장은 안 건드린다. 챌린저스에서 만들어진 기록은
 * 챌린저스 기록으로 남아야 하고, 보스 수익 화면은 `추적 목록 ∪ 기록을 남긴 캐릭터` 를 그리므로
 * 추적에서 빠져도 과거 카드가 안 사라진다.
 *
 * **자리를 지킨다.** 빼고 뒤에 붙이면 사용자가 끌어서 맞춰 둔 순서가 그 캐릭터만 맨 아래로
 * 떨어진다.
 *
 * 새 ocid 가 이미 목록에 있으면(모달을 띄워 둔 채 손으로 추가한 경우) 옛 자리만 빼고 중복을
 * 안 만든다. 같은 ocid 가 두 번 서면 격자 키가 겹쳐 행 하나가 조용히 사라진다.
 *
 * **바뀐 목록을 돌려준다.** 저장소만 고치면 화면은 스토어가 든 옛 목록을 그대로 보여 주고,
 * 그 상태에서 저장을 누르면 방금 뺀 ocid 가 다시 쓰인다. 호출부가 이 값을 앱 상태에 전파해야
 * 한다. 할 일이 없었으면 `null`.
 *
 * @param session 손으로 적는 저장이 주는 쓰는 곳. 주면 서버가 받은 뒤에 Preferences 에 적힘
 */
export async function replaceTrackedCharacter(
  oldOcid: string,
  newOcid: string,
  session?: SaveSession,
): Promise<string[] | null> {
  const tracked = await getTrackedCharacterOcids(session)
  if (tracked === null || !tracked.includes(oldOcid)) {
    return null
  }

  // **대표를 목록보다 먼저 읽는다.** `setTrackedCharacterOcids` 안의
  // `pruneDanglingRepresentative` 가 새 목록에 없는 대표를 지우므로, 쓰고 나서 읽으면 옛 대표가
  // 이미 `null` 이라 옮길 대상을 잃는다.
  const wasRepresentative = (await getRepresentativeCharacter(session)) === oldOcid

  const replaced = [...new Set(tracked.map((ocid) => (ocid === oldOcid ? newOcid : ocid)))]
  // 쓰기는 목록이 먼저다. 대표를 앞세우면 목록 저장이 실패했을 때 목록에 없는 대표가 남는다
  // (`setCharacterSelection` 과 같은 순서).
  await setTrackedCharacterOcids(replaced, session)

  if (wasRepresentative) {
    await setRepresentativeCharacter(newOcid, session)
  }
  return replaced
}

/**
 * 조회할 수 없게 된 ocid 를 **추적 목록에서만 뺀다**.
 *
 * 옮겨간 캐릭터를 이미 관리 중일 때의 처방이다. 사용자가 확인 모달에서 누를 때만 불리고 앱이
 * 스스로 부르는 자리는 없다.
 *
 * 위 `replaceTrackedCharacter` 를 안 쓰는 것은 **남는 캐릭터의 자리** 때문이다. 교체는 옛 자리를
 * 새 ocid 가 물려받는데, 여기서는 새 ocid 가 이미 제 자리에 서 있어 끌어오면 사용자가 맞춰 둔
 * 순서가 이유 없이 바뀐다.
 *
 * 기록·프로필 스냅샷·조회 원장은 안 건드린다. 대표가 이 ocid 였으면 `setTrackedCharacterOcids`
 * 안의 참조 무결성이 키를 지운다.
 *
 * **남은 목록을 돌려준다**(교체와 같은 이유). 저장소만 고치면 화면이 스토어가 든 옛 목록을 그대로
 * 보여 주고, 그 상태에서 저장하면 방금 뺀 ocid 가 다시 쓰인다. 할 일이 없었으면 `null`.
 *
 * @param session 손으로 적는 저장이 주는 쓰는 곳. 주면 서버가 받은 뒤에 Preferences 에 적힘
 */
export async function removeTrackedCharacter(ocid: string, session?: SaveSession): Promise<string[] | null> {
  const tracked = await getTrackedCharacterOcids(session)
  if (tracked === null || !tracked.includes(ocid)) {
    return null
  }

  const remaining = tracked.filter((candidate) => candidate !== ocid)
  await setTrackedCharacterOcids(remaining, session)
  return remaining
}

/**
 * @param session 손으로 적는 저장이 주는 쓰는 곳. 주면 그 저장이 모아 둔 값을 먼저 읽음
 */
export async function getRepresentativeCharacter(session?: SaveSession): Promise<string | null> {
  return prefsOf(session).get(representativeCharacterKey())
}

/**
 * @param session 손으로 적는 저장이 주는 쓰는 곳. 주면 서버가 받은 뒤에 Preferences 에 적힘
 */
export async function setRepresentativeCharacter(ocid: string, session?: SaveSession): Promise<void> {
  await withTrackedRecords(session, (prefs) => prefs.set(representativeCharacterKey(), ocid))
}

/**
 * 목록을 먼저 비운 로그인에서는 바뀐 캐릭터가 없어 대기 표에 넣지 않는다.
 *
 * @param session 손으로 적는 저장이 주는 쓰는 곳. 주면 서버가 받은 뒤에 Preferences 에 적힘
 */
export async function clearRepresentativeCharacter(session?: SaveSession): Promise<void> {
  await withTrackedRecords(session, (prefs) => prefs.remove(representativeCharacterKey()))
}

/** 옛 설치본이 남긴 고른 캐릭터를 지우는 함수. 고른 캐릭터는 메모리에만 두므로 아무도 읽지 않는다. */
export async function removeLegacyLastSelectedCharacter(): Promise<void> {
  await preferences.remove(lastSelectedCharacterKey())
}
