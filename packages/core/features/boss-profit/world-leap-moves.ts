/**
 * 월드 리프로 이어진 옛 ocid 의 기록을 새 ocid 로 옮기는 회차. 리프 중복 정리(`cleanUpWorldLeapDuplicates`) 바로 뒤에 부른다.
 *
 * 리프한 기간의 같은 처치를 먼저 짝지어야 옮긴 옛 기록이 새 기록과 부딪치지 않는다. 연결마다 매 회차 돌아, 이 기능 전에 이어 둔
 * 연결의 기록도 옮기고 중간에 실패한 옮기기를 다음 회차가 마저 한다. 다 옮긴 연결은 옮길 것이 없어 바로 끝난다.
 *
 * 새 ocid 에 같은 자리의 값이 있으면 새 것을 두는 규칙은 저장소마다의 옮기기 함수가 갖는다.
 */
import { isSeasonBoss } from '../../lib/boss/bosses'
import { isChallengersWorld } from '../../lib/world/worlds'
import { moveBossProfitCalculatorRecordsToOcid } from '../../storage/boss-profit-calculator-records'
import { moveBossRecordsToOcid } from '../../storage/boss-profit'
import { getCharacterProfiles } from '../../storage/character-profiles'
import { getCharacterWorldLeaps, moveWorldLeapsToOcid } from '../../storage/character-world-leaps'
import { moveEnhancementTotalsToOcid } from '../../storage/enhancement-totals'
import { moveIncomeRecordsToOcid } from '../../storage/income'
import { moveLastBossIncomeTransfersToOcid } from '../../storage/last-boss-income-transfers'
import { moveLastEpicDungeonRewardsToOcid } from '../../storage/last-epic-dungeon-rewards'
import { moveLastHuntToOcid } from '../../storage/last-hunts'
import { moveTypedMesoRateToOcid } from '../../storage/typed-meso-rates'
import { moveFigureMotionToOcid } from '../../storage/figure-motions'
import { moveManualTrackedContentToOcid } from '../../storage/manual-tracked-content'
import { movePartiesToOcid } from '../../storage/parties'
import { movePartyAppointmentsToOcid } from '../../storage/party-appointments'
import { moveRememberedLevelsToOcid } from '../../storage/remembered-levels'
import { writePreferenceRecords } from '../../storage/save-session'
import { moveSpendRecordsToOcid } from '../../storage/spend'
import { queryClient } from '../query/client'
import { queryKeys } from '../query/keys'

const ignore = (): undefined => undefined

/**
 * 계산기 기록을 옮기는 함수. 시즌 보스는 챌린저스 월드 캐릭터만 잡으므로, 새 캐릭터가 챌린저스 월드가 아니면 시즌 보스 줄을 빼고
 * 옮긴다. 월드를 모르면 보스 선택(`calculatorPickerSections`)처럼 못 잡는 캐릭터로 본다. 프로필을 못 읽으면 던져 그 회차에는
 * 옮기지 않는다. 못 읽은 것을 일반 월드로 읽으면 챌린저스 캐릭터의 시즌 보스를 지운다.
 */
async function moveCalculatorRecords(fromOcid: string, toOcid: string): Promise<void> {
  const profiles = await getCharacterProfiles([toOcid])
  const canFightSeason = isChallengersWorld(profiles.get(toOcid)?.worldKey)
  await moveBossProfitCalculatorRecordsToOcid(fromOcid, toOcid, (boss) => canFightSeason || !isSeasonBoss(boss.bossKey))
}

/** 한 연결의 기록을 옮기고 옮긴 보스 기간 수를 돌려준다. 쓰기는 차례로 한다. 단일 공유 커넥션이라 겹치면 트랜잭션이 던진다. */
async function moveLink(fromOcid: string, toOcid: string): Promise<number> {
  // 한 기록의 실패가 다른 기록을 막으면 안 된다. 다음 회차가 마저 옮긴다.
  const bossPeriods = await moveBossRecordsToOcid(fromOcid, toOcid).catch(() => 0)
  await moveIncomeRecordsToOcid(fromOcid, toOcid).catch(ignore)
  await moveSpendRecordsToOcid(fromOcid, toOcid).catch(ignore)
  await moveEnhancementTotalsToOcid(fromOcid, toOcid).catch(ignore)
  await moveRememberedLevelsToOcid(fromOcid, toOcid).catch(ignore)
  await moveManualTrackedContentToOcid(fromOcid, toOcid).catch(ignore)
  await moveLastHuntToOcid(fromOcid, toOcid).catch(ignore)
  await moveTypedMesoRateToOcid(fromOcid, toOcid).catch(ignore)
  await moveLastBossIncomeTransfersToOcid(fromOcid, toOcid).catch(ignore)
  await moveLastEpicDungeonRewardsToOcid(fromOcid, toOcid).catch(ignore)
  await moveFigureMotionToOcid(fromOcid, toOcid).catch(ignore)
  await moveCalculatorRecords(fromOcid, toOcid).catch(ignore)
  if (await movePartiesToOcid(fromOcid, toOcid).catch(() => false)) {
    void queryClient.invalidateQueries({ queryKey: queryKeys.parties() })
  }
  if (await movePartyAppointmentsToOcid(fromOcid, toOcid).catch(() => false)) {
    // 약속 화면은 캐시만 그린다. 낡은 캐시를 다시 저장하면 옮긴 ocid 가 옛 ocid 로 돌아간다.
    void queryClient.invalidateQueries({ queryKey: queryKeys.partyAppointments() })
  }
  // 다시 리프한 캐릭터는 앞 연결도 지금 ocid 를 가리키게 옮긴다. 서버 표처럼 한 캐릭터의 연결이 모두 그 캐릭터를 가리켜야 한다.
  await moveWorldLeapsToOcid(fromOcid, toOcid).catch(ignore)
  return bossPeriods
}

/**
 * 이어진 연결마다 옛 ocid 의 기록을 새 ocid 로 옮기는 회차.
 *
 * 연결 하나는 Preferences 기록 쓰기의 줄에서 옮긴다. 손으로 적는 저장이 답을 기다리는 사이에 옮기면, 그 저장이 기다리기 전에 읽은
 * 목록으로 덮어 옮긴 ocid 가 옛 ocid 로 돌아간다.
 *
 * @returns 옮긴 보스 기간 수. 회차가 기록을 다시 읽을지 이것으로 가른다
 */
export async function moveWorldLeapRecords(): Promise<number> {
  const links = await getCharacterWorldLeaps().catch(() => [])
  let moved = 0
  for (const link of links) {
    moved += await writePreferenceRecords(() => moveLink(link.fromOcid, link.toOcid))
  }
  return moved
}
