/**
 * 튜토리얼을 볼 사람인지의 판정. 그 기능을 쓴 적이 없거나, 쓰고도 잘못 안 흔적이 있으면 볼 사람이다.
 */
import { getKstDateKeyDaysAgo } from '../../lib/scheduler/reset-clock'
import { resetWeekStartOf } from '../../lib/calendar'
import { getBossProfitCalculatorRecords } from '../../storage/boss-profit-calculator-records'
import { readBossPartyEvidence, readHuntLootEvidence, type BossPartyEvidence, type HuntLootEvidence } from '../../storage/guide-signals'
import { getParties } from '../../storage/parties'
import type { TutorialPage, TutorialTopic } from './steps'

/** 잘못 안 흔적을 찾는 기간. 이번 주를 넣은 네 주다 */
const EVIDENCE_DAYS_BACK = 21
/** 같은 보스의 인원을 이만큼 여러 주 고쳤으면 매주 고쳐야 하는 줄 아는 것으로 본다 */
const REPEATED_WEEKS = 2

type Split = BossPartyEvidence['settings'][number]

function difficultyKeyOf(row: Split): string {
  return `${row.ocid}/${row.bossKey}/${row.difficulty}`
}

function hasPartySetting(evidence: BossPartyEvidence): boolean {
  return evidence.settings.some((row) => row.isParty)
}

/** 파티로 정한 보스가 없거나, 정하지 않은 같은 보스를 여러 주 파티로 고쳐 적었나. */
export function needsPartySizeGuide(evidence: BossPartyEvidence): boolean {
  if (!hasPartySetting(evidence)) return true
  const set = new Set(evidence.settings.map(difficultyKeyOf))
  const weeks = new Map<string, Set<string>>()
  for (const entry of evidence.entries) {
    const key = difficultyKeyOf(entry)
    if (!entry.isParty || set.has(key)) continue
    weeks.set(key, (weeks.get(key) ?? new Set()).add(entry.periodKey))
  }
  return [...weeks.values()].some((periods) => periods.size >= REPEATED_WEEKS)
}

/** 파티로 정한 보스가 없거나, 정하지 않은 난이도로 잡아 솔로로 적혔는데 다른 난이도는 파티로 정해 두었나. */
export function needsDifficultyGuide(evidence: BossPartyEvidence): boolean {
  if (!hasPartySetting(evidence)) return true
  const set = new Set(evidence.settings.map(difficultyKeyOf))
  return evidence.entries.some(
    (entry) =>
      entry.isCleared &&
      !entry.isParty &&
      !set.has(difficultyKeyOf(entry)) &&
      evidence.settings.some((row) => row.isParty && row.ocid === entry.ocid && row.bossKey === entry.bossKey),
  )
}

/** 사냥 기록이 없거나, 조각 · 코어를 보관하고 한 번도 팔지 않았나. */
export function needsLootGuide(evidence: HuntLootEvidence): boolean {
  return !evidence.hasHunt || (evidence.hasStored && !evidence.hasSold)
}

async function needsForecast(): Promise<boolean> {
  return (await getBossProfitCalculatorRecords()).length === 0
}

/** 이 사람이 볼 그 페이지의 주제. 저장소를 못 읽으면 던진다. */
export async function neededTutorialTopics(page: TutorialPage, now: Date = new Date()): Promise<TutorialTopic[]> {
  const needed: TutorialTopic[] = []
  if (page === 'boss-manage' || page === 'boss-profit') {
    const evidence = await readBossPartyEvidence(resetWeekStartOf(getKstDateKeyDaysAgo(now, EVIDENCE_DAYS_BACK)))
    if (needsPartySizeGuide(evidence)) {
      needed.push('party-setting')
      if (page === 'boss-profit') needed.push('party-size')
    }
    if (needsDifficultyGuide(evidence)) needed.push('difficulty')
  }
  if ((page === 'boss-profit' || page === 'calculator') && (await needsForecast())) needed.push('forecast')
  if (page === 'party-schedule' && (await getParties()).length === 0) needed.push('weekly-time')
  if (page === 'hunt-income' && needsLootGuide(await readHuntLootEvidence())) needed.push('loot')
  return needed
}
