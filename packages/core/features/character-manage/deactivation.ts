/** 캐릭터 관리의 저장이 비활성화하는 메이플 ID 와, 새 계정을 등록한 뒤 캐릭터 관리에서 열 메이플 ID 의 계산. */
import { accountOfOcid, type CharacterAccountSighting } from '../../lib/mvp/membership'
import type { MapleAccount } from '../../types'
import { inactiveMapleIdsOf } from '../maple-id/inactive'
import { sortAccountSummaries, summarizeAccount } from './derivations'

/**
 * 저장된 목록에는 추적 캐릭터가 있었고 이번 저장으로 하나도 남지 않는 메이플 ID.
 *
 * @param saved 저장된 추적 목록
 * @param draft 저장하려는 추적 목록
 * @param ownerOf 캐릭터의 메이플 ID. 모르면 `null`
 */
export function deactivatedBySaveOf(
  saved: readonly string[],
  draft: readonly string[],
  ownerOf: (ocid: string) => string | null,
): string[] {
  const before = saved.map(ownerOf).filter((mapleId): mapleId is string => mapleId !== null)
  return [...inactiveMapleIdsOf(draft, ownerOf, before)]
}

/** 캐릭터 → 메이플 ID. 지금 받은 목록이 먼저고, 거기 없는 캐릭터는 본 기록에서 찾는다. */
export function mapleIdsOfCharacters(
  sightings: readonly CharacterAccountSighting[],
  accounts: readonly MapleAccount[],
): Map<string, string> {
  const mapleIds = new Map<string, string>()
  for (const { ocid } of sightings) if (!mapleIds.has(ocid)) mapleIds.set(ocid, accountOfOcid(sightings, ocid)!)
  for (const account of accounts) for (const { ocid } of account.characters) mapleIds.set(ocid, account.accountId)
  return mapleIds
}

/**
 * 새로 등록한 계정에서 캐릭터 관리가 열 메이플 ID. 대표 캐릭터의 레벨이 가장 높은 것이다. 추적 캐릭터가 이미 있는 계정이면 `null` 이다.
 *
 * @param accounts 등록한 넥슨 계정의 `character/list`
 */
export function mapleIdToOpenOf(accounts: readonly MapleAccount[], tracked: readonly string[]): string | null {
  if (accounts.some((account) => account.characters.some((character) => tracked.includes(character.ocid)))) return null
  return sortAccountSummaries(accounts.flatMap((account) => summarizeAccount(account) ?? []))[0]?.accountId ?? null
}
