/**
 * 휴대폰의 처음 동기화를 기다리는지 묻는 서버 경로. 웹이 캐릭터 설정을 세우기 전에 묻는다.
 */
import { API_BASE_URL } from './base-url'
import { whenAdmitted } from './admission'
import { reportSessionRejection } from './session-rejected'

/** 묻는 데 쓰는 시간. 묻는 동안 웹은 창을 세우지 않아, 길면 빈 페이지가 그만큼 남는다. */
export const FIRST_SYNC_TIMEOUT_MS = 5_000

/**
 * 그 신원의 넥슨 계정이 휴대폰의 처음 동기화를 기다리는지. **못 받으면 던진다.** 부르는 쪽이 캐릭터 설정으로 넘어갈지를 정한다.
 *
 * @param headers 메인 신원의 헤더
 */
export async function fetchFirstSyncWaiting(headers: Record<string, string>): Promise<boolean> {
  await whenAdmitted()
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), FIRST_SYNC_TIMEOUT_MS)
  try {
    const response = await fetch(`${API_BASE_URL}/me/first-sync`, { headers, signal: controller.signal })
    reportSessionRejection({ headers }, response.status)
    if (response.status !== 200) throw new Error(`처음 동기화 기다림을 묻지 못했다: ${response.status}`)
    const body = (await response.json()) as { waiting?: unknown } | null
    if (typeof body?.waiting !== 'boolean') throw new Error('처음 동기화 기다림의 답이 참 거짓이 아니다')
    return body.waiting
  } finally {
    clearTimeout(timer)
  }
}
