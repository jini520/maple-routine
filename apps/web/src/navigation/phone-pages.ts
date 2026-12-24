'use client'

import { useLayoutEffect, useRef, useState } from 'react'

import { useBackClosesPages } from './back-closes-page'

/**
 * 겹쳐 연 창이 좁은 폭에서 페이지로 서는 동안의 방문 기록과 스크롤. 열면 맨 위에서 보이고, 닫으면 열기 전에 보던 위치로 돌아간다.
 *
 * 한 번이라도 페이지로 섰으면 폰을 가로로 돌려 중간 폭의 창이 되어도 모두 닫을 때까지 이어진다. 뒤로 가기가 그 창을 닫고, 더한 방문 기록이
 * 남지 않는다.
 *
 * @param opened 페이지로 서는 것 가운데 겹쳐 연 수
 * @param onBack 뒤로 가기로 닫힐 때 남은 수(페이지 + 그 위의 창)를 받는 함수
 * @param windows 페이지 위에 연 창의 수. 뒤로 가기가 페이지보다 먼저 닫고, 페이지가 뒤에 보여 스크롤은 그대로다
 * @returns `rememberScroll` 은 페이지를 열기 직전에, `scrollToTop` 은 페이지의 단계를 바꿀 때 부른다
 * @example const { rememberScroll } = usePhonePages(listOpen ? 1 : 0, phone, (left) => closeDownTo(left), stepOpen ? 1 : 0)
 */
export function usePhonePages(opened: number, phone: boolean, onBack: (left: number) => void, windows = 0) {
  const [paged, setPaged] = useState(false)
  if (phone && opened > 0 && !paged) setPaged(true)
  if (opened === 0 && paged) setPaged(false)
  const pages = paged ? opened : 0
  useBackClosesPages(pages === 0 ? 0 : pages + windows, onBack)

  /** 겹친 차례마다, 그 페이지를 열기 전의 스크롤 위치 */
  const scrolls = useRef<number[]>([])
  const shown = useRef(0)
  useLayoutEffect(() => {
    const before = shown.current
    shown.current = pages
    if (pages > before) window.scrollTo(0, 0)
    if (pages >= before) return
    // 뒤로 가기는 브라우저도 스크롤을 되돌린다. 그 뒤에 굴려야 열기 전의 위치가 남는다.
    const frame = requestAnimationFrame(() => window.scrollTo(0, scrolls.current[pages] ?? 0))
    return () => cancelAnimationFrame(frame)
  }, [pages])

  return {
    rememberScroll: () => {
      scrolls.current[opened] = window.scrollY
    },
    scrollToTop: () => {
      if (phone) window.scrollTo(0, 0)
    },
  }
}
