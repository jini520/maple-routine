/**
 * 서버가 들일 때까지 우리 서버로 가는 요청을 멈추는 곳. 대기실(`features/server-waiting-room`)이 멈추고 들인다.
 *
 * 이 폴더의 호출은 시간 제한 타이머를 켜기 전에 `whenAdmitted()` 를 기다린다. 먼저 켜면 대기실에서 기다리는 동안 시간 제한에 걸려
 * 그 요청이 실패로 적힌다. 점검 확인 · 대기실 묻기 · 공지 한 건만 기다리지 않는다(`__tests__/admission-policy.test.ts`). 손으로 적는
 * 저장은 기기의 트랜잭션을 열기 전에 실행기(`features/manual-save/run.ts`)가 기다리고, 보낼 때는 기다리지 않는다.
 */

let held: { promise: Promise<void>; release: () => void } | null = null

/**
 * 들였으면 바로, 멈춘 동안이면 들일 때 끝나는 약속.
 *
 * @example await whenAdmitted()
 */
export function whenAdmitted(): Promise<void> {
  return held?.promise ?? Promise.resolve()
}

/** 서버 호출을 멈춘다. 이미 멈췄으면 그대로 둔다 */
export function holdServerCalls(): void {
  if (held !== null) return
  let release: () => void = () => undefined
  const promise = new Promise<void>((resolve) => (release = resolve))
  held = { promise, release }
}

/** 멈춘 호출을 보낸다 */
export function admitServerCalls(): void {
  held?.release()
  held = null
}
