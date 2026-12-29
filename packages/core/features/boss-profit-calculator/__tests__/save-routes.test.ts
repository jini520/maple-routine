/// <reference types="node" />
/**
 * 계산 기록의 저장과 삭제가 서버가 받은 뒤에 기기에 남는지 본다.
 */
import { installSaveHarness, REFUSED } from '../../manual-save/__tests__/save-harness'
import { installNoopNativePorts } from '../../../native/__tests__/fake-native-ports'
import { getBossProfitCalculatorRecords } from '../../../storage/boss-profit-calculator-records'
import { useToastStore } from '../../toast/store'
import { removeCalculatorRecord, saveCalculatorResult } from '../save'
import { useBossProfitCalculatorStore } from '../store'

const save = installSaveHarness()

const NOW = new Date('2026-10-20T12:00:00+09:00')
const EVEN = { myShare: null, sharesTotal: null, splitFeePercent: null }
const store = () => useBossProfitCalculatorStore.getState()
const toasts = (): string[] => useToastStore.getState().toasts.map((toast) => toast.message)

beforeEach(() => {
  installNoopNativePorts()
  useToastStore.setState({ toasts: [], queue: [] })
  useBossProfitCalculatorStore.setState({
    loaded: true,
    records: [],
    openedId: null,
    bossesByOcid: { 'ocid-1': [{ bossKey: 'kaling', difficulty: 'normal', partySize: 2, shares: EVEN }] },
  })
})

/** 서버가 받은 기록 하나를 남기고 보낸 요청을 비운다 */
async function saved(): Promise<string> {
  await store().save('new', NOW)
  save.sent.length = 0
  return store().openedId!
}

describe('결과 저장', () => {
  it('새 기록을 서버에 보내고, 받은 뒤에 기기와 목록에 남긴다', async () => {
    await store().save('new', NOW)

    expect(save.sent.map((one) => one.path)).toEqual(['/utility/calculator-record'])
    expect(new Set(save.sentTables().flat())).toEqual(new Set(['bossProfitCalculatorRecords']))
    const stored = await getBossProfitCalculatorRecords()
    expect(stored.map((record) => record.id)).toEqual([store().openedId])
    expect(store().records.map((record) => record.id)).toEqual([store().openedId])
    expect(save.queued()).toEqual([])
  })

  // 목록이 먼저 바뀌면 다른 기기에는 없는 기록을 저장된 것으로 본다.
  it('서버가 받지 않으면 기기에도 목록에도 남기지 않고 던진다', async () => {
    save.answer(() => REFUSED)

    await expect(store().save('new', NOW)).rejects.toMatchObject({ kind: 'failed' })

    expect(await getBossProfitCalculatorRecords()).toEqual([])
    expect(store().records).toEqual([])
    expect(store().openedId).toBeNull()
  })

  it('덮기를 서버가 받지 않으면 연 기록이 앞의 값 그대로다', async () => {
    const id = await saved()
    store().clearCharacter('ocid-1')
    save.answer(() => REFUSED)

    await expect(store().save('overwrite', new Date(NOW.getTime() + 60_000))).rejects.toMatchObject({ kind: 'failed' })

    const [stored] = await getBossProfitCalculatorRecords()
    expect(stored).toMatchObject({ id, savedAt: NOW.toISOString() })
    expect(stored?.characters[0]?.bosses).toHaveLength(1)
    expect(store().records[0]?.savedAt).toBe(NOW.toISOString())
  })
})

describe('기록 삭제', () => {
  it('지운 기록을 서버에 보내고, 받은 뒤에 기기와 목록에서 지운다', async () => {
    const id = await saved()

    await store().deleteRecord(id)

    expect(save.sent.map((one) => one.path)).toEqual(['/utility/calculator-record-remove'])
    expect(new Set(save.sentTables().flat())).toEqual(new Set(['bossProfitCalculatorRecords']))
    expect(await getBossProfitCalculatorRecords()).toEqual([])
    expect(store().records).toEqual([])
    expect(store().openedId).toBeNull()
  })

  // 목록에서 먼저 지우면 서버가 받지 않았을 때 다시 열면 지운 기록이 돌아온다.
  it('서버가 받지 않으면 기기에도 목록에도 그대로 두고 던진다', async () => {
    const id = await saved()
    save.answer(() => REFUSED)

    await expect(store().deleteRecord(id)).rejects.toMatchObject({ kind: 'failed' })

    expect((await getBossProfitCalculatorRecords()).map((record) => record.id)).toEqual([id])
    expect(store().records.map((record) => record.id)).toEqual([id])
    expect(store().openedId).toBe(id)
  })

  it('다른 기기 때문에 거절되면 거절을 던지고 목록을 그대로 둔다', async () => {
    const id = await saved()
    save.answer((sent) => ({ outcome: 'rejected', code: 'record_deleted', recordId: String(sent.records[0]!.row.id) }))

    await expect(store().deleteRecord(id)).rejects.toMatchObject({ kind: 'rejected' })

    expect(store().records.map((record) => record.id)).toEqual([id])
  })
})

// 앱과 웹의 계산기가 같은 문구로 알리고 같은 때에 묻는 창을 닫는다.
describe('화면이 부르는 저장과 삭제', () => {
  it('서버가 받으면 저장했다고 알린다', async () => {
    expect(await saveCalculatorResult('new', NOW)).toBe('saved')

    expect(toasts()).toEqual(['결과를 저장했어요'])
  })

  it('서버가 받지 않으면 실패를 알리고 `failed` 를 준다', async () => {
    save.answer(() => REFUSED)

    expect(await saveCalculatorResult('new', NOW)).toBe('failed')

    expect(toasts()).toEqual(['결과를 저장하지 못했습니다'])
  })

  // 거절의 문구는 저장 실행기가 띄운다. 실패 문구를 겹쳐 띄우지 않는다.
  it('다른 기기 때문에 거절되면 문구 없이 `rejected` 를 준다', async () => {
    save.answer((sent) => ({ outcome: 'rejected', code: 'duplicate_record', recordId: String(sent.records[0]!.row.id) }))

    expect(await saveCalculatorResult('new', NOW)).toBe('rejected')

    expect(toasts()).toEqual([])
  })

  it('삭제를 서버가 받지 않으면 알리고 던지지 않는다', async () => {
    const id = await saved()
    useToastStore.setState({ toasts: [], queue: [] })
    save.answer(() => REFUSED)

    await removeCalculatorRecord(id)

    expect(toasts()).toEqual(['기록을 지우지 못했습니다'])
    expect(store().records.map((record) => record.id)).toEqual([id])
  })

  it('삭제가 다른 기기 때문에 거절되면 실패 문구를 띄우지 않는다', async () => {
    const id = await saved()
    useToastStore.setState({ toasts: [], queue: [] })
    save.answer((sent) => ({ outcome: 'rejected', code: 'record_deleted', recordId: String(sent.records[0]!.row.id) }))

    await removeCalculatorRecord(id)

    expect(toasts()).toEqual([])
  })
})
