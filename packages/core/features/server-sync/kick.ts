/**
 * 동기화를 깨운다. 앱이 준비를 마치면 부른다.
 *
 * 한 번에 하나만 돈다. 도는 중에 다시 깨우면 끝난 뒤 한 번 더 돈다. 두 동기화가 겹치면 같은 줄을 두 번 보내고, 받은 줄을 넣는 사이에
 * 다른 받기가 번호를 앞질러 적는다.
 */
import { resumeFirstSyncLock } from './first-sync-lock'
import { runServerSync } from './run'

let running: Promise<void> | null = null
/** 마지막 회차가 시작한 시각 */
let startedAt = -Infinity
let again = false
/** 멈춰 둔 수. 0 보다 크면 깨워도 돌지 않고, 모두 풀릴 때 한 번 돈다 */
let holds = 0
/** 깨운 뒤 아직 시작하지 않은 회차를 기다리는 깨우기. 다음 회차가 끝나면 풀린다 */
let waiting: (() => void)[] = []
/** 회차가 시작하거나 동기화를 멈춘 횟수 */
let starts = 0

function start(): void {
  starts += 1
  running = (async () => {
    while (again && holds === 0) {
      again = false
      const served = waiting
      waiting = []
      startedAt = Date.now()
      await runServerSync()
      for (const resolve of served) resolve()
    }
  })().finally(() => {
    running = null
    // 회차가 끝나 가는 사이에 깨운 것은 돌던 회차가 받지 못했다. 여기서 다시 시작하지 않으면 그 깨우기는 영영 돌지 않는다.
    if (again && holds === 0) start()
  })
}

/**
 * 결과를 기다리지 않는다. 돌려받은 약속은 깨운 뒤에 시작한 회차가 끝나면 풀린다. 도는 회차는 깨우기 전의 대기 표를 읽었을 수 있다.
 * 로그아웃과 테스트가 기다린다.
 */
export function kickServerSync(): Promise<void> {
  const done = new Promise<void>((resolve) => waiting.push(resolve))
  again = true
  if (running === null && holds === 0) start()
  return done
}

/**
 * 동기화의 움직임. 회차가 돌거나 멈춰 둔 동안은 `busy` 이고, 회차가 시작하거나 동기화를 멈출 때마다 `starts` 가 오른다.
 *
 * 손으로 적는 저장이 서버 답을 기다리는 사이에 동기화가 돌았는지 본다. 그 사이의 받기는 저장 전의 서버 값을 들고 온다.
 *
 * @example const before = serverSyncActivity()
 */
export function serverSyncActivity(): { busy: boolean; starts: number } {
  return { busy: running !== null || holds > 0, starts }
}

/** 동기화가 도는 중이거나 시작한 지 `ms` 가 안 됐는지. 잇달아 깨우는 쪽이 모을지 정할 때 본다. */
export function isServerSyncRecent(ms: number): boolean {
  return running !== null || Date.now() - startedAt < ms
}

/**
 * 처음 동기화 잠금 패널의 `다시 시도`. 못 함을 걷고 동기화를 깨운다. 동기화가 시작하기까지 계정 알리기를 기다리므로, 걷지 않으면
 * 그동안 눌러도 아무 일이 없는 것처럼 보인다.
 */
export function retryFirstServerSync(): Promise<void> {
  resumeFirstSyncLock()
  return kickServerSync()
}

/**
 * 동기화를 멈추는 함수. 도는 동기화가 끝나기를 기다린 뒤 멈춘다. 멈춘 동안 깨운 동기화는 돌려받은 함수로 풀 때 한 번 돈다.
 *
 * 동기화 안에서 부르면 자기가 끝나기를 기다려 돌아오지 않는다. 서버와 기기의 기록을 함께 지우는 일처럼 동기화 밖의 일만 부른다.
 *
 * @example const release = await holdServerSync()
 */
export async function holdServerSync(): Promise<() => void> {
  while (running !== null) await running
  holds += 1
  starts += 1
  let released = false
  return () => {
    if (released) return
    released = true
    holds -= 1
    if (holds === 0 && again && running === null) start()
  }
}
