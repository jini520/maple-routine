/// <reference types="node" />
/**
 * 처음 캐릭터 설정의 저장이 서버가 받은 뒤에 기기에 남는지 진짜 SQLite 로 본다. 넥슨에서 읽는 자리만 목이다.
 */
import { installSaveHarness, REFUSED } from '../../manual-save/__tests__/save-harness'
import { MONSTER_PARK, monsterParkResult as result } from '../../manual-save/__tests__/schedule-result'
import { getRepresentativeCharacter, getTrackedCharacterOcids } from '../../../storage/character-selection'
import { getManualTrackedContent } from '../../../storage/manual-tracked-content'
import { useCharacterSelectionStore } from '../../character-selection/store'
import { queryClient } from '../../query/client'
import { queryKeys } from '../../query/keys'
import { syncSchedules } from '../../schedule-sync/schedule-sync'
import { useToastStore } from '../../toast/store'
import { useTrackingModeStore } from '../../tracking-mode/store'
import { useAppEntryStore } from '../store'

jest.mock('../../schedule-sync/schedule-sync', () => ({ syncSchedules: jest.fn() }))
jest.mock('../../cashbook/remembered-levels', () => ({ seedRememberedLevels: jest.fn(async () => undefined) }))
jest.mock('../../notice/permission-gate', () => ({ askNotificationPermissionOnce: jest.fn(async () => undefined) }))
jest.mock('../../mvp-grade/onboarding', () => ({ needsMvpOnboarding: jest.fn(async () => false) }))
jest.mock('../../maple-id/owners', () => ({ loadMapleIdOwners: jest.fn(async () => ({ ofOcid: { o: 'maple-a', p: 'maple-a' }, order: ['maple-a'] })) }))

const save = installSaveHarness()

const toasts = (): string[] => useToastStore.getState().toasts.map((toast) => toast.message)
const complete = useAppEntryStore.getState().completeCharacterSetup

beforeEach(() => {
  queryClient.clear()
  useToastStore.setState({ toasts: [], queue: [] })
  useTrackingModeStore.setState({ mode: 'auto' })
  useCharacterSelectionStore.setState({ representativeOcid: null, isRepresentativeHydrated: false })
  useAppEntryStore.setState({ stage: 'characterSetup' })
  jest.mocked(syncSchedules).mockReset().mockResolvedValue([result('o'), result('p')])
})

it('추적 목록과 대표를 한 요청으로 보내고, 서버가 받은 뒤에 기기에 남기고 다음 단계로 간다', async () => {
  await expect(complete(['o', 'p'], 'p')).resolves.toBe('dataStartDate')

  expect(save.sent.map((one) => one.path)).toEqual(['/character/setup'])
  expect(save.sent[0]!.records.map((record) => [record.table, record.row.sortOrder, record.row.isRepresentative])).toEqual([
    ['trackedCharacters', 0, false],
    ['trackedCharacters', 1, true],
  ])
  expect(await getTrackedCharacterOcids()).toEqual(['o', 'p'])
  expect(await getRepresentativeCharacter()).toBe('p')
  expect(useCharacterSelectionStore.getState().representativeOcid).toBe('p')
  expect(queryClient.getQueryData(queryKeys.trackedOcids())).toEqual(['o', 'p'])
  expect(useAppEntryStore.getState().stage).toBe('dataStartDate')
})

// 수동인데 목록이 빈 캐릭터로 앱이 열리지 않게 목록과 함께 남긴다.
it('수동 모드면 고른 캐릭터 모두의 목록을 넥슨에서 먼저 읽어 같은 요청에 싣는다', async () => {
  useTrackingModeStore.setState({ mode: 'manual' })
  const order: string[] = []
  jest.mocked(syncSchedules).mockImplementation(async () => {
    order.push('넥슨')
    return [result('o'), result('p')]
  })

  await complete(['o', 'p'], null, () => order.push('대기 표시'))

  expect(order).toEqual(['대기 표시', '넥슨'])
  expect(save.sent).toHaveLength(1)
  expect(new Set(save.sentTables()[0])).toEqual(new Set(['trackedCharacters', 'manualTrackedItems']))
  expect(await getManualTrackedContent('o')).toEqual(MONSTER_PARK)
  expect(await getManualTrackedContent('p')).toEqual(MONSTER_PARK)
})

// 목록이 기기에만 남으면 앱은 열리는데 다른 기기와 웹에는 캐릭터가 없다.
it('서버가 받지 않으면 아무것도 남기지 않고 알린 뒤 던진다. 단계도 그대로다', async () => {
  save.answer(() => REFUSED)

  await expect(complete(['o', 'p'], 'p')).rejects.toMatchObject({ kind: 'failed' })

  expect(await getTrackedCharacterOcids()).toBeNull()
  expect(await getRepresentativeCharacter()).toBeNull()
  expect(useAppEntryStore.getState().stage).toBe('characterSetup')
  expect(toasts()).toEqual(['저장하지 못했습니다'])
})
