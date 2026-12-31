/**
 * 우리 서버로 보내는 쓰기 호출의 공용 부분. 강화 상황 알림 · 사용 로그 · 계정 삭제 · 계정 알리기가 함께 쓴다.
 *
 * | | 시도로 세나 |
 * |---|---|
 * | `fetch` 가 던졌다 (연결 실패 · 타임아웃) | 안 센다. 다음 회차에 그대로 다시 시도 |
 * | 응답이 왔다 (상태 코드가 무엇이든) | 센다. 서버가 답했으니 요청 자체에 문제가 있을 수 있다 |
 *
 * 세는 쪽이 5회가 되면 그 건을 버린다. 안 세면 비행기 모드로 앱을 다섯 번 켠 사용자가 그동안 쌓인 것을 전부 잃는다.
 */
import { API_BASE_URL } from './base-url'
import { whenAdmitted } from './admission'
import { reportSessionRejection } from './session-rejected'

/**
 * 얼마나 기다리나. 조회(4~8초)보다 길다. 기기 저장이 끝난 뒤 배경으로 나가는 요청이라 사용자를 기다리게 하지 않는다.
 * 짧게 끊으면 느린 망에서 멀쩡한 전송이 실패로 적힌다.
 */
const TIMEOUT_MS = 10_000

/**
 * 보내 본 결과. `'no-response'` 와 `'rejected'` 를 합치지 않는다. 합치면 오프라인이 서버 거절과 같아져 네트워크가 없는
 * 동안 시도 횟수가 다 타 버린다.
 */
export type SendResult =
  | { outcome: 'sent' }
  | { outcome: 'no-response' }
  | { outcome: 'rejected'; status: number }

/**
 * 시간 안에 받은 응답을 `read` 로 읽은 값. 연결이 안 됐거나 시간이 지나면 `null`. 본문을 읽는 시간도 그 시간에 든다.
 *
 * @param read 응답을 읽는 일. `signal` 이 끊겼으면 시간이 지난 것
 * @param alreadyAdmitted 부르는 쪽이 대기실을 이미 기다렸는가. 참이면 여기서 기다리지 않음
 */
async function request<T>(
  path: string,
  init: RequestInit,
  timeoutMs: number,
  read: (response: Response, signal: AbortSignal) => Promise<T>,
  alreadyAdmitted = false,
): Promise<T | null> {
  if (!alreadyAdmitted) await whenAdmitted()
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const response = await fetch(`${API_BASE_URL}${path}`, { ...init, signal: controller.signal })
    reportSessionRejection(init, response.status)
    return await read(response, controller.signal)
  } catch {
    // 연결이 안 됐거나 상한에 걸려 끊겼다. 서버가 답한 적이 없으므로 요청을 탓할 근거가 없다.
    return null
  } finally {
    clearTimeout(timer)
  }
}

/** 본문까지 읽은 응답. 본문이 JSON 이 아니면 `body` 가 `null` 이다. */
export type JsonCallResult =
  | { outcome: 'no-response' }
  | { outcome: 'answered'; ok: boolean; status: number; headers: Headers; body: unknown }

/**
 * 답의 본문이 필요한 호출. 응답을 못 받은 것과 받은 것을 가르고, 받았으면 본문을 JSON 으로 읽는다.
 *
 * @param timeoutMs 응답을 기다리는 밀리초. 앱 박스 nginx 가 그 경로를 읽는 시간보다 짧아야 늘린 만큼 기다린다
 * @param alreadyAdmitted 부르는 쪽이 대기실을 이미 기다렸는가. 손으로 적는 저장이 참으로 줌. 그 저장은 기기의 트랜잭션을 연 채로
 *   보내서, 여기서 대기실을 기다리면 들일 때까지 다른 기록 쓰기가 모두 멈춤
 */
export async function jsonCall(
  path: string,
  init: RequestInit,
  timeoutMs: number = TIMEOUT_MS,
  alreadyAdmitted = false,
): Promise<JsonCallResult> {
  const answered = await request<JsonCallResult>(
    path,
    init,
    timeoutMs,
    async (response, signal) => {
      let body: unknown = null
      try {
        body = await response.json()
      } catch (error) {
        // 시간이 지나 끊긴 읽기는 답을 못 받은 것이다. 그 밖은 빈 본문(204)이거나 JSON 이 아니라 상태 코드로만 가린다.
        if (signal.aborted) throw error
      }
      return { outcome: 'answered', ok: response.ok, status: response.status, headers: response.headers, body }
    },
    alreadyAdmitted,
  )
  return answered ?? { outcome: 'no-response' }
}

/** 응답을 못 받았는지 받았는지만 가려 돌려준다. 본문은 안 본다. */
export async function writeCall(path: string, init: RequestInit): Promise<SendResult> {
  const response = await request(path, init, TIMEOUT_MS, async (answered) => answered)
  if (response === null) return { outcome: 'no-response' }
  if (response.ok) return { outcome: 'sent' }
  return { outcome: 'rejected', status: response.status }
}

/** 한 건을 JSON 으로 올린다. */
export function postRecord(headers: Record<string, string>, path: string, body: unknown): Promise<SendResult> {
  return writeCall(path, {
    method: 'POST',
    headers: { ...headers, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
}
