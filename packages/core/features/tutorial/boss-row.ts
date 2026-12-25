import type { CharacterGroup } from '../boss-profit/character-groups'
import type { BossPartyPlan } from '../boss-profit/party-plans'
import { bossRowParty } from '../boss-profit/profit-view'
import type { BossProfitRow } from '../boss-profit/rows'

/**
 * 보스 수입의 튜토리얼이 가리킬 보스 줄. 파티 인원을 고칠 수 있는 첫 주간 줄이고, 없으면 `null` 이다.
 *
 * 월간 줄은 이번 달에 적용되어 `이번 주만` 이라는 설명이 맞지 않는다.
 *
 * @param isHidden 화면에 `변경` 이 없는 줄. 직접 완료 버튼이 서거나 카드를 펼칠 수 없는 줄이 그렇다
 */
export function tutorialBossRow(
  groups: readonly CharacterGroup[],
  partyPlans: Readonly<Record<string, BossPartyPlan>>,
  isHidden: (row: BossProfitRow) => boolean = () => false,
): BossProfitRow | null {
  return (
    groups
      .flatMap((group) => group.bossRows)
      .find((row) => row.cycle !== 'monthly' && bossRowParty(row, partyPlans).editable && !isHidden(row)) ?? null
  )
}
