/**
 * 사용 로그 묶음을 우리 서버로 보내는 창구.
 */
import type { UsageEventBatch } from '../types/usage-event'
import { writeCall, type SendResult } from './write'

/** 브라우저가 `keepalive` 요청에 받는 본문의 상한. 넘으면 요청을 내지도 않고 거절한다 */
const KEEPALIVE_MAX_BYTES = 64 * 1024

/**
 * 묶음을 보내는 함수. 웹은 탭을 닫을 때도 보내는데, 닫히는 페이지의 보통 요청은 브라우저가 끊는다. 그래서 상한 아래의 묶음은
 * `keepalive` 로 보낸다. 앱의 `fetch` 는 이 값을 무시한다.
 */
export function sendUsageEvents(headers: Record<string, string>, batch: UsageEventBatch): Promise<SendResult> {
  const body = JSON.stringify(batch)
  return writeCall('/usage-events', {
    method: 'POST',
    headers: { ...headers, 'content-type': 'application/json' },
    body,
    keepalive: new TextEncoder().encode(body).length < KEEPALIVE_MAX_BYTES,
  })
}
