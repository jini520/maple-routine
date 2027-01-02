/// <reference types="node" />
/**
 * 추적 캐릭터를 바꾸는 저장(캐릭터 관리 · 키를 바꿀 때의 되살리기 · 월드 리프 확인)이 서버가 받은 뒤에 기기에 남는지 진짜 SQLite 로 본다.
 * 넥슨에서 읽는 자리와 새 캐릭터를 받는 회차만 목이다.
 */
import { installSaveHarness, REFUSED, type SentSave } from '../../manual-save/__tests__/save-harness'
import { MONSTER_PARK, monsterParkResult as result } from '../../manual-save/__tests__/schedule-result'
import { isSaveRejected } from '../../manual-save/run'
import type { ManualSaveOutcome } from '../../../server/manual-save'
import { getBossPartySettings, setBossPartySetting } from '../../../storage/boss-party-settings'
import { getRepresentativeCharacter, getTrackedCharacterOcids, setCharacterSelection } from '../../../storage/character-selection'
import { getCharacterWorldLeaps } from '../../../storage/character-world-leaps'
import { getManualTrackedContent } from '../../../storage/manual-tracked-content'
import { useCharacterSelectionStore } from '../../character-selection/store'
import type { WorldLeapNotice } from '../../character-manage/world-leap'
import { useWorldLeapStore } from '../../character-manage/world-leap-store'
import { queryClient } from '../../query/client'
import { queryKeys } from '../../query/keys'
import { useToastStore } from '../../toast/store'
import { useTrackingModeStore } from '../../tracking-mode/store'
import { confirmWorldLeap, restoreTrackedCharacters, saveTrackedCharacters } from '../save-tracked'
import { syncAddedCharacters } from '../schedule-query'
import { syncSchedules } from '../schedule-sync'

jest.mock('../schedule-sync', () => ({ syncSchedules: jest.fn() }))
jest.mock('../schedule-query', () => ({
  ...jest.requireActual('../schedule-query'),
  syncAddedCharacters: jest.fn(async () => undefined),
}))
jest.mock('../../cashbook/remembered-levels', () => ({ seedRememberedLevels: jest.fn(async () => undefined) }))
jest.mock('../../notice/permission-gate', () => ({ askNotificationPermissionOnce: jest.fn(async () => undefined) }))
jest.mock('../../maple-id/owners', () => ({
  loadMapleIdOwners: jest.fn(async () => ({
    ofOcid: Object.fromEntries(['o', 'p', 'old', 'new', 'old-2', 'new-2', 'old-3', 'new-3'].map((ocid) => [ocid, 'maple-a'])),
    order: ['maple-a'],
  })),
}))

const save = installSaveHarness()

/** 다른 기기가 먼저 적어 서버가 거절한 답 */
const rejects = (sent: SentSave): ManualSaveOutcome => ({
  outcome: 'rejected',
  code: 'duplicate_record',
  recordId: String(sent.records[0]!.row.id),
})

const toasts = (): string[] => useToastStore.getState().toasts.map((toast) => toast.message)
const cachedTracked = (): unknown => queryClient.getQueryData(queryKeys.trackedOcids())

/** 저장 전에 이미 추적하던 목록과 대표 */
async function givenTracked(ocids: string[], representative: string | null = null): Promise<void> {
  await setCharacterSelection(ocids, representative)
}

beforeEach(() => {
  queryClient.clear()
  useToastStore.setState({ toasts: [], queue: [] })
  useTrackingModeStore.setState({ mode: 'auto' })
  useCharacterSelectionStore.setState({ representativeOcid: null, isRepresentativeHydrated: false })
  useWorldLeapStore.getState().reset()
  jest.mocked(syncSchedules).mockReset().mockResolvedValue([result('p')])
  jest.mocked(syncAddedCharacters).mockClear()
})

describe('캐릭터 관리의 저장', () => {
  it('추적 목록과 대표를 한 요청으로 보내고, 서버가 받은 뒤에 기기에 남기고 새 캐릭터를 받는다', async () => {
    await saveTrackedCharacters(['o', 'p'], { representative: 'p' })

    expect(save.sent.map((one) => one.path)).toEqual(['/character/tracked'])
    expect(save.sent[0]!.records.map((record) => [record.table, record.row.sortOrder, record.row.isRepresentative])).toEqual([
      ['trackedCharacters', 0, false],
      ['trackedCharacters', 1, true],
    ])
    expect(await getTrackedCharacterOcids()).toEqual(['o', 'p'])
    expect(await getRepresentativeCharacter()).toBe('p')
    expect(useCharacterSelectionStore.getState().representativeOcid).toBe('p')
    expect(cachedTracked()).toEqual(['o', 'p'])
    expect(syncAddedCharacters).toHaveBeenCalledWith(['o', 'p'], undefined)
    expect(toasts()).toEqual(['캐릭터 정보를 모두 불러왔어요'])
  })

  // 목록만 남으면 대표가 목록에 없는 캐릭터를 가리키거나, 수동인데 목록이 빈 캐릭터가 생긴다.
  it('서버가 받지 않으면 목록 · 대표 · 수동 목록을 남기지 않고 알린 뒤 던진다. 새 캐릭터도 받지 않는다', async () => {
    await givenTracked(['o'], 'o')
    useTrackingModeStore.setState({ mode: 'manual' })
    save.answer(() => REFUSED)

    await expect(saveTrackedCharacters(['o', 'p'], { representative: 'p' })).rejects.toMatchObject({ kind: 'failed' })

    expect(await getTrackedCharacterOcids()).toEqual(['o'])
    expect(await getRepresentativeCharacter()).toBe('o')
    expect(await getManualTrackedContent('p')).toEqual([])
    expect(cachedTracked()).toEqual(['o'])
    expect(syncAddedCharacters).not.toHaveBeenCalled()
    expect(toasts()).toEqual(['저장하지 못했습니다'])
  })

  // 거절 문구는 저장 실행기가 띄운다. 화면은 이 오류를 보고 닫는다.
  it('다른 기기 때문에 거절되면 실패 문구를 띄우지 않고 거절을 던진다', async () => {
    save.answer(rejects)

    const error = await saveTrackedCharacters(['o'], { representative: null }).catch((thrown: unknown) => thrown)

    expect(isSaveRejected(error)).toBe(true)
    expect(toasts()).toEqual([])
    expect(await getTrackedCharacterOcids()).toBeNull()
  })

  // 목록을 캐시에 올리면 화면이 그 순간 수동 목록을 읽는다. 같은 요청으로 남아야 빈 목록이 서지 않는다.
  it('수동 모드면 새로 더한 캐릭터의 목록을 넥슨에서 먼저 읽어 같은 요청에 싣는다', async () => {
    await givenTracked(['o'])
    useTrackingModeStore.setState({ mode: 'manual' })

    await saveTrackedCharacters(['o', 'p'], { representative: null })

    expect(syncSchedules).toHaveBeenCalledWith(['p'])
    expect(save.sent).toHaveLength(1)
    expect(new Set(save.sentTables()[0])).toEqual(new Set(['trackedCharacters', 'manualTrackedItems']))
    expect(await getManualTrackedContent('p')).toEqual(MONSTER_PARK)
    expect(cachedTracked()).toEqual(['o', 'p'])
  })

  // 넥슨이 점검 중이어도 캐릭터를 더할 수 있다. 못 읽은 캐릭터의 실패는 새 캐릭터를 받는 회차가 알린다.
  it('넥슨에서 스케줄을 못 읽은 캐릭터는 수동 목록 없이 저장한다', async () => {
    useTrackingModeStore.setState({ mode: 'manual' })
    jest.mocked(syncSchedules).mockRejectedValue(new Error('점검'))

    await saveTrackedCharacters(['p'], { representative: null })

    expect(save.sentTables()).toEqual([['trackedCharacters']])
    expect(await getTrackedCharacterOcids()).toEqual(['p'])
    expect(await getManualTrackedContent('p')).toEqual([])
  })

  it('자동 모드면 넥슨에서 읽지 않는다', async () => {
    await saveTrackedCharacters(['p'], { representative: null })

    expect(syncSchedules).not.toHaveBeenCalled()
    expect(save.sentTables()).toEqual([['trackedCharacters']])
  })
})

describe('키를 바꿀 때의 되살리기', () => {
  it('되살린 캐릭터를 더한 목록을 되살리기 경로로 보내고, 서버가 받은 뒤에 남긴다', async () => {
    await givenTracked(['o'], 'o')

    await restoreTrackedCharacters(['o', 'p'])

    expect(save.sent.map((one) => one.path)).toEqual(['/character/restore-tracked'])
    expect(await getTrackedCharacterOcids()).toEqual(['o', 'p'])
    // 대표는 건드리지 않는다.
    expect(await getRepresentativeCharacter()).toBe('o')
    expect(syncAddedCharacters).toHaveBeenCalledWith(['p'], undefined)
  })
})

describe('월드 리프 확인', () => {
  const 옛것 = { ocid: 'old', name: '지내우시', world: '챌린저스2', worldKey: 'challengers_2', jobClass: '레테', level: 285, imageUrl: null }
  const 짚음: WorldLeapNotice = {
    kind: 'confirmed',
    from: 옛것,
    to: { ocid: 'new', name: '지내우시', world: '엘리시움', worldKey: 'elysium', jobClass: '레테', level: 285 },
  }
  const EVEN = { crystalMyShare: null, crystalSharesTotal: null, splitFeePercent: null, splitFeeAuto: false, crystalExcluded: false }

  beforeEach(() => {
    jest.mocked(syncSchedules).mockResolvedValue([result('new')])
  })

  it('추적 목록의 자리 바꾸기 · 두 ocid 의 연결 · 파티 설정 복사 · 수동 목록을 한 요청으로 보낸다', async () => {
    await givenTracked(['old', 'o'], 'old')
    await setBossPartySetting({ ocid: 'old', bossKey: 'lucid', difficulty: 'hard', partySize: 3, ...EVEN, updatedAt: '2026-07-01T00:00:00.000Z' })
    useTrackingModeStore.setState({ mode: 'manual' })
    useWorldLeapStore.getState().noticeWorldLeap(짚음)

    await confirmWorldLeap()

    expect(save.sent.map((one) => one.path)).toEqual(['/character/world-leap'])
    expect(new Set(save.sentTables()[0])).toEqual(
      new Set(['trackedCharacters', 'characterWorldLeaps', 'bossSplitSettings', 'manualTrackedItems']),
    )
    expect(await getTrackedCharacterOcids()).toEqual(['new', 'o'])
    expect(await getRepresentativeCharacter()).toBe('new')
    expect(await getCharacterWorldLeaps()).toEqual([{ fromOcid: 'old', toOcid: 'new' }])
    expect((await getBossPartySettings(['new'])).map((setting) => setting.partySize)).toEqual([3])
    expect(await getManualTrackedContent('new')).toEqual(MONSTER_PARK)
    expect(useWorldLeapStore.getState().notices).toEqual([])
    expect(useCharacterSelectionStore.getState().representativeOcid).toBe('new')
    expect(cachedTracked()).toEqual(['new', 'o'])
    expect(syncAddedCharacters).toHaveBeenCalledWith(['new'], undefined)
  })

  it('여러 캐릭터도 한 요청으로 보내고, 수동 목록은 새로 추적하는 캐릭터의 것만 읽는다', async () => {
    const 둘째: WorldLeapNotice = { kind: 'confirmed', from: { ...옛것, ocid: 'old-2', name: '낟낟' }, to: { ...짚음.to, ocid: 'new-2', name: '낟낟' } }
    const 셋째: WorldLeapNotice = { kind: 'alreadyTracked', from: { ...옛것, ocid: 'old-3', name: '루디' }, to: { ...짚음.to, ocid: 'new-3', name: '루디' } }
    await givenTracked(['old', 'new-3', 'old-3', 'old-2'], 'old-2')
    jest.mocked(syncSchedules).mockResolvedValue([result('new'), result('new-2')])
    useTrackingModeStore.setState({ mode: 'manual' })
    for (const notice of [짚음, 둘째, 셋째]) useWorldLeapStore.getState().noticeWorldLeap(notice)

    await confirmWorldLeap()

    expect(syncSchedules).toHaveBeenCalledWith(['new', 'new-2'])
    expect(save.sent.map((one) => one.path)).toEqual(['/character/world-leap'])
    expect(await getTrackedCharacterOcids()).toEqual(['new', 'new-3', 'new-2'])
    expect(await getRepresentativeCharacter()).toBe('new-2')
    expect(await getCharacterWorldLeaps()).toEqual([
      { fromOcid: 'old', toOcid: 'new' },
      { fromOcid: 'old-2', toOcid: 'new-2' },
      { fromOcid: 'old-3', toOcid: 'new-3' },
    ])
    expect(await getManualTrackedContent('new-2')).toEqual(MONSTER_PARK)
    expect(useWorldLeapStore.getState().notices).toEqual([])
    expect(syncAddedCharacters).toHaveBeenCalledWith(['new', 'new-2'], undefined)
  })

  // 목록만 바뀌고 연결이 없으면 리프한 기간의 중복 기록을 짝짓지 못한다.
  it('서버가 받지 않으면 목록도 연결도 남기지 않고, 알린 뒤 묻는 창을 그대로 둔다', async () => {
    await givenTracked(['old', 'o'], 'old')
    useWorldLeapStore.getState().noticeWorldLeap(짚음)
    save.answer(() => REFUSED)

    await confirmWorldLeap()

    expect(await getTrackedCharacterOcids()).toEqual(['old', 'o'])
    expect(await getCharacterWorldLeaps()).toEqual([])
    expect(useWorldLeapStore.getState().notices).toEqual([짚음])
    expect(toasts()).toEqual(['저장하지 못했습니다'])
    expect(syncAddedCharacters).not.toHaveBeenCalled()
  })

  it('다른 기기 때문에 거절되면 실패 문구 없이 묻는 창을 닫는다', async () => {
    await givenTracked(['old', 'o'])
    useWorldLeapStore.getState().noticeWorldLeap(짚음)
    save.answer(rejects)

    await confirmWorldLeap()

    expect(useWorldLeapStore.getState().notices).toEqual([])
    expect(toasts()).toEqual([])
    expect(await getTrackedCharacterOcids()).toEqual(['old', 'o'])
  })

  it('옮겨간 캐릭터를 이미 관리 중이면 옛 캐릭터만 빼고 연결을 남긴다. 넥슨에서 읽지 않는다', async () => {
    await givenTracked(['old', 'new'])
    useTrackingModeStore.setState({ mode: 'manual' })
    useWorldLeapStore.getState().noticeWorldLeap({ ...짚음, kind: 'alreadyTracked' })

    await confirmWorldLeap()

    expect(syncSchedules).not.toHaveBeenCalled()
    expect(save.sent.map((one) => one.path)).toEqual(['/character/world-leap'])
    expect(await getTrackedCharacterOcids()).toEqual(['new'])
    expect(await getCharacterWorldLeaps()).toEqual([{ fromOcid: 'old', toOcid: 'new' }])
    expect(syncAddedCharacters).not.toHaveBeenCalled()
  })
})
