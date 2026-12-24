/**
 * 서버가 바쁜지 묻는 조회(`GET /v1/waiting-room`). 서버가 차례를 세우면 번호와 앞 기기 수를 받는다.
 *
 * 답은 셋이다. 계약을 다 지킨 답만 들임 · 기다림으로 읽는다. 칸이 빠진 답을 기다림으로 읽으면 건너뛸 수 없는 대기실이 빈 값으로
 * 선다. 이 호출은 `whenAdmitted()` 를 기다리지 않는다. 들이기를 정하는 호출이라, 기다리면 대기실이 자기 답을 기다려 풀리지 않는다.
 */
import { API_BASE_URL } from './base-url'

/** 얼마나 기다리나. 켤 때와 돌아올 때 묻는 값이라 점검 확인과 같이 짧게 둔다. */
const TIMEOUT_MS = 4_000

export type WaitingRoomAnswer =
  | { state: 'open' }
  | {
      state: 'wait'
      ticket: string
      /** 이 번호 앞에서 기다리는 기기 수 */
      ahead: number
      etaSeconds: number
      /** 다음에 물을 초 */
      pollSeconds: number
    }
  | { state: 'unknown' }

const UNKNOWN: WaitingRoomAnswer = { state: 'unknown' }

function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
}

function answerOf(body: unknown): WaitingRoomAnswer {
  if (typeof body !== 'object' || body === null) return UNKNOWN
  const one = body as Record<string, unknown>
  if (one.open === true) return { state: 'open' }
  if (one.open !== false) return UNKNOWN
  const { ticket, ahead, etaSeconds, pollSeconds } = one
  if (typeof ticket !== 'string' || ticket === '' || !isCount(ahead) || !isCount(etaSeconds)) return UNKNOWN
  // 0 초마다 물으면 기기마다 끝없이 묻는다.
  if (!isCount(pollSeconds) || pollSeconds === 0) return UNKNOWN
  return { state: 'wait', ticket, ahead, etaSeconds, pollSeconds }
}

/**
 * 던지지 않는다. 응답이 없거나 계약을 어기면 `unknown`.
 *
 * @param ticket 앞서 받은 번호. 처음이면 `null`
 */
export async function fetchWaitingRoom(ticket: string | null): Promise<WaitingRoomAnswer> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
  const query = ticket === null ? '' : `?ticket=${encodeURIComponent(ticket)}`

  try {
    // 머리를 실으면 웹에서 브라우저가 사전 요청을 먼저 보낸다. 캐시는 응답의 `no-store` 가 막는다.
    const response = await fetch(`${API_BASE_URL}/waiting-room${query}`, { signal: controller.signal })
    // 404 는 대기실을 모르는 서버, 503 은 점검이나 nginx 의 속도 제한이다.
    if (response.status !== 200) return UNKNOWN
    return answerOf((await response.json()) as unknown)
  } catch {
    return UNKNOWN
  } finally {
    clearTimeout(timer)
  }
}
