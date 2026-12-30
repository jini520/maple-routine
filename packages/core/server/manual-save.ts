/**
 * 손으로 적는 저장의 서버 경로. 기능마다의 저장 경로(`POST /v1/<기능>/<동작>`)가 한 저장의 기록을 한 트랜잭션에 적는다.
 *
 * 저장은 이 답을 기다린 뒤에 기기 DB 를 확정하거나 되돌린다. 그래서 답을 못 받은 것과 거절을 가른다.
 *
 * | 응답 | 결과 |
 * |---|---|
 * | 200 | `saved`. 기록마다 서버에 남은 줄의 id 를 보낸 차례대로 |
 * | 409 | `rejected`. 표의 쓰기 규칙이 거절한 기록과 코드. 아무것도 적히지 않았다 |
 * | 응답 없음 · 502 · 504 | 같은 본문을 한 번 더 보낸다. 서버가 받고 답만 잃었으면 같은 답이 온다. 또 못 받으면 `no-response` |
 * | 그 밖 | `refused`. 다시 보내지 않는다 |
 */
import type { SyncPushRecord } from './sync'
import { jsonCall, type JsonCallResult } from './write'

/** 첫 요청을 기다리는 밀리초. 앱 박스 nginx 가 이 경로를 읽는 시간(10초)과 같아, 서버가 느리면 nginx 의 504 가 먼저 온다 */
const FIRST_TIMEOUT_MS = 10_000
/** 다시 보낸 요청을 기다리는 밀리초. 저장 버튼의 스피너가 도는 시간의 끝이 둘의 합이다 */
const RETRY_TIMEOUT_MS = 5_000
/** nginx 가 서버의 답을 받지 못하고 낸 상태. 서버가 그 요청을 받았는지 알 수 없다 */
const NO_ANSWER_STATUSES: readonly number[] = [502, 504]

export type ManualSaveOutcome =
  | { outcome: 'saved'; ids: (string | null)[] }
  | { outcome: 'rejected'; code: string | null; recordId: string | null }
  | { outcome: 'refused'; status: number }
  | { outcome: 'no-response' }

type Answered = Extract<JsonCallResult, { outcome: 'answered' }>

function answeredOf(response: JsonCallResult): Answered | null {
  return response.outcome === 'answered' && !NO_ANSWER_STATUSES.includes(response.status) ? response : null
}

/**
 * 한 저장의 기록을 보낸다.
 *
 * @param path `/cashbook/income` 처럼 `/v1` 뒤의 경로
 * @param records 서버가 차례대로 적는 기록. 3,000건 · 본문 1MB 까지
 * @example const outcome = await sendManualSave('/cashbook/income', headers, records)
 */
export async function sendManualSave(
  path: string,
  headers: Record<string, string>,
  records: readonly SyncPushRecord[],
): Promise<ManualSaveOutcome> {
  const init = { method: 'POST', headers: { ...headers, 'content-type': 'application/json' }, body: JSON.stringify({ records }) }
  // 대기실은 저장이 기기의 트랜잭션을 열기 전에 기다렸다. 여기서 또 기다리면 그 트랜잭션이 들일 때까지 열려 있다.
  const response =
    answeredOf(await jsonCall(path, init, FIRST_TIMEOUT_MS, true)) ?? answeredOf(await jsonCall(path, init, RETRY_TIMEOUT_MS, true))
  if (response === null) return { outcome: 'no-response' }
  if (response.status === 409) {
    const { code, recordId } = (response.body ?? {}) as { code?: unknown; recordId?: unknown }
    return { outcome: 'rejected', code: typeof code === 'string' ? code : null, recordId: typeof recordId === 'string' ? recordId : null }
  }
  const results = (response.body as { results?: unknown } | null)?.results
  if (!response.ok || !Array.isArray(results) || results.length !== records.length) return { outcome: 'refused', status: response.status }
  return { outcome: 'saved', ids: results.map((one: { id?: unknown } | null) => (typeof one?.id === 'string' ? one.id : null)) }
}
