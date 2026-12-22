/**
 * 인벤토리 격자가 읽는 값. 미입력 보스 드롭은 기간을 가리지 않고 모은다.
 */
import { findHuntCore } from '../../lib/cashbook/hunting-grounds'
import { mapleIdNameOf } from '../../lib/maple-id-name'
import { accountOfOcid } from '../../lib/mvp/membership'
import { worldNameOf } from '../../lib/world/worlds'
import { getAllBossDropRecords } from '../../storage/boss-drops'
import { getRecordedCharacterOcids } from '../../storage/boss-profit'
import { getCharacterAccountSightings } from '../../storage/character-accounts'
import { getRepresentativeCharacter, getTrackedCharacterOcids } from '../../storage/character-selection'
import { getHuntCoreHoldings, getHuntFragmentHoldings } from '../../storage/income'
import { getInventoryItems, SOL_ERDA_FRAGMENT_ITEM_KEY } from '../../storage/inventory'
import { getMapleIdNames } from '../../storage/maple-id-names'
import { getScheduleProbeLedger } from '../../storage/schedule-probe-ledger'
import { resolveDisplayProfiles } from '../character-profile/resolve'
import { loadHiddenMapleIds } from '../maple-id/inactive'
import { readCharacterBasic } from '../schedule-sync/read-schedule'
import { buildInventoryCells, type InventoryCell } from './cells'
import { huntHoldingsByOwner } from './hunt-owners'
import { holderFaceOcid, ownerFaceOcid, type OwnerCharacter } from './owner-face'

/** 칸 오른쪽 위에 서는 얼굴 하나. */
export interface InventoryFace {
  name: string
  imageUrl: string | null
  unavailable: boolean
}

export interface InventoryView {
  cells: InventoryCell[]
  /** 칸의 `faceOcid` → 얼굴. 프로필을 못 찾은 캐릭터는 들지 않는다 */
  faces: Readonly<Record<string, InventoryFace>>
  /** 넣은 아이템 줄 id → `메이플 ID 이름 · 월드`. 판매 · 수정 시트와 삭제 확인이 주인을 적는다 */
  owners: Readonly<Record<string, string>>
}

type Sightings = Awaited<ReturnType<typeof getCharacterAccountSightings>>

/** 캐릭터의 메이플 ID · 월드. 메이플 ID 는 본 기록에서, 월드는 캐릭터 기본 정보 캐시에서 읽는다. 추적을 푼 캐릭터도 남아 있다. */
function homeOf(sightings: Sightings, ocid: string): { accountId: string | null; worldKey: string | null } {
  return { accountId: accountOfOcid(sightings, ocid), worldKey: readCharacterBasic(ocid)?.profile?.worldKey ?? null }
}

/** 얼굴을 고를 때 보는 추적 캐릭터. 이름 · 레벨은 캐릭터 기본 정보 캐시에서 읽는다. */
async function ownerCharactersOf(tracked: readonly string[], sightings: Sightings, now: Date): Promise<OwnerCharacter[]> {
  return Promise.all(
    tracked.map(async (ocid) => {
      const profile = readCharacterBasic(ocid)?.profile
      return {
        ocid,
        name: profile?.name ?? '',
        level: profile?.level ?? 0,
        ...homeOf(sightings, ocid),
        unavailable: (await getScheduleProbeLedger(ocid, now)).unavailable,
      }
    }),
  )
}

/**
 * 격자의 칸 전부. 미입력 드롭은 추적 캐릭터와 기록이 있는 캐릭터의 것이다. 캐릭터를 관리 목록에서 빼도 그 캐릭터의 미입력
 * 드롭은 `아이템 가격 입력` 화면처럼 계속 서고, 얼굴은 그 메이플 ID · 월드의 대표 캐릭터다. 숨은 메이플 ID 의 것과, 캐릭터 관리의
 * 캐릭터가 없어 대표 캐릭터를 정할 수 없는 것은 칸이 되지 않는다.
 *
 * @param todayDateKey 사냥 조각과 코어를 세는 날
 */
export async function loadInventory(todayDateKey: string, now: Date): Promise<InventoryView> {
  const tracked = (await getTrackedCharacterOcids()) ?? []
  const [recorded, hidden] = await Promise.all([getRecordedCharacterOcids().catch(() => []), loadHiddenMapleIds()])
  const shown = ({ ocid }: { ocid: string }): boolean => !hidden.ocids.has(ocid)
  const [drops, fragmentHoldings, coreHoldings, allItems, sightings, representativeOcid, mapleIdNames] = await Promise.all([
    getAllBossDropRecords([...new Set([...tracked, ...recorded])].filter((ocid) => shown({ ocid }))),
    getHuntFragmentHoldings(todayDateKey),
    getHuntCoreHoldings(todayDateKey),
    getInventoryItems(),
    getCharacterAccountSightings(),
    getRepresentativeCharacter(),
    getMapleIdNames().catch(() => ({})),
  ])
  const items = allItems.filter((item) => !hidden.mapleIds.has(item.accountId))
  const characters = await ownerCharactersOf(tracked, sightings, now)
  const hunts = huntHoldingsByOwner(
    [
      ...fragmentHoldings.filter(shown).map(({ ocid, quantity }) => ({ ocid, itemKey: SOL_ERDA_FRAGMENT_ITEM_KEY, quantity })),
      // 사냥 지역 표에 없는 코어는 아이템 key 를 몰라 칸을 세우지 않는다.
      ...coreHoldings.filter(shown).flatMap(({ ocid, itemId, quantity }) => {
        const core = findHuntCore(itemId)
        return core === null ? [] : [{ ocid, itemKey: core.key, quantity }]
      }),
    ],
    characters,
    (ocid) => homeOf(sightings, ocid),
    representativeOcid,
    (ocid) => readCharacterBasic(ocid)?.profile?.name ?? '',
  )
  const cells = buildInventoryCells({
    pendingDrops: drops.filter((drop) => drop.priceState === null),
    hunts,
    items,
    faceOf: (accountId, worldKey) => ownerFaceOcid({ accountId, worldKey }, characters, representativeOcid),
    dropFaceOf: (ocid) => holderFaceOcid(ocid, homeOf(sightings, ocid), characters, representativeOcid),
  })
  const faceOcids = [...new Set(cells.map((cell) => cell.faceOcid))]
  const profiles = await resolveDisplayProfiles(faceOcids)
  const faces: Record<string, InventoryFace> = {}
  for (const ocid of faceOcids) {
    const profile = profiles.get(ocid)
    if (profile === undefined) continue
    faces[ocid] = {
      name: profile.name,
      imageUrl: profile.imageUrl === '' ? null : profile.imageUrl,
      unavailable: characters.find((each) => each.ocid === ocid)?.unavailable ?? (await getScheduleProbeLedger(ocid, now)).unavailable,
    }
  }
  const owners: Record<string, string> = {}
  for (const item of items) {
    owners[item.id] = `${mapleIdNameOf(item.accountId, mapleIdNames)} · ${worldNameOf(item.worldKey, item.worldKey)}`
  }
  return { cells, faces, owners }
}

/** 넣기 시트의 메이플 ID · 월드 보기 하나. */
export interface InventoryOwner {
  accountId: string
  worldKey: string
  /** 메이플 ID 이름. 보기 첫 줄이다 */
  mapleIdName: string
  /** 그 메이플 ID · 월드의 대표 캐릭터 이름. 칸 얼굴과 같은 규칙으로 고른다. 보기 둘째 줄이다 */
  characterName: string
  /** 닫힌 칸에 서는 `메이플 ID 이름 · 월드` */
  label: string
}

/**
 * 넣기 시트의 메이플 ID · 월드 보기. 추적 캐릭터가 있는 메이플 ID · 월드이고, 같은 메이플 ID 라도 월드가 다르면 따로 선다.
 * 차례는 그 메이플 ID · 월드의 캐릭터 가운데 캐릭터 관리에서 가장 앞선 캐릭터의 자리다.
 */
export async function loadInventoryOwners(now: Date): Promise<InventoryOwner[]> {
  const [tracked, sightings, mapleIdNames, representativeOcid] = await Promise.all([
    getTrackedCharacterOcids().then((ocids) => ocids ?? []),
    getCharacterAccountSightings(),
    getMapleIdNames().catch(() => ({})),
    getRepresentativeCharacter(),
  ])
  const characters = await ownerCharactersOf(tracked, sightings, now)
  const owners: InventoryOwner[] = []
  for (const character of characters) {
    const { accountId, worldKey } = character
    if (accountId === null || worldKey === null) continue
    if (owners.some((each) => each.accountId === accountId && each.worldKey === worldKey)) continue
    const faceOcid = ownerFaceOcid({ accountId, worldKey }, characters, representativeOcid)
    const mapleIdName = mapleIdNameOf(accountId, mapleIdNames)
    owners.push({
      accountId,
      worldKey,
      mapleIdName,
      characterName: characters.find((each) => each.ocid === faceOcid)?.name ?? '',
      label: `${mapleIdName} · ${worldNameOf(worldKey, worldKey)}`,
    })
  }
  return owners
}
