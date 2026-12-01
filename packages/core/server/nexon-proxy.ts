/**
 * 웹의 넥슨 로그인 사용자를 위해 우리 서버가 서버의 키로 넥슨을 대신 부르는 길(`POST /v1/nexon/request`).
 *
 * 웹 번들에는 개발자 키를 넣지 않는다. 누구나 개발자 도구로 번들을 열어 볼 수 있어서다. 서버는 정해 둔 캐릭터 · 유니온 경로만 부르고
 * 넥슨의 상태와 본문을 그대로 돌려준다. 우리 키가 거절되면 502 다. 판정은 넥슨을 직접 부를 때와 같이 `nexon/http.ts` 가 한다.
 *
 * GET 이 아니라 POST 인 것은 ocid 를 주소에 싣지 않으려는 것이다. 주소는 nginx 접근 기록에 남는다.
 */
import { API_BASE_URL } from './base-url'

/**
 * 경로 하나를 서버에 대신 부르게 하고 그 답을 그대로 돌려준다. 시간 제한은 부르는 쪽의 `signal` 이다.
 *
 * @example setNexonProxy(requestNexonViaServer)
 */
export function requestNexonViaServer(session: string, path: string, signal: AbortSignal): Promise<Response> {
  return fetch(`${API_BASE_URL}/nexon/request`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${session}`, 'content-type': 'application/json' },
    body: JSON.stringify({ path }),
    signal,
  })
}
