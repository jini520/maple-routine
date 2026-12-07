/**
 * 드롭 기록 시트에서 고르는 일. 앱의 시트와 웹의 드롭 기록 창이 같은 규칙으로 고르게 하려고 화면 밖에 둔다.
 *
 * 그 기간 · 난이도에 나오는 타일, 일반 아이템 고르기와 풀기, 상자 결과 넣기와 빼기, 난이도를 바꿀 때 남길 것, 상자 결과를 기록할 수
 * 있는지다. 값은 모두 새 배열로 돌려주고 받은 배열은 안 건드린다.
 */
import {
  dropTileKey,
  getBossDifficulties,
  getBossDropCandidates,
  getBossFixedDrops,
  getObtainableTileKeys,
  getRingBoxContents,
} from '../../lib/boss/boss-drops'
import { dropItemNameOf } from '../../lib/drop/drop-items'
import { BOSS_DIFFICULTIES, type BossDifficulty } from '../../types'
import type { DropCandidate, DropCategory, FixedDropGroup, RecordedDrop, SelectableDropCategory } from '../../types/drops'

/** 값나가는 장비를 소비보다 먼저 세운다 */
export const DROP_CATEGORY_ORDER: readonly SelectableDropCategory[] = ['equipment', 'consumable']

/** 한 난이도에서 고를 수 있는 것. 장비 · 소비 타일과 읽기 전용 고정 보상이다 */
export interface DropTiles {
  categories: { category: SelectableDropCategory; candidates: DropCandidate[] }[]
  fixedGroups: FixedDropGroup[]
  isEmpty: boolean
}

/**
 * 그 기간 · 난이도의 타일. 패치가 기간 첫날 안에서 적용되는 날이 있어 시계를 받는다. 09-17 패치는 오전 10시다.
 *
 * @example dropTilesOf('lotus', 'hard', '2026-11-26', new Date())
 */
export function dropTilesOf(bossKey: string, difficulty: BossDifficulty, periodKey: string, now: Date): DropTiles {
  const candidates = getBossDropCandidates(bossKey, periodKey, now).filter((candidate) => candidate.difficulties.includes(difficulty))
  const fixedGroups = getBossFixedDrops(bossKey, periodKey, now).filter((group) => group.difficulty === difficulty)
  const categories = DROP_CATEGORY_ORDER.map((category) => ({
    category,
    candidates: candidates.filter((candidate) => candidate.category === category),
  })).filter((entry) => entry.candidates.length > 0)
  return { categories, fixedGroups, isEmpty: candidates.length === 0 && fixedGroups.length === 0 }
}

/** 난이도 고르개의 후보. 드롭 표에 있는 난이도와 그 줄의 난이도다. 표에 없어도 줄의 난이도는 늘 선다 */
export function dropDifficultyOptionsOf(bossKey: string, rowDifficulty: BossDifficulty): BossDifficulty[] {
  const table = getBossDifficulties(bossKey)
  return BOSS_DIFFICULTIES.filter((difficulty) => table.includes(difficulty) || difficulty === rowDifficulty)
}

/** 상자에서 나온 것이 아닌, 그 아이템을 고른 기록 */
export function findNormalDrop(selected: readonly RecordedDrop[], key: string): RecordedDrop | undefined {
  return selected.find((drop) => drop.itemKey === key && drop.boxOrigin === undefined)
}

/** 그 상자에서 나온 결과 */
export function findBoxDrop(selected: readonly RecordedDrop[], boxKey: string): RecordedDrop | undefined {
  return selected.find((drop) => drop.boxOrigin !== undefined && drop.boxOriginKey === boxKey)
}

/** 일반 아이템을 고르거나 푼다. 새로 고른 기록은 식별자가 없고, 저장이 그 자리에서 만든다 */
export function toggleNormalDrop(selected: readonly RecordedDrop[], candidate: DropCandidate): RecordedDrop[] {
  if (findNormalDrop(selected, candidate.key) !== undefined) {
    return selected.filter((drop) => !(drop.itemKey === candidate.key && drop.boxOrigin === undefined))
  }
  return [...selected, { dropRecordId: null, category: candidate.category, itemKey: candidate.key, itemName: candidate.name, quantity: 1 }]
}

/** 상자 결과를 넣는다. 그 상자의 앞 결과는 갈아 끼운다. 상자 하나에서는 한 번 나온다 */
export function withBoxResult(
  selected: readonly RecordedDrop[],
  box: { key: string; name: string },
  category: DropCategory,
  itemKey: string,
  ringLevel?: number,
): RecordedDrop[] {
  const added: RecordedDrop = {
    dropRecordId: null,
    category,
    itemKey,
    itemName: dropItemNameOf(itemKey, itemKey),
    boxOriginKey: box.key,
    boxOrigin: box.name,
    ringLevel,
    quantity: 1,
  }
  return [...withoutBoxResult(selected, box.key), added]
}

export function withoutBoxResult(selected: readonly RecordedDrop[], boxKey: string): RecordedDrop[] {
  return selected.filter((drop) => !(drop.boxOrigin !== undefined && drop.boxOriginKey === boxKey))
}

/**
 * 난이도를 바꿀 때 남길 기록. 새 난이도에서도 나오는 것만 남긴다. 상자 결과는 상자가 새 난이도에 있으면 남는다(타일 기준이 상자
 * key 라서다). 타일 key 가 없는 옛 기록은 판정하지 않고 남긴다. 못 찾은 것이 못 먹은 것은 아니다.
 */
export function keepObtainableDrops(selected: readonly RecordedDrop[], bossKey: string, difficulty: BossDifficulty, periodKey: string): RecordedDrop[] {
  const available = getObtainableTileKeys(bossKey, difficulty, periodKey)
  return selected.filter((drop) => {
    const tileKey = dropTileKey(drop)
    return tileKey === null || available.has(tileKey)
  })
}

/** 상자 결과 고르기에서 고른 아이템과 레벨 */
export interface BoxPick {
  item: string | null
  level: number | null
}

export const NO_BOX_PICK: BoxPick = { item: null, level: null }

/**
 * 고른 것으로 기록할 수 있는지와 레벨이 필요한지. 연마석처럼 레벨이 없는 결과를 고르면 레벨을 못 고르고 레벨 없이 기록한다. 반지
 * 상자가 아니면(칠흑 장신구) 레벨이 없다.
 */
export function boxPickStatus(boxKey: string, pick: BoxPick): { canConfirm: boolean; needsLevel: boolean; levelDisabled: boolean } {
  const option = getRingBoxContents(boxKey)?.rings.find((entry) => entry.key === pick.item) ?? null
  const needsLevel = option?.hasLevel ?? false
  return {
    canConfirm: pick.item !== null && (!needsLevel || pick.level !== null),
    needsLevel,
    levelDisabled: option !== null && !option.hasLevel,
  }
}
