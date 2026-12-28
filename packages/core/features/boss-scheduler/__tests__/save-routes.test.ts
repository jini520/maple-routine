/// <reference types="node" />
/**
 * 보스 스케줄러의 파티 창과 보스 관리의 저장이 서버가 받은 뒤에 기기에 남는지 진짜 SQLite 로 본다.
 */
import { installSaveHarness, REFUSED } from '../../manual-save/__tests__/save-harness'
import { getBossPartySettings } from '../../../storage/boss-party-settings'
import { getManualTrackedContent, setManualTrackedContent } from '../../../storage/manual-tracked-content'
import { partySizeKey, useBossSchedulerStore } from '../store'

jest.mock('../../toast/store', () => ({ useToastStore: { getState: () => ({ showSuccess: jest.fn(), showError: jest.fn() }) } }))

const save = installSaveHarness()

const EVEN = { crystalMyShare: null, crystalSharesTotal: null, splitFeePercent: null, splitFeeAuto: false, crystalExcluded: false }
const store = () => useBossSchedulerStore.getState()

beforeEach(() => {
  useBossSchedulerStore.setState({ partySizes: {}, partyShares: {}, manualTrackedByOcid: {}, partyFilter: 'all' })
})

describe('파티 창의 적용', () => {
  it('난이도를 바꿔 적용하면 추적 목록과 파티 설정을 한 요청으로 보낸다', async () => {
    await setManualTrackedContent('o', [{ kind: 'boss', bossKey: 'lucid', difficulty: 'normal' }])
    save.sent.length = 0

    await store().setPartySetting('o', 'lucid', 'hard', { partySize: 3, shares: EVEN }, true)

    expect(save.sent.map((one) => one.path)).toEqual(['/boss-scheduler/boss'])
    expect(new Set(save.sentTables()[0])).toEqual(new Set(['bossSplitSettings', 'manualTrackedItems']))
    expect(await getManualTrackedContent('o')).toEqual([{ kind: 'boss', bossKey: 'lucid', difficulty: 'hard' }])
    expect((await getBossPartySettings(['o'])).map((one) => [one.difficulty, one.partySize])).toEqual([['hard', 3]])
    expect(store().manualTrackedByOcid).toEqual({ o: [{ kind: 'boss', bossKey: 'lucid', difficulty: 'hard' }] })
    expect(store().partySizes).toEqual({ [partySizeKey('o', 'lucid', 'hard')]: 3 })
  })

  it('서버가 받지 않으면 추적 목록도 파티 설정도 화면의 값도 그대로다', async () => {
    await setManualTrackedContent('o', [{ kind: 'boss', bossKey: 'lucid', difficulty: 'normal' }])
    save.answer(() => REFUSED)

    await expect(store().setPartySetting('o', 'lucid', 'hard', { partySize: 3, shares: EVEN }, true)).rejects.toMatchObject({ kind: 'failed' })

    expect(await getManualTrackedContent('o')).toEqual([{ kind: 'boss', bossKey: 'lucid', difficulty: 'normal' }])
    expect(await getBossPartySettings(['o'])).toEqual([])
    expect(store().partySizes).toEqual({})
    expect(store().manualTrackedByOcid).toEqual({})
  })
})

describe('보스 관리의 저장', () => {
  const draft = {
    tracking: { lucid: 'hard' as const, will: 'normal' as const },
    party: { [partySizeKey('o', 'lucid', 'hard')]: { bossKey: 'lucid', difficulty: 'hard' as const, partySize: 2, shares: EVEN } },
  }

  it('추적 목록과 파티 설정을 한 요청으로 보내고 받은 뒤에 화면의 값을 바꾼다', async () => {
    await expect(store().saveBossManageDraft('o', draft)).resolves.toEqual({ status: 'saved' })

    expect(save.sent.map((one) => one.path)).toEqual(['/boss-scheduler/manage'])
    expect(await getManualTrackedContent('o')).toHaveLength(2)
    expect(await getBossPartySettings(['o'])).toHaveLength(1)
    expect(store().manualTrackedByOcid.o).toHaveLength(2)
    expect(save.queued()).toEqual([])
  })

  // 추적 목록만 남고 파티 설정이 빠지면 다시 누를 때 무엇이 남았는지 화면이 따로 세어야 한다. 한 요청이라 함께 남거나 함께 안 남는다.
  it('서버가 받지 않으면 추적 목록도 파티 설정도 남지 않고, 추적 목록을 바꾼 저장은 trackingFailed 다', async () => {
    save.answer(() => REFUSED)

    await expect(store().saveBossManageDraft('o', draft)).resolves.toEqual({ status: 'trackingFailed' })

    expect(await getManualTrackedContent('o')).toEqual([])
    expect(await getBossPartySettings(['o'])).toEqual([])
    expect(store().manualTrackedByOcid).toEqual({})
    expect(store().partySizes).toEqual({})
  })

  it('파티 설정만 바꾼 저장을 서버가 받지 않으면 partyFailed 다', async () => {
    save.answer(() => REFUSED)

    await expect(store().saveBossManageDraft('o', { tracking: {}, party: draft.party })).resolves.toEqual({ status: 'partyFailed' })

    expect(await getBossPartySettings(['o'])).toEqual([])
  })

  it('다른 기기 때문에 거절되면 rejected 다', async () => {
    save.answer((sent) => ({ outcome: 'rejected', code: 'duplicate_record', recordId: String(sent.records[0]!.row.id), reason: '' }))

    await expect(store().saveBossManageDraft('o', draft)).resolves.toEqual({ status: 'rejected' })
  })
})
