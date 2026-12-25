'use client'

import { usePathname } from 'next/navigation'
import { useEffect, useRef } from 'react'

/** 뒤로 가기로 닫을 페이지가 더한 방문 기록 칸의 표시. 값은 겹쳐 연 페이지 가운데 몇 번째 것인지다 */
const MARK = 'mapleClosablePage'

/** 걷는 뒤로 가기가 끝나기를 기다리는 일. `null` 이 아니면 걷는 중 */
let pending: (() => void)[] | null = null

/** 지금 칸까지 겹쳐 연 페이지 수. 페이지를 열기 전의 칸은 0 */
function pageEntryCount(): number {
  return Number((window.history.state as Record<string, unknown> | null)?.[MARK] ?? 0)
}

function onPageEntry(): boolean {
  return pageEntryCount() > 0
}

function addPageEntry(): void {
  // Next 의 라우터 상태를 그대로 옮겨 적는다. 없으면 이 칸으로 돌아올 때 Next 가 페이지를 새로 읽는다.
  window.history.pushState({ ...(window.history.state as object | null), [MARK]: pageEntryCount() + 1 }, '')
}

/**
 * 마지막으로 받은 함수를 드는 훅. 뒤로 가기가 오면 Next 의 라우터가 먼저 그 자리에서 다시 그린다. 그때 `popstate` 듣기를 풀고 새로 걸면 새
 * 듣기는 그 뒤로 가기를 받지 못한다. 그래서 듣기는 두고 부를 함수만 바꾼다.
 */
function useLatest<T>(value: T) {
  const latest = useRef(value)
  useEffect(() => {
    latest.current = value
  })
  return latest
}

/**
 * 좁은 폭에서 연 페이지를 휴대폰의 뒤로 가기로 닫게 하는 훅. 켜진 동안 방문 기록을 하나 더하고, 뒤로 가기로 그 칸을 떠나면 `onBack` 을
 * 부른다. 닫는 쪽은 `releasePageEntry` 로 더한 칸을 걷는다.
 *
 * 주소를 바꾸면 Next 가 지금 칸의 상태를 새로 써서 표시가 지워진다. 그래서 주소가 바뀔 때마다 표시를 보고 없으면 다시 더한다.
 *
 * @param enabled 페이지를 연 때의 구간이 좁음인가
 * @example useBackClosesPage(useFrame() === 'phone', onClose)
 */
export function useBackClosesPage(enabled: boolean, onBack: () => void): void {
  const pathname = usePathname()
  const latest = useLatest(onBack)

  useEffect(() => {
    if (!enabled) return
    restorePageEntry()
    const onPop = () => {
      if (pending === null && !onPageEntry()) latest.current()
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [enabled, latest, pathname])
}

/**
 * 더한 방문 기록 칸이 없으면 더하는 함수. 닫기 전에 물을 것이 있는 페이지는 뒤로 가기로 걷힌 칸을 묻는 동안 다시 더한다. 그래야 묻는 창을
 * 닫고 페이지에 남았을 때 다음 뒤로 가기가 다시 페이지를 닫는다.
 */
export function restorePageEntry(): void {
  if (!onPageEntry()) addPageEntry()
}

/**
 * 좁은 폭에서 겹쳐 연 페이지들을 휴대폰의 뒤로 가기로 하나씩 닫게 하는 훅. 연 페이지마다 방문 기록을 하나씩 두고, 수가 줄면 그만큼 걷는다.
 * 그래서 닫는 쪽은 연 것만 비우면 된다. 뒤로 가기로 칸을 떠나면 남은 페이지 수를 `onBack` 에 넘긴다.
 *
 * 뒤로 가기에 닫힌 뒤 칸을 다시 더하지 않는다. 누르지 않고 더한 칸은 Chrome 이 건너뛰어, 다음 뒤로 가기가 사이트의 앞 페이지로 나간다.
 *
 * 다른 페이지 위에 열면 그 칸 위에 더하고, 뒤로 가기가 이 훅이 연 것부터 닫는다.
 *
 * @param count 지금 겹쳐 연 페이지 수
 * @example useBackClosesPages(listOpen ? (detailOpen ? 2 : 1) : 0, (left) => closeDownTo(left))
 */
export function useBackClosesPages(count: number, onBack: (left: number) => void): void {
  const held = useRef(0)
  /** 처음 연 때의 칸까지 이미 겹쳐 있던 페이지 수 */
  const below = useRef(0)
  const latest = useLatest(onBack)

  useEffect(() => {
    const before = held.current
    // 연 적이 없으면 건드리지 않는다. 페이지를 연 채 링크로 떠났다가 뒤로 온 칸이면, 걷는 것이 저절로 한 번 더 뒤로 간다.
    if (count === 0 && before === 0) return
    held.current = count
    afterPageEntryReleased(() => {
      if (before === 0) below.current = pageEntryCount()
      matchPageEntries(below.current + count, before - count)
    })
  }, [count])

  useEffect(() => {
    if (count === 0) return
    const onPop = () => {
      const left = pageEntryCount() - below.current
      if (pending === null && left < count) latest.current(Math.max(0, left))
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [count, latest])
}

/**
 * 방문 기록 칸을 `count` 에 맞춰 더하거나 걷는 함수
 *
 * @param closed 이번에 닫은 페이지 수. 이보다 많이 걷지 않는다. 위에 다른 페이지가 열려 있으면 그 칸은 남긴다
 */
function matchPageEntries(count: number, closed: number): void {
  const extra = Math.min(pageEntryCount() - count, closed)
  if (extra > 0) goBackPageEntries(extra)
  if (closed >= 0) return
  for (let missing = count - pageEntryCount(); missing > 0; missing -= 1) addPageEntry()
}

/** 페이지를 닫을 때 더한 방문 기록 칸을 걷는 함수. 그 칸에 있지 않으면 아무것도 하지 않는다 */
export function releasePageEntry(): void {
  if (pending === null && onPageEntry()) goBackPageEntries(1)
}

function goBackPageEntries(entries: number): void {
  const waiting: (() => void)[] = []
  pending = waiting
  window.addEventListener(
    'popstate',
    () => {
      pending = null
      // 앞의 일이 또 걷기 시작하면 뒤의 일은 그것이 끝나기를 다시 기다린다.
      for (const run of waiting) afterPageEntryReleased(run)
    },
    { once: true },
  )
  window.history.go(-entries)
}

/**
 * 페이지를 닫은 뒤 열기 전에 보던 위치로 굴리는 함수. 닫은 뒤의 화면을 그린 다음에 굴려야 그 높이까지 간다.
 *
 * 뒤로 가기가 끝나면 브라우저도 그 칸의 스크롤 위치로 되돌린다. 그래서 더한 칸을 걷는 중이면 걷은 뒤에 한 번 더 굴린다.
 *
 * @param top 열기 전의 스크롤 위치
 * @example scrollBackTo(listScroll.current)
 */
export function scrollBackTo(top: number): void {
  const scroll = () => window.scrollTo(0, top)
  requestAnimationFrame(() => {
    scroll()
    pending?.push(() => requestAnimationFrame(scroll))
  })
}

/**
 * 더한 칸을 걷는 중이면 걷은 뒤에, 아니면 곧바로 `run` 을 부르는 함수. 걷는 뒤로 가기는 늦게 끝나서, 그 사이에 바꾼 주소를 되돌린다.
 *
 * @example afterPageEntryReleased(() => router.replace('/today'))
 */
export function afterPageEntryReleased(run: () => void): void {
  if (pending === null) run()
  else pending.push(run)
}
