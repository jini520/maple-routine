/// <reference types="node" />
/**
 * 컨텐츠 관리의 저장이 서버가 받은 뒤에 기기에 남는지 진짜 SQLite 로 본다.
 */
import { installSaveHarness, REFUSED } from '../../manual-save/__tests__/save-harness'
import { getManualTrackedContent } from '../../../storage/manual-tracked-content'
import { useContentSchedulerStore } from '../store'

const save = installSaveHarness()

const store = () => useContentSchedulerStore.getState()
const CHARACTER = { daily: { monster_park: true }, weekly: { mu_lung_dojo: true } }
/** 공유 탭의 컨텐츠 하나. 그 메이플 ID 의 추적 캐릭터 모두의 목록에 든다 */
const SHARED_KEY = 'epic_dungeon_high_mountain'

beforeEach(() => {
  useContentSchedulerStore.setState({ manualTrackedByOcid: {} })
})

it('캐릭터 탭과 공유 탭에서 바꾼 것을 한 요청으로 보낸다', async () => {
  const shared = { [SHARED_KEY]: true }

  await store().saveManualContentDraft('o1', CHARACTER, { ocids: ['o1', 'o2'], draft: shared })

  expect(save.sent.map((one) => one.path)).toEqual(['/content-scheduler/manage'])
  expect(new Set(save.sentTables()[0])).toEqual(new Set(['manualTrackedItems']))
  expect((await getManualTrackedContent('o1')).map((item) => ('contentKey' in item ? item.contentKey : null))).toEqual([
    'monster_park',
    'mu_lung_dojo',
    SHARED_KEY,
  ])
  expect((await getManualTrackedContent('o2')).map((item) => ('contentKey' in item ? item.contentKey : null))).toEqual([SHARED_KEY])
  expect(Object.keys(store().manualTrackedByOcid).sort()).toEqual(['o1', 'o2'])
  expect(save.queued()).toEqual([])
})

it('서버가 받지 않으면 어느 캐릭터의 추적 목록도 남지 않고 화면의 값도 그대로다', async () => {
  save.answer(() => REFUSED)

  await expect(store().saveManualSharedDraft(['o1', 'o2'], { [SHARED_KEY]: true })).rejects.toMatchObject({ kind: 'failed' })

  expect(await getManualTrackedContent('o1')).toEqual([])
  expect(await getManualTrackedContent('o2')).toEqual([])
  expect(store().manualTrackedByOcid).toEqual({})
})
