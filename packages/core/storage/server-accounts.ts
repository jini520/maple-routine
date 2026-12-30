/**
 * 서버가 계정을 어디까지 아는지. Preferences 의 JSON 한 칸이다.
 *
 * 깨진 값은 빈 값으로 읽는다. 처음부터 다시 알리고 등록해도 서버가 더하기만 하고 이미 있는 등록은 그대로라 줄이 늘지 않는다.
 */
import { STORAGE_KEYS } from './keys'
import { preferences } from './ports'

/** 메이플 ID 를 마지막으로 알린 신원과 그때 서버가 돌려준 목록 */
export interface ReportedMapleIds {
  /** 로그인이면 세션의 해시, 키면 `x-maple-id-hash` 의 값. 넥슨 계정 id 는 로그인이 키의 것을 이어받아 신원을 가리지 못한다 */
  identity: string
  /** 서버가 돌려준 메이플 ID 해시 */
  mapleIds: string[]
}

export interface ServerAccountsState {
  /** 알린 적이 없으면 `null` */
  reported: ReportedMapleIds | null
  /** 등록한 부계정 키. `로그인 계정 id:키 해시` 다. 로그인이 바뀌면 같은 키도 그 로그인에 다시 등록한다 */
  registered: string[]
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((one) => typeof one === 'string')
}

/** 넥슨 계정 id 마다 적던 옛 값은 신원이 없어 `null` 로 읽는다. */
function reportedOf(value: unknown): ReportedMapleIds | null {
  if (typeof value !== 'object' || value === null) return null
  const { identity, mapleIds } = value as { identity?: unknown; mapleIds?: unknown }
  return typeof identity === 'string' && isStringArray(mapleIds) ? { identity, mapleIds } : null
}

export async function getServerAccounts(): Promise<ServerAccountsState> {
  const empty: ServerAccountsState = { reported: null, registered: [] }
  const raw = await preferences.get(STORAGE_KEYS.serverAccounts)
  if (raw === null) return empty
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>
    return { reported: reportedOf(parsed.reported), registered: isStringArray(parsed.registered) ? parsed.registered : [] }
  } catch {
    return empty
  }
}

export async function setServerAccounts(state: ServerAccountsState): Promise<void> {
  await preferences.set(STORAGE_KEYS.serverAccounts, JSON.stringify(state))
}
