/**
 * 이 기기에 쓸 수 있는 키가 없는 부계정을 가르는 계산. 새 기기의 것(메이플 ID 를 모름)은 받기가 넣지 않고, 키가 있던 기기의 것(메이플 ID 는
 * 알지만 키가 무효이거나 지워짐)은 기록을 숨긴다(`features/maple-id/inactive.ts`).
 *
 * @see docs/foundation/server-sync.md `키 없는 부계정의 기록`
 */
import { nexonIdHashHex } from '../../lib/crypto/nexon-id-hash'
import type { NexonAuthConfig } from '../../types/auth'
import { getAuthConfig } from '../../storage/api-key'
import { getMapleIdsByNexonAccount } from '../../storage/character-accounts'

/** 넥슨을 부를 수 있는 넥슨 계정 id. 로그인과 그 로그인의 무효 표시 없는 부계정 키, 로그인이 없으면 메인 키다. */
export function usableNexonAccountIdsOf(config: NexonAuthConfig | null): Set<string> {
  if (config === null) return new Set()
  if (config.login === null) return new Set(config.mainKeyId === null ? [] : [config.mainKeyId])
  const loginId = config.login.id
  return new Set([loginId, ...config.apiKeys.filter((key) => key.loginId === loginId && key.invalid === undefined).map((key) => key.id)])
}

/** 메이플 ID 마다 본 넥슨 계정 id. */
function accountsByMapleId(byAccount: ReadonlyMap<string, readonly string[]>): Map<string, string[]> {
  const byMapleId = new Map<string, string[]>()
  for (const [account, mapleIds] of byAccount) {
    for (const mapleId of mapleIds) byMapleId.set(mapleId, [...(byMapleId.get(mapleId) ?? []), account])
  }
  return byMapleId
}

/**
 * 키가 있던 기기의 메이플 ID. `character_accounts` 에서 본 메이플 ID 가운데 본 넥슨 계정이 모두 쓸 수 없는 것이다. 넥슨 계정을 모르고 본
 * 메이플 ID 는 들지 않는다.
 *
 * @param byAccount `getMapleIdsByNexonAccount` 의 값
 */
export function keyLostMapleIdsOf(config: NexonAuthConfig | null, byAccount: ReadonlyMap<string, readonly string[]>): Set<string> {
  if (config === null) return new Set()
  const usable = usableNexonAccountIdsOf(config)
  const lost = [...accountsByMapleId(byAccount)].filter(([, accounts]) => !accounts.some((account) => usable.has(account)))
  return new Set(lost.map(([mapleId]) => mapleId))
}

/** 넥슨을 부를 수 있는 넥슨 계정의 메이플 ID 해시. 받기가 지운 메이플 ID 를 다시 받을지 가른다. */
export async function loadUsableMapleIdHashes(): Promise<Set<string>> {
  const [config, byAccount] = await Promise.all([getAuthConfig().catch(() => null), getMapleIdsByNexonAccount()])
  const usable = usableNexonAccountIdsOf(config)
  return new Set([...byAccount].filter(([account]) => usable.has(account)).flatMap(([, mapleIds]) => mapleIds.map(nexonIdHashHex)))
}
