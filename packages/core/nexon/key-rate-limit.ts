/**
 * 넥슨을 부르는 길마다 1초에 내보내는 요청 수의 상한. 사용자 키로 넥슨을 직접 부르는 길과, 로그인 사용자를 위해 서버가 대신 부르는
 * 길(대리 경로) 둘이다.
 *
 * 사용자 키: 앱은 429 를 키 문제로 보고 그 키와 그 계정의 추적 캐릭터를 지운다. 그래서 서비스 단계 키가 한도(초당 500건)에 닿으면
 * 멀쩡한 키를 잃는다. 이 상한이 그 전제를 지킨다.
 *
 * 대리 경로: 앱 박스 nginx 가 IP 마다 초당 10건(몰림 20건)까지 받고, 프렌즈 조회 · 공지 · 사용 로그가 같은 몫을 쓴다. 넘으면 nginx 가
 * 코드 없는 503 을 줘 못 닿은 것이 된다.
 *
 * 번들 개발자 키는 대상이 아니다. 모든 사용자가 함께 쓰는 키라 기기 하나의 상한으로는 지킬 수 없다.
 */

/** 키 하나가 1초에 내보내는 요청 수. 같은 키를 기기 여럿에서 써도 서비스 단계 한도에 닿지 않는 값이다. */
export const KEY_REQUESTS_PER_SECOND = 50

/** 대리 경로로 1초에 보내는 요청 수. 프렌즈 조회(1초에 7건까지)와 겹쳐도 nginx 의 몰림 몫 안에 든다. */
export const SERVER_PROXY_REQUESTS_PER_SECOND = 5

const WINDOW_MS = 1_000

/** 길마다 마지막 상한 건수만큼이 나간(또는 나갈) 시각. 늘 오름차순이다. */
const startsByLane = new Map<string, number[]>()

/**
 * 이 길로 요청 하나를 내보내도 될 때 풀리는 약속. 앞선 요청과 합쳐 어느 1초에도 상한을 넘지 않는 가장 이른 때다.
 *
 * 나갈 시각을 부르는 순간에 정해 둔다. 기다린 뒤에 세면 함께 기다리던 요청이 한꺼번에 풀려 상한을 넘는다.
 */
function waitForSlot(lane: string, perSecond: number): Promise<void> {
  const now = Date.now()
  const starts = startsByLane.get(lane) ?? []
  const oldest = starts.length >= perSecond ? starts[starts.length - perSecond] : undefined
  const at = oldest === undefined ? now : Math.max(now, oldest + WINDOW_MS)
  starts.push(at)
  if (starts.length > perSecond) starts.splice(0, starts.length - perSecond)
  startsByLane.set(lane, starts)

  const wait = at - now
  return wait <= 0 ? Promise.resolve() : new Promise((resolve) => setTimeout(resolve, wait))
}

/** 이 사용자 키로 요청 하나를 내보내도 될 때 풀리는 약속. */
export function waitForKeySlot(apiKey: string): Promise<void> {
  return waitForSlot(`key:${apiKey}`, KEY_REQUESTS_PER_SECOND)
}

/** 대리 경로로 요청 하나를 보내도 될 때 풀리는 약속. 세션이 바뀌어도 같은 기기의 IP 라 길 하나를 함께 쓴다. */
export function waitForServerProxySlot(): Promise<void> {
  return waitForSlot('server-proxy', SERVER_PROXY_REQUESTS_PER_SECOND)
}

/** 테스트가 길마다 센 시각을 비운다. */
export function resetKeySlotsForTest(): void {
  startsByLane.clear()
}
