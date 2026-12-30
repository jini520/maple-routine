/**
 * 수동 추적 목록을 채우는 저장의 테스트가 쓰는 넥슨 스케줄 결과.
 */
import type { CharacterScheduleSync } from '../../schedule-sync/schedule-sync'
import type { SchedulerCharacterState } from '../../../types'

/** `monsterParkResult` 로 채운 캐릭터의 수동 추적 목록 */
export const MONSTER_PARK = [{ contentKey: 'monster_park', kind: 'daily' }]

/**
 * 몬스터파크 하나를 등록한 캐릭터의 스케줄 결과.
 *
 * @param readable 거짓이면 넥슨에서 못 읽은 결과
 */
export function monsterParkResult(ocid: string, readable = true): CharacterScheduleSync {
  const state: SchedulerCharacterState = {
    asOf: '2026-07-23T00:00+09:00',
    characterName: ocid,
    world: '엘리시움',
    worldKey: 'elysium',
    level: 293,
    jobClass: '렌',
    dailyContents: [{ contentKey: 'monster_park', apiName: '몬스터파크', kind: 'contents', isRegistered: true, nowCount: 0, maxCount: 7, questState: null }],
    weeklyContents: [],
    bossContents: [],
    isDailyStale: false,
    isWeeklyStale: false,
    isWeeklyBossStale: false,
    isMonthlyBossStale: false,
  }
  return {
    ocid,
    characterName: ocid,
    state: readable ? state : null,
    syncedAt: readable ? '2026-07-23T12:00:00.000Z' : null,
    isStale: !readable,
    error: readable ? null : { kind: 'network' },
  }
}
