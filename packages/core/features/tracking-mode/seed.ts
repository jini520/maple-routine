import { setManualTrackedContent, type ManualTrackedItem } from '../../storage/manual-tracked-content'
import type { SaveSession } from '../../storage/save-session'
import { templateKeysOf } from '../../lib/scheduler/scheduler-content-template'
import { getCurrentBossProfitPeriod } from '../../lib/boss/boss-profit-period'
import { isBossActiveIn, isSeasonBoss } from '../../lib/boss/bosses'
import { isChallengersWorld } from '../../lib/world/worlds'
import type { SchedulerCharacterState } from '../../types'
import { syncSchedules } from '../schedule-sync/schedule-sync'

// 컨텐츠는 일일·주간 소스 배열로 kind 를 확정해 컨텐츠 key 로 담고, 템플릿에 없는 컨텐츠(key 가 없거나 그
// 섹션 key 가 아니다)는 제외한다(멤버십 ⊆ 템플릿. 관리 페이지 체크리스트에서 편집 불가능한 고아 방지). 보스는
// `mergeManualBossList` 의 매칭 기준과 같게 보스 key 로 담고, 보스 표에 없는 보스(key 가 없다)는 뺀다. 저장소가 줄 id 로 적는다.
// 저장하는 것은 멤버십(+보스 난이도)뿐이다. nowCount·isComplete 같은 값은 표시 시점에
// 스케줄 쿼리 캐시에서 조회한다.
function toTrackedItems(state: SchedulerCharacterState, now: Date = new Date()): ManualTrackedItem[] {
  const { dailyContents, weeklyContents, bossContents } = state

  const contentItems: ManualTrackedItem[] = [
    ...dailyContents.flatMap((content) =>
      content.isRegistered && content.contentKey !== null && templateKeysOf('daily').has(content.contentKey)
        ? [{ contentKey: content.contentKey, kind: 'daily' as const }]
        : [],
    ),
    ...weeklyContents.flatMap((content) =>
      content.isRegistered && content.contentKey !== null && templateKeysOf('weekly').has(content.contentKey)
        ? [{ contentKey: content.contentKey, kind: 'weekly' as const }]
        : [],
    ),
  ]

  // 시즌 보스는 챌린저스 월드 캐릭터에만 담는다. 리프로 넘어온 등록을 일반 월드 캐릭터에 담으면 보스 관리
  // 화면이 시즌 보스 줄을 숨겨 사용자가 뺄 길이 없다.
  const bossItems: ManualTrackedItem[] = bossContents.flatMap((boss) =>
    boss.isRegistered &&
    boss.bossKey !== null &&
    (!isSeasonBoss(boss.bossKey) || isChallengersWorld(state.worldKey)) &&
    // 유효 기간이 끝난 보스는 안 담는다. 담으면 관리 화면이 숨겨 사용자가 뺄 길이 없다.
    isBossActiveIn(boss.bossKey, getCurrentBossProfitPeriod(boss.cycle, now).periodKey, now, boss.difficulty)
      ? [{ kind: 'boss' as const, bossKey: boss.bossKey, difficulty: boss.difficulty }]
      : [],
  )

  return [...contentItems, ...bossItems]
}

// 주어진 ocid 들에 대해 최신 동기화 결과를 기준으로 manualTrackedContent 를 1회 채운다. 기존
// 값이 있어도 덮어쓴다. syncSchedules 호출이 실패하거나 state 가 null 이면 에러를 던진다. 빈
// 배열로 조용히 시드하면 정말 아무것도 등록 안 한 사용자 와 구분이 안 된다.
//
// ocid 전원을 한 회차로 훑는다. 캐릭터마다 syncSchedules 를 동시에 내면 단일 비행에 서로
// 합류해 전원이 첫 캐릭터의 스케줄로 시드된다. 결과를 위치가 아니라 ocid 로 찾는 것도
// 그래서다. 못 찾으면 남의 것을 쓰지 않고 실패한다.
export async function seedManualTrackedContent(ocids: string[]): Promise<void> {
  if (ocids.length === 0) {
    return
  }

  const results = await syncSchedules(ocids)
  const stateByOcid = new Map(results.map((result) => [result.ocid, result.state]))

  await Promise.all(
    ocids.map(async (ocid) => {
      const state = stateByOcid.get(ocid)
      if (state == null) {
        throw new Error(
          `seedManualTrackedContent: ${ocid}의 최신 동기화 결과가 없어 시드할 수 없습니다`,
        )
      }
      await setManualTrackedContent(ocid, toTrackedItems(state))
    }),
  )
}

/** 캐릭터 하나에 채울 추적 목록 */
export interface ManualSeed {
  ocid: string
  items: ManualTrackedItem[]
}

/**
 * 자동 → 수동 전환에 채울 목록을 넥슨의 최신 스케줄에서 읽는 함수. 쓰지 않는다. 넥슨에서 읽는 일은 저장 앞이어야 해서 읽기와 쓰기를 나눴다.
 *
 * 결과가 없는 캐릭터는 넥슨 캐릭터 목록에서 빠진 것이라 결과의 `characterUnavailable` 과 같이 조회 불가다. 채울 게임 등록이 없으므로
 * 건너뛴다. 그 밖의 이유로 스케줄을 못 읽은 캐릭터는 `unseeded` 에 센다. 읽은 캐릭터는 수동으로 쓸 수 있어서 던지지 않는다.
 *
 * @returns 채울 목록과 못 읽은 캐릭터 수
 */
export async function readManualSeedsOnModeSwitch(ocids: string[]): Promise<{ seeds: ManualSeed[]; unseeded: number }> {
  if (ocids.length === 0) {
    return { seeds: [], unseeded: 0 }
  }

  const results = await syncSchedules(ocids).catch(() => null)
  if (results === null) return { seeds: [], unseeded: ocids.length }
  const resultByOcid = new Map(results.map((result) => [result.ocid, result]))

  const seeds: ManualSeed[] = []
  let unseeded = 0
  for (const ocid of ocids) {
    const result = resultByOcid.get(ocid)
    if (result === undefined || result.error?.kind === 'characterUnavailable') continue
    if (result.state === null) unseeded += 1
    else seeds.push({ ocid, items: toTrackedItems(result.state) })
  }
  return { seeds, unseeded }
}

/**
 * 읽어 둔 목록을 캐릭터마다 덮어쓰는 함수.
 *
 * @param session 손으로 적는 저장이 주는 쓰는 곳. 주면 서버가 받은 뒤에 남음
 */
export async function writeManualSeeds(seeds: readonly ManualSeed[], session?: SaveSession): Promise<void> {
  for (const { ocid, items } of seeds) await setManualTrackedContent(ocid, items, session)
}
