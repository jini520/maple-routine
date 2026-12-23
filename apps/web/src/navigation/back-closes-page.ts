'use client'

import { usePathname } from 'next/navigation'
import { useEffect } from 'react'

/** 뒤로 가기로 닫을 페이지가 더한 방문 기록 칸의 표시 */
const MARK = 'mapleClosablePage'

/** 걷는 뒤로 가기가 끝나기를 기다리는 일. `null` 이 아니면 걷는 중 */
let pending: (() => void)[] | null = null

function onPageEntry(): boolean {
  return (window.history.state as Record<string, unknown> | null)?.[MARK] === true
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

  useEffect(() => {
    if (!enabled) return
    restorePageEntry()
    const onPop = () => {
      if (pending === null && !onPageEntry()) onBack()
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [enabled, onBack, pathname])
}

/**
 * 더한 방문 기록 칸이 없으면 더하는 함수. 닫기 전에 물을 것이 있는 페이지는 뒤로 가기로 걷힌 칸을 묻는 동안 다시 더한다. 그래야 묻는 창을
 * 닫고 페이지에 남았을 때 다음 뒤로 가기가 다시 페이지를 닫는다.
 */
export function restorePageEntry(): void {
  // Next 의 라우터 상태를 그대로 옮겨 적는다. 없으면 이 칸으로 돌아올 때 Next 가 페이지를 새로 읽는다.
  if (!onPageEntry()) window.history.pushState({ ...(window.history.state as object | null), [MARK]: true }, '')
}

/** 페이지를 닫을 때 더한 방문 기록 칸을 걷는 함수. 그 칸에 있지 않으면 아무것도 하지 않는다 */
export function releasePageEntry(): void {
  if (pending !== null || !onPageEntry()) return
  const waiting: (() => void)[] = []
  pending = waiting
  window.addEventListener(
    'popstate',
    () => {
      pending = null
      for (const run of waiting) run()
    },
    { once: true },
  )
  window.history.back()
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
