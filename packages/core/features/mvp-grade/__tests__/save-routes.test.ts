/// <reference types="node" />
/**
 * MVP 등급의 저장 셋(이력 고치기 · 등급 묻기 · 매주 등급 확인)이 서버가 받은 뒤에 기기에 남는지 진짜 SQLite 로 본다.
 */
import { accepts, installSaveHarness, REFUSED } from '../../manual-save/__tests__/save-harness'
import { getMvpLastCheckedWeek, getMvpWeeklyCheckOff } from '../../../storage/mvp-grade-prefs'
import { getMvpGradeHistories } from '../../../storage/mvp-grades'
import { useToastStore } from '../../toast/store'
import { useMvpAskStore } from '../flow-store'
import { saveMvpGradeHistory } from '../save-history'
import { useMvpGradeSettingsStore } from '../settings-store'

jest.mock('../after-change', () => ({ afterGradeChange: jest.fn(async () => undefined) }))
jest.mock('../receive-records', () => ({ receiveRecordsFrom: jest.fn(async () => true) }))
jest.mock('../../server-sync/fill-before-write', () => ({ fillBeforeWrite: jest.fn(async () => true) }))

const save = installSaveHarness()

// 2026-09-22(화) 는 9/17 주다
const NOW = new Date('2026-09-22T03:00:00Z')
const NEXT = [{ startDate: '2026-09-10', grade: 'red' as const }]
const errors = (): string[] => useToastStore.getState().toasts.map((toast) => toast.message)

beforeEach(() => {
  useToastStore.setState({ toasts: [], queue: [] })
  useMvpGradeSettingsStore.setState({
    status: 'ready',
    accounts: [{ accountId: 'A', summary: null, portraitUrl: null, history: [] }],
    weeklyOff: false,
    weeklyOffPending: null,
  })
})

describe('설정에서 고친 등급 이력', () => {
  it('자기 경로로 보내고 받은 뒤에 화면 값을 바꾼다', async () => {
    await saveMvpGradeHistory('A', NEXT, NOW)

    expect(save.sent.map((one) => one.path)).toEqual(['/mvp-grade/history'])
    expect(save.sentTables()).toEqual([['mvpGradeHistory']])
    expect((await getMvpGradeHistories()).get('A')).toEqual(NEXT)
    expect(useMvpGradeSettingsStore.getState().accounts[0]!.history).toEqual(NEXT)
    expect(save.queued()).toEqual([])
  })

  // 삼키면 부른 시트가 실패를 모르고 닫힌다.
  it('서버가 받지 않으면 이력이 남지 않고, 알린 뒤 던진다', async () => {
    save.answer(() => REFUSED)

    await expect(saveMvpGradeHistory('A', NEXT, NOW)).rejects.toMatchObject({ kind: 'failed' })

    expect((await getMvpGradeHistories()).get('A') ?? []).toEqual([])
    expect(useMvpGradeSettingsStore.getState().accounts[0]!.history).toEqual([])
    expect(errors()).toEqual(['등급 기록을 저장하지 못했습니다'])
  })
})

describe('등급 묻기', () => {
  const result = { choices: [{ accountId: 'A', grade: 'diamond' as const, startDate: '2026-09-10', changed: true }], weeklyOff: true, bulkApply: false }

  beforeEach(() => {
    useMvpAskStore.setState({ ask: { kind: 'weekly', accountIds: ['A'] }, accounts: [] })
  })

  it('고른 등급 · 확인한 주 · 매주 확인 끄기를 한 요청으로 보낸다', async () => {
    await expect(useMvpAskStore.getState().complete(result, NOW)).resolves.toBe(true)

    expect(save.sent.map((one) => one.path)).toEqual(['/mvp-grade/ask'])
    expect(new Set(save.sentTables()[0])).toEqual(new Set(['mvpGradeHistory', 'accountSettings']))
    expect((await getMvpGradeHistories()).get('A')).toEqual([{ startDate: '2026-09-10', grade: 'diamond' }])
    expect(await getMvpLastCheckedWeek()).toBe('2026-09-17')
    expect(await getMvpWeeklyCheckOff()).toBe(true)
    expect(useMvpAskStore.getState().ask).toBeNull()
  })

  it('서버가 받지 않으면 셋 다 남지 않고 묻는 창이 그대로다', async () => {
    save.answer(() => REFUSED)

    await expect(useMvpAskStore.getState().complete(result, NOW)).rejects.toMatchObject({ kind: 'failed' })

    expect((await getMvpGradeHistories()).get('A') ?? []).toEqual([])
    expect(await getMvpLastCheckedWeek()).toBeNull()
    expect(await getMvpWeeklyCheckOff()).toBe(false)
    expect(useMvpAskStore.getState().ask).not.toBeNull()
  })

  // 다시 눌러도 같은 답이라 창을 열어 두어도 저장할 수 없다.
  it('다른 기기 때문에 거절되면 아무것도 남기지 않고 묻는 창을 닫는다', async () => {
    save.answer((sent) => ({ outcome: 'rejected', code: 'duplicate_record', recordId: String(sent.records[0]!.row.id), reason: '' }))

    await expect(useMvpAskStore.getState().complete(result, NOW)).resolves.toBe(true)

    expect((await getMvpGradeHistories()).get('A') ?? []).toEqual([])
    expect(await getMvpWeeklyCheckOff()).toBe(false)
    expect(useMvpAskStore.getState().ask).toBeNull()
  })
})

describe('매주 등급 확인 스위치', () => {
  const store = () => useMvpGradeSettingsStore.getState()

  it('누른 값을 바로 보이고, 서버가 받은 뒤에 저장값을 바꾼다', async () => {
    let release = (): void => undefined
    save.answer(
      (sent) =>
        new Promise((resolve) => {
          release = () => resolve(accepts(sent))
        }),
    )

    const done = store().setWeeklyCheck(false)
    expect(store()).toMatchObject({ weeklyOff: false, weeklyOffPending: true })

    while (save.sent.length === 0) await new Promise((resolve) => setImmediate(resolve))
    expect(store()).toMatchObject({ weeklyOff: false, weeklyOffPending: true })
    release()
    await done

    expect(save.sent.map((one) => one.path)).toEqual(['/mvp-grade/weekly-check'])
    expect(store()).toMatchObject({ weeklyOff: true, weeklyOffPending: null })
    expect(await getMvpWeeklyCheckOff()).toBe(true)
  })

  it('서버가 받지 않으면 스위치를 되돌리고 `저장하지 못했습니다` 를 띄운다', async () => {
    save.answer(() => REFUSED)

    await store().setWeeklyCheck(false)

    expect(store()).toMatchObject({ weeklyOff: false, weeklyOffPending: null })
    expect(await getMvpWeeklyCheckOff()).toBe(false)
    expect(errors()).toEqual(['저장하지 못했습니다'])
  })

  // 줄에 설 때 읽으면 끄기, 켜기가 서버에 둘 다 간다.
  it('답을 기다리는 사이에 다시 누르면 마지막 값만 따로 보내고, 저장값과 같으면 보내지 않는다', async () => {
    const first = store().setWeeklyCheck(false)
    const second = store().setWeeklyCheck(true)
    await Promise.all([first, second])

    expect(save.sent).toHaveLength(0)
    expect(store()).toMatchObject({ weeklyOff: false, weeklyOffPending: null })
  })
})
