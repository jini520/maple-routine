/// <reference types="node" />
/**
 * 파티 스케줄의 저장과 삭제가 서버가 받은 뒤에 기기에 남는지 본다.
 */
jest.mock('../../local-notifications/run', () => ({ requestNotificationReconcile: jest.fn(async () => undefined) }))

import { getParties } from '../../../storage/parties'
import { getPartyAppointments } from '../../../storage/party-appointments'
import type { Party } from '../../../types/party'
import type { PartyAppointment } from '../../../types/party-appointment'
import { installSaveHarness, REFUSED } from '../../manual-save/__tests__/save-harness'
import { queryClient } from '../../query/client'
import { queryKeys } from '../../query/keys'
import { useToastStore } from '../../toast/store'
import { removePartySchedule, savePartySchedule } from '../query'

const save = installSaveHarness()
const { requestNotificationReconcile: reconcileMock } = jest.requireMock('../../local-notifications/run') as Record<string, jest.Mock>

const toasts = (): string[] => useToastStore.getState().toasts.map((toast) => toast.message)

const ONE: PartyAppointment = {
  id: '11111111-1111-4111-8111-111111111111',
  bosses: [{ bossKey: 'limbo', difficulty: 'hard', ocid: 'ocid-1' }],
  timeKst: '21:00',
  durationMinutes: 30,
  leadMinutes: 10,
  schedule: { type: 'once', dateKey: '2026-10-07' },
  exceptions: {},
}
const PARTY: Party = { id: '22222222-2222-4222-8222-222222222222', bosses: ONE.bosses, leadMinutes: null }

beforeEach(() => {
  queryClient.clear()
  jest.clearAllMocks()
  useToastStore.setState({ toasts: [], queue: [] })
})

it('스케줄을 서버에 보내고, 받은 뒤에 기기와 캐시에 남기고 알림을 다시 맞춘다', async () => {
  expect(await savePartySchedule({ parties: [], appointments: [ONE] })).toBe('saved')

  expect(save.sent.map((one) => one.path)).toEqual(['/party-appointments/save'])
  expect(await getPartyAppointments()).toEqual([ONE])
  expect(queryClient.getQueryData(queryKeys.partyAppointments())).toEqual([ONE])
  expect(reconcileMock).toHaveBeenCalledTimes(1)
  expect(save.queued()).toEqual([])
})

// 서버가 스케줄을 받을 때 가리키는 파티 줄이 이미 있어야 이음이 남는다.
it('파티와 스케줄을 한 요청에 담고, 파티를 스케줄보다 앞에 둔다', async () => {
  const linked = { ...ONE, partyId: PARTY.id }

  await savePartySchedule({ parties: [PARTY], appointments: [linked] })

  expect(save.sentTables()).toEqual([['parties', 'partyAppointments']])
  expect(await getParties()).toEqual([PARTY])
  expect(queryClient.getQueryData(queryKeys.parties())).toEqual([PARTY])
})

it('읽은 그대로의 파티 배열이면 파티를 다시 보내지 않는다', async () => {
  const parties = [PARTY]
  await savePartySchedule({ parties, appointments: [] })
  save.sent.length = 0

  await savePartySchedule({ parties, appointments: [ONE] })

  expect(save.sentTables()).toEqual([['partyAppointments']])
})

// 캐시가 먼저 바뀌면 다른 기기에는 없는 스케줄이 화면에 서고, 알림도 그 스케줄로 잡힌다.
it('서버가 받지 않으면 기기에도 캐시에도 남기지 않고, 알린 뒤 `failed` 를 준다', async () => {
  queryClient.setQueryData(queryKeys.partyAppointments(), [])
  save.answer(() => REFUSED)

  expect(await savePartySchedule({ parties: [PARTY], appointments: [ONE] })).toBe('failed')

  expect(await getPartyAppointments()).toEqual([])
  expect(await getParties()).toEqual([])
  expect(queryClient.getQueryData(queryKeys.partyAppointments())).toEqual([])
  expect(queryClient.getQueryData(queryKeys.parties())).toBeUndefined()
  expect(reconcileMock).not.toHaveBeenCalled()
  expect(toasts()).toEqual(['저장하지 못했습니다'])
})

// 거절의 문구는 저장 실행기가 띄운다. 실패 문구를 겹쳐 띄우지 않는다.
it('다른 기기 때문에 거절되면 문구 없이 `rejected` 를 준다', async () => {
  save.answer((sent) => ({ outcome: 'rejected', code: 'duplicate_record', recordId: String(sent.records[0]!.row.id) }))

  expect(await savePartySchedule({ parties: [], appointments: [ONE] })).toBe('rejected')

  expect(await getPartyAppointments()).toEqual([])
  expect(toasts()).toEqual([])
})

describe('삭제', () => {
  beforeEach(async () => {
    await savePartySchedule({ parties: [], appointments: [ONE] })
    save.sent.length = 0
    jest.clearAllMocks()
    useToastStore.setState({ toasts: [], queue: [] })
  })

  it('삭제의 경로로 보내고, 받은 뒤에 기기와 캐시에서 뺀다', async () => {
    expect(await removePartySchedule({ parties: [], appointments: [] })).toBe('saved')

    expect(save.sent.map((one) => one.path)).toEqual(['/party-appointments/remove'])
    expect(await getPartyAppointments()).toEqual([])
    expect(queryClient.getQueryData(queryKeys.partyAppointments())).toEqual([])
    expect(reconcileMock).toHaveBeenCalledTimes(1)
  })

  it('서버가 받지 않으면 스케줄이 그대로 남고, 삭제의 문구로 알린다', async () => {
    save.answer(() => REFUSED)

    expect(await removePartySchedule({ parties: [], appointments: [] })).toBe('failed')

    expect(await getPartyAppointments()).toEqual([ONE])
    expect(queryClient.getQueryData(queryKeys.partyAppointments())).toEqual([ONE])
    expect(toasts()).toEqual(['스케줄을 삭제하지 못했습니다'])
  })
})
