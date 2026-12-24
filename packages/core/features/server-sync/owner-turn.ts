/** 받은 기록을 넣는 일과 로그인한 사람을 바꾸는 일이 겹치지 않게 하는 차례. 겹치면 앞 사람의 기록이 새 사람의 기기에 남는다. */
let turn = 0
let last: Promise<unknown> = Promise.resolve()

function next<T>(work: () => Promise<T>): Promise<T> {
  const run = last.then(work)
  last = run.catch(() => undefined)
  return run
}

/** 지금 로그인한 사람의 차례 번호. 사람을 바꿀 때마다 오른다. */
export const ownerTurn = (): number => turn

/**
 * 받은 기록을 넣는다. 받기를 시작한 뒤에 로그인한 사람이 바뀌었으면 넣지 않고 던진다.
 *
 * @param started 받기를 시작할 때의 `ownerTurn()`
 */
export function writeForOwner<T>(started: number, write: () => Promise<T>): Promise<T> {
  return next(() => {
    if (started !== turn) throw new Error('받는 사이에 로그인한 사람이 바뀌었다')
    return write()
  })
}

/** 로그인한 사람을 바꾼다. 넣는 중인 기록을 다 넣기를 기다린다. */
export function changeOwner<T>(change: () => Promise<T>): Promise<T> {
  return next(() => {
    turn += 1
    return change()
  })
}
