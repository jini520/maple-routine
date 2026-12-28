/// <reference types="node" />
/**
 * 자동 · 수동 바꾸기의 저장이 서버가 받은 뒤에 기기에 남는지 진짜 SQLite 로 본다. 넥슨에서 읽는 자리만 목이다.
 */
import { installSaveHarness, REFUSED } from '../../manual-save/__tests__/save-harness'
import { syncSchedules, type CharacterScheduleSync } from '../../schedule-sync/schedule-sync'
import { getManualTrackedContent } from '../../../storage/manual-tracked-content'
import { getTrackingMode } from '../../../storage/tracking-mode'
import type { SchedulerCharacterState } from '../../../types'
import { useTrackingModeStore } from '../store'

jest.mock('../../schedule-sync/schedule-sync', () => ({ syncSchedules: jest.fn() }))
jest.mock('../../maple-id/owners', () => ({ loadMapleIdOwners: jest.fn(async () => ({ ofOcid: { o: 'maple-a', p: 'maple-a' }, order: ['maple-a'] })) }))
jest.mock('../../../storage/character-selection', () => ({
  ...jest.requireActual('../../../storage/character-selection'),
  getTrackedCharacterOcids: jest.fn(async () => ['o', 'p']),
}))

const save = installSaveHarness()

const MONSTER_PARK = [{ contentKey: 'monster_park', kind: 'daily' }]

/** 몬스터파크 하나를 등록한 캐릭터의 스케줄 결과. `readable` 이 거짓이면 넥슨에서 못 읽은 결과 */
function result(ocid: string, readable = true): CharacterScheduleSync {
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

const store = () => useTrackingModeStore.getState()

beforeEach(() => {
  jest.mocked(syncSchedules).mockReset().mockResolvedValue([result('o'), result('p')])
  useTrackingModeStore.setState({ mode: 'auto' })
})

it('수동으로 바꾸면 모드와 추적 캐릭터 모두의 목록을 한 요청으로 보낸다', async () => {
  await expect(store().setMode('manual')).resolves.toEqual({ unseeded: 0 })

  expect(save.sent.map((one) => one.path)).toEqual(['/settings/tracking-mode'])
  expect(new Set(save.sentTables()[0])).toEqual(new Set(['accountSettings', 'manualTrackedItems']))
  expect(await getTrackingMode()).toBe('manual')
  expect(await getManualTrackedContent('o')).toEqual(MONSTER_PARK)
  expect(await getManualTrackedContent('p')).toEqual(MONSTER_PARK)
  expect(store().mode).toBe('manual')
})

// 모드만 남으면 수동인데 목록이 빈 캐릭터가 생긴다.
it('서버가 받지 않으면 모드도 목록도 남지 않는다', async () => {
  save.answer(() => REFUSED)

  await expect(store().setMode('manual')).rejects.toMatchObject({ kind: 'failed' })

  expect(await getTrackingMode()).toBeNull()
  expect(await getManualTrackedContent('o')).toEqual([])
  expect(store().mode).toBe('auto')
})

// 채운 캐릭터는 수동으로 쓸 수 있어서 모드는 저장한다.
it('스케줄을 못 읽은 캐릭터가 있으면 읽은 캐릭터만 채워 저장하고 못 채운 수를 돌려준다', async () => {
  jest.mocked(syncSchedules).mockResolvedValue([result('o'), result('p', false)])

  await expect(store().setMode('manual')).resolves.toEqual({ unseeded: 1 })

  expect(save.sent).toHaveLength(1)
  expect(await getTrackingMode()).toBe('manual')
  expect(await getManualTrackedContent('o')).toEqual(MONSTER_PARK)
  expect(await getManualTrackedContent('p')).toEqual([])
})

it('자동으로 바꾸면 넥슨에서 읽지 않고 모드만 보낸다', async () => {
  useTrackingModeStore.setState({ mode: 'manual' })

  await expect(store().setMode('auto')).resolves.toEqual({ unseeded: 0 })

  expect(syncSchedules).not.toHaveBeenCalled()
  expect(save.sentTables()).toEqual([['accountSettings']])
  expect(await getTrackingMode()).toBe('auto')
})
