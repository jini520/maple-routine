/**
 * 지금 보이는 화면의 종류. 서버에서 받는 때가 종류마다 다르다.
 *
 * - `record` 기록을 적는 화면. 보이는 동안 서버에 바뀐 것이 있는지 묻는다
 * - `view` 내 기록을 보기만 하는 화면(홈 · 통계)
 * - `other` 기록과 상관없는 화면(공지 · 시세 · 계산기 · 기기 설정). 스케줄 회차와 기록 받기, 대기실 묻기를 돌리지 않는다
 * - `entry` 로그인 · 온보딩 · 캐릭터 설정. 이 구분 밖이라 종류가 없을 때처럼 받는다
 *
 * 화면이 없을 때(잠금 화면, 내비게이션이 서기 전)는 `null` 이다. 앱은 내비게이션 상태가 바뀔 때, 웹은 주소가 바뀔 때 넣는다.
 */
export type ScreenKind = 'record' | 'view' | 'other' | 'entry'

let current: ScreenKind | null = null
const listeners = new Set<(kind: ScreenKind | null) => void>()

export function currentScreenKind(): ScreenKind | null {
  return current
}

/** 같은 종류로 다시 넣으면 듣는 쪽을 부르지 않는다. 기록 화면끼리 옮겨 갈 때 묻는 타이머가 다시 시작하지 않는다. */
export function setScreenKind(kind: ScreenKind | null): void {
  if (kind === current) return
  current = kind
  for (const listener of [...listeners]) listener(kind)
}

/** @returns 떼는 함수 */
export function subscribeScreenKind(listener: (kind: ScreenKind | null) => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/**
 * 기록과 상관없는 화면이 아니면 바로 부르고, 그 화면이면 다른 종류의 화면으로 옮겨 갈 때 한 번 부른다. 웹이 그 종류의 페이지로 바로
 * 열렸을 때 켤 때의 동기화를 미루는 데 쓴다.
 *
 * @returns 아직 부르지 않았으면 그만두는 함수
 * @example whenOffOtherScreen(() => void kickServerSync())
 */
export function whenOffOtherScreen(run: () => void): () => void {
  if (current !== 'other') {
    run()
    return () => undefined
  }
  const stop = subscribeScreenKind((kind) => {
    if (kind === 'other' || kind === null) return
    stop()
    run()
  })
  return stop
}
