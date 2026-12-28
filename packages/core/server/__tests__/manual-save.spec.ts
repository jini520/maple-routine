// 손으로 적는 저장의 서버 경로. 저장은 이 답으로 기기 DB 를 확정하거나 되돌린다. 답을 못 받은 것을 거절과 섞으면 서버가 받은 기록을
// 기기가 되돌리고, 거절을 다시 보내면 같은 거절을 두 번 기다린다.
import { admitServerCalls, holdServerCalls } from '../admission'
import { sendManualSave } from '../manual-save'

const fetchMock = jest.fn()

beforeEach(() => {
  fetchMock.mockReset()
  global.fetch = fetchMock as unknown as typeof fetch
})

const RECORDS = [
  { table: 'inventoryItems', action: 'upsert' as const, row: { id: 'item-1' } },
  { table: 'cashbookEntries', action: 'upsert' as const, row: { id: 'entry-1' } },
]

function answer(status: number, body: unknown) {
  return { ok: status >= 200 && status < 300, status, json: async () => body }
}

/** 그 호출이 건 시간 제한이 지난 것처럼 끊는 fetch. 건 시간을 `waits` 에 적는다 */
function hangs(waits: number[]) {
  const setTimeoutSpy = jest.spyOn(global, 'setTimeout')
  return (_url: string, init: RequestInit) =>
    new Promise((_resolve, reject) => {
      waits.push(Number(setTimeoutSpy.mock.calls.at(-1)?.[1]))
      init.signal?.addEventListener('abort', () => reject(new Error('aborted')))
      ;(setTimeoutSpy.mock.calls.at(-1)?.[0] as () => void)()
    })
}

afterEach(() => {
  jest.restoreAllMocks()
  admitServerCalls()
})

// 저장은 기기의 트랜잭션을 연 채로 보낸다. 여기서 대기실을 기다리면 들일 때까지 스피너가 돌고 다른 기록 쓰기가 모두 멈춘다.
it('대기실이 서버 호출을 멈춘 동안에도 기다리지 않고 보낸다', async () => {
  holdServerCalls()
  fetchMock.mockResolvedValueOnce(answer(200, { results: [{ id: 'item-1' }, { id: 'entry-1' }] }))

  await expect(sendManualSave('/inventory/sale', {}, RECORDS)).resolves.toEqual({ outcome: 'saved', ids: ['item-1', 'entry-1'] })
})

// 웹의 fetch 는 머리만 받고 끝난다. 본문이 끊긴 채 멈추면 시간 제한 없이 스피너가 돈다.
it('본문을 읽다 시간 제한에 걸린 답은 못 받은 답으로 보고 한 번 더 보낸다', async () => {
  const setTimeoutSpy = jest.spyOn(global, 'setTimeout')
  fetchMock.mockImplementationOnce(async (_url: string, init: RequestInit) => ({
    ok: true,
    status: 200,
    json: () =>
      new Promise((_resolve, reject) => {
        init.signal?.addEventListener('abort', () => reject(new Error('aborted')))
        ;(setTimeoutSpy.mock.calls.at(-1)?.[0] as () => void)()
      }),
  }))
  fetchMock.mockResolvedValueOnce(answer(200, { results: [{ id: 'item-1' }, { id: 'entry-1' }] }))

  await expect(sendManualSave('/inventory/sale', {}, RECORDS)).resolves.toEqual({ outcome: 'saved', ids: ['item-1', 'entry-1'] })
  expect(fetchMock).toHaveBeenCalledTimes(2)
})

it('신원 헤더와 기록 배열을 그 저장의 경로로 보내고, 기록마다 서버에 남은 id 를 보낸 차례대로 돌려준다', async () => {
  fetchMock.mockResolvedValueOnce(
    answer(200, {
      results: [
        { recordId: 'item-1', id: 'item-server' },
        { recordId: 'entry-1', id: 'entry-1' },
      ],
    }),
  )

  await expect(sendManualSave('/inventory/sale', { 'x-maple-id-hash': 'h' }, RECORDS)).resolves.toEqual({
    outcome: 'saved',
    ids: ['item-server', 'entry-1'],
  })

  const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
  expect(url).toMatch(/\/inventory\/sale$/)
  expect(init.method).toBe('POST')
  expect(init.headers).toMatchObject({ 'x-maple-id-hash': 'h', 'content-type': 'application/json' })
  expect(JSON.parse(String(init.body))).toEqual({ records: RECORDS })
})

it('409 는 거절된 기록과 코드를 돌려주고 다시 보내지 않는다', async () => {
  fetchMock.mockResolvedValueOnce(answer(409, { code: 'record_deleted', recordId: 'entry-1', reason: '다른 기기에서 지운 기록이다' }))

  await expect(sendManualSave('/cashbook/edit', {}, RECORDS)).resolves.toEqual({
    outcome: 'rejected',
    code: 'record_deleted',
    recordId: 'entry-1',
  })
  expect(fetchMock).toHaveBeenCalledTimes(1)
})

it.each([400, 401, 500, 503])('%d 은 요청 전체의 거절이고 다시 보내지 않는다', async (status) => {
  fetchMock.mockResolvedValueOnce(answer(status, { reason: 'x' }))

  await expect(sendManualSave('/cashbook/income', {}, RECORDS)).resolves.toEqual({ outcome: 'refused', status })
  expect(fetchMock).toHaveBeenCalledTimes(1)
})

// 서버가 받고 답만 잃었으면 같은 요청을 다시 받은 서버가 같은 답을 준다.
it('답을 못 받으면 같은 본문을 한 번 더 보내고, 그 답으로 끝난다', async () => {
  fetchMock.mockRejectedValueOnce(new Error('offline'))
  fetchMock.mockResolvedValueOnce(answer(200, { results: [{ recordId: 'item-1', id: 'item-1' }, { recordId: 'entry-1', id: 'entry-1' }] }))

  await expect(sendManualSave('/inventory/sale', {}, RECORDS)).resolves.toEqual({ outcome: 'saved', ids: ['item-1', 'entry-1'] })

  expect(fetchMock).toHaveBeenCalledTimes(2)
  const [first, second] = fetchMock.mock.calls as [string, RequestInit][]
  expect(second![0]).toBe(first![0])
  expect(second![1].body).toBe(first![1].body)
})

// nginx 가 서버의 답을 기다리다 끊은 것이다. 서버가 그 요청을 받았는지 알 수 없다.
it.each([502, 504])('%d 은 답을 못 받은 것으로 읽어 한 번 더 보낸다', async (status) => {
  fetchMock.mockResolvedValueOnce(answer(status, null))
  fetchMock.mockResolvedValueOnce(answer(409, { code: 'duplicate_record', recordId: null, reason: 'x' }))

  await expect(sendManualSave('/cashbook/income', {}, RECORDS)).resolves.toEqual({
    outcome: 'rejected',
    code: 'duplicate_record',
    recordId: null,
  })
  expect(fetchMock).toHaveBeenCalledTimes(2)
})

it('두 번 다 답을 못 받으면 no-response 이고 세 번째는 보내지 않는다', async () => {
  fetchMock.mockRejectedValueOnce(new Error('offline'))
  fetchMock.mockResolvedValueOnce(answer(504, null))

  await expect(sendManualSave('/cashbook/income', {}, RECORDS)).resolves.toEqual({ outcome: 'no-response' })
  expect(fetchMock).toHaveBeenCalledTimes(2)
})

it('첫 요청은 10초, 다시 보낸 요청은 5초를 기다린다', async () => {
  const waits: number[] = []
  fetchMock.mockImplementation(hangs(waits))

  await expect(sendManualSave('/cashbook/income', {}, RECORDS)).resolves.toEqual({ outcome: 'no-response' })
  expect(waits).toEqual([10_000, 5_000])
})

// 결과를 차례로 짝지어 기기 줄의 id 를 바꾼다. 수가 다르면 어느 id 가 어느 기록의 것인지 알 수 없다.
it('200 이어도 결과의 수가 보낸 수와 다르면 요청 전체의 거절로 본다', async () => {
  fetchMock.mockResolvedValueOnce(answer(200, { results: [{ recordId: 'item-1', id: 'item-1' }] }))

  await expect(sendManualSave('/inventory/sale', {}, RECORDS)).resolves.toEqual({ outcome: 'refused', status: 200 })
})
