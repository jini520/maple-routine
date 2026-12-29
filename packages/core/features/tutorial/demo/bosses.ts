/**
 * 데모 화면의 보스. 이름 · 난이도 · 최대 인원 · 가격은 앱이 받은 표에서 읽고, 여기에는 누가 무엇을 몇 명이서 잡았는지만 둔다.
 */
import { findPriceEntry } from '../../../lib/boss/boss-crystal-prices'
import { countClearedWeeklyBosses, matchBossContent, WEEKLY_BOSS_CLEAR_LIMIT, type MatchedBoss } from '../../../lib/boss/boss-matching'
import { totalPayoutMeso, type CalculatorBoss } from '../../../lib/boss/boss-profit-calculator'
import { getCurrentBossProfitPeriod } from '../../../lib/boss/boss-profit-period'
import { activeDifficultiesNow, bossCycleOf, getMaxPartySize } from '../../../lib/boss/bosses'
import { crystalPayoutMeso } from '../../../lib/boss/party-shares'
import type { FeePercent } from '../../../lib/cashbook/item-split'
import { auctionFeePercentOf } from '../../../lib/mvp/grades'
import { worldNameOf } from '../../../lib/world/worlds'
import type { ManualTrackedItem } from '../../../types/scheduler'
import type { BossDifficulty } from '../../../types'
import type { RecordedDrop } from '../../../types/drops'
import { buildCharacterGroups, type CharacterGroup } from '../../boss-profit/character-groups'
import { dropTilesOf, toggleNormalDrop } from '../../boss-profit/drop-picks'
import { partyPlanKey, SOLO_PARTY_PLAN, type BossPartyPlan } from '../../boss-profit/party-plans'
import { buildBossProfitRow, dropRowKey, type BossProfitRow } from '../../boss-profit/rows'
import { recordRowOf, type CalculatorRecordRow } from '../../boss-profit-calculator/records-view'
import { CALCULATOR_SAVED_MESSAGE } from '../../boss-profit-calculator/save'
import type { CalculatorBoard } from '../../boss-profit-calculator/use-calculator-board'
import { partySizeKey } from '../../boss-scheduler/store'
import type { BossCharacterView } from '../../boss-scheduler/views'
import type { LoadedFeeContext } from '../../mvp-grade/fee-context'
import type { AutoFee } from '../../mvp-grade/store'
import type { ToastItem } from '../../toast/store'
import { ADELE, CHEONGMYO, DEMO_CHARACTERS, KANG_EUNHO, type DemoCharacter } from './characters'
import { calculator, type BossManageScene, type BossProfitScene, type CalculatorScene } from './scenes'

/** 인원을 고쳐 보는 보스 */
export const DEMO_BOSS_KEY = 'lotus'
/** 등록한 난이도와 다르게 클리어해 보는 보스와 그 난이도 · 인원 */
export const DEMO_UNCLEARED_KEY = 'kaling'
const DEMO_CLEARED_DIFFICULTY: BossDifficulty = 'hard'
const DEMO_CLEARED_PARTY_SIZE = 3
/** 드롭을 더해 보는 보스와 그 아이템. 고가 드롭은 고르는 순간 전체 화면 연출이 떠서 쓰지 않는다 */
export const DEMO_DROP_BOSS_KEY = 'chosen_seren'
export const DEMO_DROP_ITEM_KEY = 'daybreak_pendant'

/** 게임 스케줄러에 등록한 보스와 정해 둔 인원 */
const REGISTERED: readonly (readonly [bossKey: string, difficulty: BossDifficulty, partySize: number])[] = [
  [DEMO_BOSS_KEY, 'extreme', 1],
  ['verus_hilla', 'hard', 1],
  ['darknell', 'hard', 1],
  ['chosen_seren', 'extreme', 2],
  ['guardian_kalos', 'extreme', 3],
  ['first_adversary', 'extreme', 2],
  [DEMO_UNCLEARED_KEY, 'easy', 1],
  ['radiant_malefic_star', 'hard', 2],
  ['bellona', 'hard', 1],
  ['limbo', 'extreme', 2],
  ['bardrix', 'extreme', 2],
  ['jupiter', 'hard', 1],
]

const CLEARED: Readonly<Record<string, readonly string[]>> = {
  [KANG_EUNHO.ocid]: [DEMO_BOSS_KEY, 'darknell', 'chosen_seren', 'guardian_kalos', 'radiant_malefic_star', 'limbo', 'bardrix'],
  [ADELE.ocid]: [DEMO_BOSS_KEY, 'verus_hilla', 'darknell', 'limbo'],
  [CHEONGMYO.ocid]: ['guardian_kalos', 'bellona'],
}

const EVEN_SHARES = { myShare: null, sharesTotal: null, splitFeePercent: null } as const

interface DemoBoss {
  bossKey: string
  difficulty: BossDifficulty
  partySize: number
}

/** 지금 열려 있는 등록 보스. 인원은 그 난이도의 최대 인원까지다 */
function registeredBosses(now: Date): DemoBoss[] {
  return REGISTERED.filter(([bossKey, difficulty]) => activeDifficultiesNow(bossKey, now).includes(difficulty)).map(
    ([bossKey, difficulty, partySize]) => ({ bossKey, difficulty, partySize: Math.min(partySize, getMaxPartySize(bossKey, difficulty)) }),
  )
}

/** 등록한 난이도 다음으로 높은 난이도 */
function otherDifficultyOf(bossKey: string, now: Date): BossDifficulty | null {
  const own = registeredBosses(now).find((boss) => boss.bossKey === bossKey)?.difficulty
  return activeDifficultiesNow(bossKey, now).filter((difficulty) => difficulty !== own).at(-1) ?? null
}

/** 인원을 고쳐 보고 난이도를 바꿔 보고 드롭을 추가할 수 있는 표를 받았나 */
export function hasDemoBosses(now: Date): boolean {
  const bosses = registeredBosses(now)
  const own = bosses.find((boss) => boss.bossKey === DEMO_BOSS_KEY)
  const uncleared = bosses.find((boss) => boss.bossKey === DEMO_UNCLEARED_KEY)
  return (
    own !== undefined &&
    uncleared !== undefined &&
    bosses.some((boss) => boss.bossKey === DEMO_DROP_BOSS_KEY) &&
    getMaxPartySize(own.bossKey, own.difficulty) > 1 &&
    otherDifficultyOf(own.bossKey, now) !== null &&
    activeDifficultiesNow(uncleared.bossKey, now).includes(DEMO_CLEARED_DIFFICULTY) &&
    priceOf(own, now) !== null
  )
}

function priceOf(boss: Pick<DemoBoss, 'bossKey' | 'difficulty'>, now: Date): number | null {
  const { periodKey } = getCurrentBossProfitPeriod('weekly', now)
  return findPriceEntry(boss.bossKey, boss.difficulty, periodKey, now)?.priceMeso ?? null
}

function matchedOf(boss: Pick<DemoBoss, 'bossKey' | 'difficulty'>, isRegistered: boolean, isComplete: boolean): MatchedBoss {
  return matchBossContent({
    bossKey: boss.bossKey,
    apiName: boss.bossKey,
    difficulty: boss.difficulty,
    cycle: bossCycleOf(boss.bossKey) ?? 'weekly',
    isRegistered,
    isComplete,
    ownComplete: isComplete,
  })
}

function rowOf(character: DemoCharacter, boss: DemoBoss, isComplete: boolean, now: Date): BossProfitRow {
  const profile = { characterName: character.name, imageUrl: character.imageUrl, world: worldNameOf(character.worldKey, ''), worldKey: character.worldKey }
  const row = buildBossProfitRow(character.ocid, profile, { ...matchedOf(boss, true, isComplete), bossKey: boss.bossKey }, now)
  if (!isComplete) return row
  return { ...row, partySize: boss.partySize, payoutMeso: row.priceMeso === null ? null : crystalPayoutMeso(row.priceMeso, boss.partySize, EVEN_SHARES) }
}

/** 캐릭터가 보스 관리에서 정해 둔 인원 */
export function demoPartySizesOf(ocid: string, now: Date): Record<string, number> {
  return Object.fromEntries(registeredBosses(now).map((boss) => [partySizeKey(ocid, boss.bossKey, boss.difficulty), boss.partySize]))
}

export interface DemoBossProfit {
  readonly periodKey: string
  readonly groups: CharacterGroup[]
  readonly partyPlans: Readonly<Record<string, BossPartyPlan>>
  /** 인원을 고치는 줄 */
  readonly row: BossProfitRow
  /** 드롭을 더하는 줄 */
  readonly dropRow: BossProfitRow
  readonly dropsByRowKey: Record<string, RecordedDrop[]>
}

/** 드롭을 더해 보는 아이템의 기록. 표에 없으면 비어 있다 */
export function demoDropsOf({ bossKey, difficulty, periodKey }: BossProfitRow, now: Date): RecordedDrop[] {
  const candidate = dropTilesOf(bossKey, difficulty, periodKey, now)
    .categories.flatMap(({ candidates }) => candidates)
    .find(({ key }) => key === DEMO_DROP_ITEM_KEY)
  return candidate === undefined ? [] : toggleNormalDrop([], candidate)
}

export function demoBossProfit(scene: BossProfitScene, now: Date): DemoBossProfit {
  const bosses = registeredBosses(now)
  const { periodKey } = getCurrentBossProfitPeriod('weekly', now)
  const rows = DEMO_CHARACTERS.flatMap((character) =>
    bosses.map((boss) => {
      const isMain = character === KANG_EUNHO
      if (isMain && boss.bossKey === DEMO_BOSS_KEY) return rowOf(character, { ...boss, partySize: scene.partySize }, true, now)
      if (isMain && boss.bossKey === DEMO_UNCLEARED_KEY && scene.otherCleared) {
        return rowOf(character, { bossKey: boss.bossKey, difficulty: DEMO_CLEARED_DIFFICULTY, partySize: DEMO_CLEARED_PARTY_SIZE }, true, now)
      }
      return rowOf(character, boss, CLEARED[character.ocid]!.includes(boss.bossKey), now)
    }),
  )
  const dropRow = rows.find((row) => row.ocid === KANG_EUNHO.ocid && row.bossKey === DEMO_DROP_BOSS_KEY)!
  return {
    periodKey,
    dropRow,
    dropsByRowKey: scene.dropped ? { [dropRowKey(dropRow.ocid, dropRow.bossKey, dropRow.difficulty, dropRow.periodKey)]: demoDropsOf(dropRow, now) } : {},
    groups: buildCharacterGroups(rows, [], []),
    partyPlans: Object.fromEntries(
      DEMO_CHARACTERS.flatMap(({ ocid }) =>
        bosses.map((boss) => [partyPlanKey(ocid, boss.bossKey, boss.difficulty, periodKey), { ...SOLO_PARTY_PLAN, partySize: boss.partySize }]),
      ),
    ),
    row: rows.find((row) => row.ocid === KANG_EUNHO.ocid && row.bossKey === DEMO_BOSS_KEY)!,
  }
}

/** 데모 캐릭터의 스케줄러. 보스 관리와 계산기가 같은 것을 쓴다 */
export function demoBossCharacters(now: Date): BossCharacterView[] {
  return DEMO_CHARACTERS.map(({ ocid, name, worldKey, level, imageUrl }) => {
    const weeklyBosses = registeredBosses(now).map((boss) => matchedOf(boss, true, CLEARED[ocid]!.includes(boss.bossKey)))
    return {
      ocid,
      characterName: name,
      worldKey,
      level,
      imageUrl,
      weeklyBosses,
      monthlyBosses: [],
      weeklyBossClearCount: countClearedWeeklyBosses(weeklyBosses),
      weeklyBossClearLimitCount: WEEKLY_BOSS_CLEAR_LIMIT,
      isStale: false,
      syncedAt: now.toISOString(),
      error: null,
    }
  })
}

export interface DemoBossManage {
  readonly characters: readonly BossCharacterView[]
  readonly items: readonly ManualTrackedItem[]
  readonly partySizes: Readonly<Record<string, number>>
  /** 인원을 고치는 보스의 지금 난이도 */
  readonly difficulty: BossDifficulty
  /** 난이도 고르개에서 누를 난이도 */
  readonly otherDifficulty: BossDifficulty
}

export function demoBossManage(scene: BossManageScene, now: Date): DemoBossManage {
  const bosses = registeredBosses(now)
  const own = bosses.find((boss) => boss.bossKey === DEMO_BOSS_KEY)!
  const otherDifficulty = otherDifficultyOf(DEMO_BOSS_KEY, now)!
  const difficulty = scene.difficulty === 'own' ? own.difficulty : otherDifficulty
  return {
    characters: demoBossCharacters(now),
    items: bosses.map((boss) => ({ kind: 'boss', bossKey: boss.bossKey, difficulty: boss === own ? difficulty : boss.difficulty })),
    partySizes: { ...demoPartySizesOf(KANG_EUNHO.ocid, now), [partySizeKey(KANG_EUNHO.ocid, own.bossKey, own.difficulty)]: scene.partySize },
    difficulty,
    otherDifficulty,
  }
}

/** 등급을 고르지 않은 메이플 ID 의 등급 기록 */
export const DEMO_MVP_GRADES: LoadedFeeContext = { histories: new Map(), sightings: [], fallbackOcid: null }

/** 등급을 고르지 않은 메이플 ID 의 수수료 */
export function demoAutoFee(): AutoFee {
  return { grade: 'normal', percent: auctionFeePercentOf(null) as FeePercent }
}

/** 계산기의 값. 가져온 캐릭터만 보스가 있다 */
export function demoCalculatorBoard(scene: CalculatorScene, now: Date): CalculatorBoard {
  const characters = demoBossCharacters(now)
  const selected = characters[scene.second ? 1 : 0]!
  const bosses: CalculatorBoss[] = registeredBosses(now).map((boss) => ({ ...boss, shares: EVEN_SHARES }))
  const bossesOf = (ocid: string): CalculatorBoss[] => (characters.slice(0, scene.filled).some((each) => each.ocid === ocid) ? bosses : [])
  const autoFee = demoAutoFee()
  const totalOf = (ocid: string): number => totalPayoutMeso(bossesOf(ocid), now, autoFee.percent)
  return {
    loaded: true,
    now,
    characters,
    selected,
    select: () => undefined,
    bossesOf,
    autoFeeOf: () => autoFee,
    autoFeePercentOf: () => autoFee.percent,
    registered: bosses.map(({ bossKey, difficulty }) => ({ bossKey, difficulty })),
    characterTotals: characters.map(({ ocid, characterName }) => ({ ocid, name: characterName, meso: totalOf(ocid) })),
    bossCount: characters.reduce((sum, { ocid }) => sum + bossesOf(ocid).length, 0),
    selectedBosses: bossesOf(selected.ocid),
    selectedTotal: totalOf(selected.ocid),
    countedBosses: bossesOf(selected.ocid).length,
    countedBossesOf: (ocid) => bossesOf(ocid).length,
  }
}

/** 결과를 저장하면 뜨는 알림. 다음 곳을 누를 때까지 떠 있어 남은 시간이 없다 */
export const DEMO_SAVED_TOAST: ToastItem = { id: 'demo-saved', variant: 'success', message: CALCULATOR_SAVED_MESSAGE, duration: null }

/** 두 캐릭터의 보스를 가져와 방금 저장한 계산 기록 */
export function demoCalculatorRecord(now: Date): CalculatorRecordRow {
  const { characters, bossesOf, autoFeePercentOf } = demoCalculatorBoard(calculator({ filled: 2 }), now)
  const saved = characters.map(({ ocid }) => ({ ocid, bosses: [...bossesOf(ocid)] })).filter(({ bosses }) => bosses.length > 0)
  return recordRowOf({ id: 'demo-calculator-record', savedAt: now.toISOString(), characters: saved }, characters, now, autoFeePercentOf)
}
