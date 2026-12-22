/**
 * 기록을 숨길 메이플 ID 의 판정. 추적 캐릭터가 하나도 없어 비활성화된 메이플 ID 와, 이 기기에 쓸 수 있는 키가 없는 부계정의 메이플 ID 를
 * 함께 든다. 저장하지 않고 추적 목록과 캐릭터의 메이플 ID 로 계산한다.
 *
 * @see docs/features/character.md `비활성화`
 */
import { accountOfOcid, type CharacterAccountSighting } from '../../lib/mvp/membership'
import { getAuthConfig } from '../../storage/api-key'
import { getCharacterAccountSightings, getMapleIdsByNexonAccount } from '../../storage/character-accounts'
import { getTrackedCharacterOcids } from '../../storage/character-selection'
import type { NexonAuthConfig } from '../../types/auth'
import { withSqliteFallback } from '../boss-profit/sqlite-guards'
import { keyLostMapleIdsOf } from '../server-sync/keyless'

/** 기록을 숨길 메이플 ID 와 그 캐릭터 */
export interface HiddenMapleIds {
  mapleIds: ReadonlySet<string>
  /** 캐릭터 → 그 메이플 ID */
  ocids: ReadonlyMap<string, string>
}

export const NO_HIDDEN_MAPLE_IDS: HiddenMapleIds = { mapleIds: new Set(), ocids: new Map() }

/**
 * `mapleIds` 가운데 추적 캐릭터가 하나도 없는 메이플 ID. 메이플 ID 를 모르는 추적 캐릭터가 있으면 비어 있다. 그 캐릭터의 메이플 ID 를
 * 비활성화로 잘못 보면 관리하는 캐릭터의 기록이 사라지기 때문이다.
 *
 * @param ownerOf 캐릭터의 메이플 ID. 모르면 `null`
 */
export function inactiveMapleIdsOf(
  tracked: readonly string[],
  ownerOf: (ocid: string) => string | null,
  mapleIds: Iterable<string>,
): Set<string> {
  const active = new Set(tracked.map(ownerOf))
  return active.has(null) ? new Set() : new Set([...mapleIds].filter((mapleId) => !active.has(mapleId)))
}

export interface HiddenMapleIdsInput {
  config: NexonAuthConfig | null
  /** `getMapleIdsByNexonAccount` 의 값 */
  byAccount: ReadonlyMap<string, readonly string[]>
  sightings: readonly CharacterAccountSighting[]
  /** 추적 목록. 비었거나 `null` 이면 비활성화하지 않는다 */
  tracked: readonly string[] | null
}

export function hiddenMapleIdsOf({ config, byAccount, sightings, tracked }: HiddenMapleIdsInput): HiddenMapleIds {
  const ownerByOcid = new Map<string, string>()
  for (const ocid of new Set(sightings.map((one) => one.ocid))) ownerByOcid.set(ocid, accountOfOcid(sightings, ocid)!)
  const mapleIds = keyLostMapleIdsOf(config, byAccount)
  if (tracked !== null && tracked.length > 0) {
    const inactive = inactiveMapleIdsOf(tracked, (ocid) => ownerByOcid.get(ocid) ?? null, sightings.map((one) => one.accountId))
    for (const mapleId of inactive) mapleIds.add(mapleId)
  }
  return { mapleIds, ocids: new Map([...ownerByOcid].filter(([, mapleId]) => mapleIds.has(mapleId))) }
}

/**
 * 기록이 숨는가. 메이플 ID 기록은 적힌 메이플 ID 로, 캐릭터 기록은 그 캐릭터의 메이플 ID 로 가른다. 주인을 모르는 기록은 숨기지 않는다.
 *
 * @param mapleId 메이플 ID 기록의 메이플 ID. 캐릭터 기록은 `undefined`
 * @param ocid 캐릭터 기록의 캐릭터. 메이플 ID 기록은 `null`
 */
export function isHiddenRecord(hidden: HiddenMapleIds, mapleId: string | undefined, ocid: string | null): boolean {
  if (mapleId !== undefined) return hidden.mapleIds.has(mapleId)
  return ocid !== null && hidden.ocids.has(ocid)
}

/** 기기에 저장된 값으로 계산한다. 읽지 못하면 아무것도 숨기지 않는다. 던지지 않는다. */
export function loadHiddenMapleIds(): Promise<HiddenMapleIds> {
  return withSqliteFallback(
    Promise.all([
      getAuthConfig().catch(() => null),
      getMapleIdsByNexonAccount(),
      getCharacterAccountSightings(),
      getTrackedCharacterOcids().catch(() => null),
    ]).then(([config, byAccount, sightings, tracked]) => hiddenMapleIdsOf({ config, byAccount, sightings, tracked })),
    NO_HIDDEN_MAPLE_IDS,
  )
}
