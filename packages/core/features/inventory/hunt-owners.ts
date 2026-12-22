/**
 * 인벤토리 사냥 조각 · 코어 칸의 주인. 보유는 캐릭터마다 세지만 칸은 메이플 ID · 월드마다 선다. 다른 메이플 ID 나 다른 월드의 조각은
 * 한 창고에 있지 않아, 한 칸에 더하면 한 번에 팔 수 있는 조각처럼 보인다.
 */
import { compareByName } from '../../lib/character-order'
import { holderFaceOcid, ownerFaceOcid, type OwnerCharacter } from './owner-face'

/** 사냥 칸 하나의 주인. */
export interface HuntOwner {
  /** 칸 key 에 드는 값. 메이플 ID · 월드마다, 그것을 모르면 캐릭터마다 다르다 */
  readonly key: string
  /** 칸 왼쪽 위의 얼굴. 판매 시트에서 `untracked` 의 보유를 함께 세는 줄이다 */
  readonly faceOcid: string
  /** 판매 시트의 캐릭터 목록. 그 메이플 ID · 월드에 있는 캐릭터 관리의 캐릭터이고 캐릭터 관리 차례다 */
  readonly ocids: readonly string[]
  /** 그 칸에 보유가 든 캐릭터 관리에서 뺀 캐릭터. 이름순이다. 판매 시트의 목록에 서지 않고 얼굴 캐릭터의 줄이 함께 센다 */
  readonly untracked: readonly string[]
}

/** 주인마다 더한 사냥 보유. 칸 하나가 된다. */
export interface HuntHolding {
  readonly itemKey: string
  readonly owner: HuntOwner
  readonly quantity: number
}

/** 캐릭터의 메이플 ID · 월드. 둘 중 하나를 모르면 `null` 이다 */
type Home = { readonly accountId: string | null; readonly worldKey: string | null }

type OwnerDraft = { key: string; faceOcid: string; ocids: string[]; untracked: string[]; rank: number }

/**
 * 캐릭터마다의 사냥 보유를 주인마다 더한 것. 메이플 ID · 월드를 모두 아는 캐릭터는 그 메이플 ID · 월드로 모으고, 모르는 캐릭터 관리의
 * 캐릭터는 그 캐릭터 혼자가 주인이다. 캐릭터 관리에서 뺀 캐릭터의 보유는 그 메이플 ID · 월드의 칸에 들고, 대표 캐릭터를 정할 수 없으면
 * 더하지 않는다. 보일 얼굴이 없기 때문이다. 보유가 0 이하인 캐릭터도 더하지 않는다. 인벤토리는 가진 것을 파는 화면이라 팔 수 없는
 * 마이너스를 더하면 같은 창고의 다른 캐릭터가 가진 조각이 줄어 보인다.
 *
 * 아이템은 처음 나온 차례이고, 같은 아이템의 주인끼리는 캐릭터 관리에서 가장 앞선 캐릭터의 차례다.
 *
 * @param holdings 캐릭터마다의 보유. 아이템 차례(조각 · 낮은 지역의 코어)로 온다
 * @param characters 캐릭터 관리의 캐릭터. 캐릭터 관리 차례다
 * @param homeOf 보유한 캐릭터의 메이플 ID · 월드. 캐릭터 관리에서 뺀 캐릭터도 묻는다
 * @param representativeOcid 앱의 대표 캐릭터. 얼굴을 고를 때 먼저 본다
 * @param nameOf 캐릭터 관리에서 뺀 캐릭터의 이름. 주인의 `untracked` 차례다
 */
export function huntHoldingsByOwner(
  holdings: readonly { readonly ocid: string; readonly itemKey: string; readonly quantity: number }[],
  characters: readonly OwnerCharacter[],
  homeOf: (ocid: string) => Home,
  representativeOcid: string | null,
  nameOf: (ocid: string) => string,
): HuntHolding[] {
  const owners = new Map<string, OwnerDraft>()
  const ownerOf = (ocid: string): OwnerDraft | null => {
    const home = homeOf(ocid)
    if (holderFaceOcid(ocid, home, characters, representativeOcid) === null) return null
    const { accountId, worldKey } = home
    // 여기 오는 캐릭터는 메이플 ID · 월드를 모르면 캐릭터 관리의 캐릭터이고, 알면 그 메이플 ID · 월드에 캐릭터 관리의 캐릭터가 있다.
    const key = accountId === null || worldKey === null ? `character:${ocid}` : `account:${accountId}:${worldKey}`
    let owner = owners.get(key)
    if (owner === undefined) {
      const ocids =
        accountId === null || worldKey === null
          ? [ocid]
          : characters.filter((each) => each.accountId === accountId && each.worldKey === worldKey).map((each) => each.ocid)
      const faceOcid = accountId === null || worldKey === null ? ocid : ownerFaceOcid({ accountId, worldKey }, characters, representativeOcid)!
      const rank = Math.min(...ocids.map((each) => characters.findIndex((one) => one.ocid === each)))
      owner = { key, faceOcid, ocids, untracked: [], rank }
      owners.set(key, owner)
    }
    if (!owner.ocids.includes(ocid) && !owner.untracked.includes(ocid)) owner.untracked.push(ocid)
    return owner
  }

  const sums = new Map<string, { itemKey: string; owner: OwnerDraft; quantity: number }>()
  for (const holding of holdings) {
    if (holding.quantity <= 0) continue
    const owner = ownerOf(holding.ocid)
    if (owner === null) continue
    const id = `${holding.itemKey}\n${owner.key}`
    const sum = sums.get(id)
    if (sum === undefined) sums.set(id, { itemKey: holding.itemKey, owner, quantity: holding.quantity })
    else sum.quantity += holding.quantity
  }

  const itemKeys = [...new Set([...sums.values()].map((sum) => sum.itemKey))]
  return itemKeys.flatMap((itemKey) =>
    [...sums.values()]
      .filter((sum) => sum.itemKey === itemKey)
      .sort((left, right) => left.owner.rank - right.owner.rank)
      .map(({ owner: { key, faceOcid, ocids, untracked }, quantity }) => ({
        itemKey,
        owner: { key, faceOcid, ocids, untracked: [...untracked].sort((left, right) => compareByName(nameOf(left), nameOf(right))) },
        quantity,
      })),
  )
}
