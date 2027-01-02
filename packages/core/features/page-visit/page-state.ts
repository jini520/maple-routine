/**
 * 페이지를 떠나면 처음 값으로 돌아가는 상태.
 *
 * 앱의 탭 화면은 떠나도 마운트돼 있어서 `useState` 로 든 값이 다음 방문까지 남는다. 내비게이터가 떠났다고 알리면
 * (`PageVisitBoundary`) 여기 훅들이 처음 값으로 돌린다. 처음 값 그대로인 것은 다시 그려지지 않는다. 화면을 다시 마운트하거나 통째로
 * 다시 그려 비우면 되풀이할수록 앱이 느려진다.
 *
 * 떠남을 알리는 감싸개가 없는 자리(하위 페이지 · 웹 · 컴포넌트 테스트)에서는 `useState` 와 똑같이 돈다.
 */
import { createContext, useCallback, useContext, useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react'

/** 탭 화면 하나의 떠남을 듣는 곳. 상태를 먼저 돌리고, 그것이 그려진 뒤에 떠날 때 부를 함수를 부른다. */
export interface PageVisitSource {
  onReset: (reset: () => void) => () => void
  onLeave: (leave: () => void) => () => void
}

/** 이 화면이 든 탭 화면의 떠남을 듣는 곳. 탭 화면 밖이면 `null` 이다. */
export const PageVisitContext = createContext<PageVisitSource | null>(null)

function createListeners(): { add: (listener: () => void) => () => void; call: () => void } {
  const listeners = new Set<() => void>()
  return {
    add: (listener) => {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
    call: () => listeners.forEach((listener) => listener()),
  }
}

/**
 * 탭 화면을 감싸는 쪽이 드는 떠남의 원천과, 떠났다고 알리는 함수.
 *
 * @example
 * const [page, leave] = usePageVisitSource()
 * return <PageVisitContext.Provider value={page}>{children}</PageVisitContext.Provider>
 */
export function usePageVisitSource(): [PageVisitSource, () => void] {
  const [resets] = useState(createListeners)
  const [leaves] = useState(createListeners)
  const [source] = useState<PageVisitSource>({ onReset: resets.add, onLeave: leaves.add })
  const [left, setLeft] = useState(0)
  // 처음 값으로 돌아간 화면이 나간 뒤다. 안쪽의 효과가 먼저 돌아서 저마다 돌아간 값을 든 함수를 부른다.
  useEffect(() => {
    if (left > 0) leaves.call()
  }, [left, leaves])

  const leave = useCallback(() => {
    resets.call()
    setLeft((count) => count + 1)
  }, [resets])
  return [source, leave]
}

/**
 * 페이지를 떠나면 처음 값으로 돌아가는 `useState`. 처음 값이 함수면 떠날 때마다 다시 부른다.
 *
 * @example const [tab, setTab] = usePageState<InventoryTab>('all')
 */
export function usePageState<T>(initial: T | (() => T)): [T, Dispatch<SetStateAction<T>>] {
  const page = useContext(PageVisitContext)
  const [value, setValue] = useState(initial)
  const latest = useRef(initial)
  useEffect(() => {
    latest.current = initial
  })
  useEffect(() => page?.onReset(() => setValue(latest.current)), [page])
  return [value, setValue]
}

/**
 * 페이지를 떠날 때 부르는 훅. 화면 밖 스토어에 든 값과 스크롤을 처음으로 돌리는 데 쓴다. 층이 빠져 언마운트될 때도 부른다.
 *
 * @param onLeave 부를 함수. `usePageState` 의 값이 처음으로 돌아간 렌더의 것을 부른다
 * @example usePageLeave(resetPartyFilter)
 */
export function usePageLeave(onLeave: () => void): void {
  const page = useContext(PageVisitContext)
  const latest = useRef(onLeave)
  useEffect(() => {
    latest.current = onLeave
  })
  useEffect(() => page?.onLeave(() => latest.current()), [page])
  useEffect(() => () => latest.current(), [])
}

/**
 * 이 탭 화면을 떠난 횟수를 내는 훅. 마운트할 때 한 번 읽는 저장된 값을 떠날 때마다 다시 읽게 하는 의존성이다. 쓰는 부품은 떠날
 * 때마다 다시 그려진다.
 *
 * @example
 * const visit = usePageVisit()
 * useEffect(() => void loadCumulativeStart().then(setStart), [visit])
 */
export function usePageVisit(): number {
  const page = useContext(PageVisitContext)
  const [visit, setVisit] = useState(0)
  useEffect(() => page?.onReset(() => setVisit((count) => count + 1)), [page])
  return visit
}
