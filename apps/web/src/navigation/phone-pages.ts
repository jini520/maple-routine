'use client'

import { useLayoutEffect, useRef, useState } from 'react'

import { scrollBackTo, useBackClosesPages } from './back-closes-page'

/** 연 것이 좁은 폭에서 한 번이라도 섰는지. 폰을 가로로 돌려 중간 폭이 되어도 닫을 때까지 참이다 */
function useStoodOnPhone(opened: boolean, phone: boolean): boolean {
  const [stood, setStood] = useState(false)
  if (phone && opened && !stood) setStood(true)
  if (!opened && stood) setStood(false)
  return stood && opened
}

/**
 * 좁은 폭에서도 가운데 창으로 뜨는 창을 휴대폰의 뒤로 가기로 닫게 하는 훅. 뒤로 가기가 창만 닫고 페이지에 남는다. 중간 · 넓은 폭에서 연
 * 창은 방문 기록을 더하지 않는다.
 *
 * @example useBackClosesWindow(recordWindow !== null, useFrame() === 'phone', close)
 */
export function useBackClosesWindow(opened: boolean, phone: boolean, onBack: () => void): void {
  useBackClosesPages(useStoodOnPhone(opened, phone) ? 1 : 0, onBack)
}

/**
 * 겹쳐 연 창이 좁은 폭에서 페이지로 서는 동안의 방문 기록과 스크롤. 열면 맨 위에서 보이고, 닫으면 열기 전에 보던 위치로 돌아간다.
 *
 * 한 번이라도 페이지로 섰으면 폰을 가로로 돌려 중간 폭의 창이 되어도 모두 닫을 때까지 방문 기록이 이어진다. 뒤로 가기가 그 창을 닫고, 더한
 * 방문 기록이 남지 않는다. 스크롤은 창이 되는 때에 열기 전의 위치로 돌아가 뒤의 페이지가 보던 자리에 선다.
 *
 * @param opened 페이지로 서는 것 가운데 겹쳐 연 수
 * @param onBack 뒤로 가기로 닫힐 때 남은 수(페이지 + 그 위의 창)를 받는 함수
 * @param windows 페이지 위에 연 창의 수. 뒤로 가기가 페이지보다 먼저 닫고, 페이지가 뒤에 보여 스크롤은 그대로다
 * @returns `rememberScroll` 은 페이지를 열기 직전에, `scrollToTop` 은 페이지의 단계를 바꿀 때 부른다. 연 채 주소가 바뀌면
 *   `forgetScroll` 을 불러, 닫을 때 옮긴 페이지의 맨 위에 서게 한다
 * @example const { rememberScroll } = usePhonePages(listOpen ? 1 : 0, phone, (left) => closeDownTo(left), stepOpen ? 1 : 0)
 */
export function usePhonePages(opened: number, phone: boolean, onBack: (left: number) => void, windows = 0) {
  const paged = useStoodOnPhone(opened > 0, phone)
  useBackClosesPages(paged ? opened + windows : 0, onBack)
  /** 지금 페이지로 서 있는 수. 중간 폭의 창은 뒤의 페이지가 보여 세지 않는다 */
  const pages = phone ? opened : 0

  /** 겹친 차례마다, 그 페이지를 열기 전의 스크롤 위치 */
  const scrolls = useRef<number[]>([])
  const shown = useRef(0)
  useLayoutEffect(() => {
    const before = shown.current
    shown.current = pages
    if (pages > before) window.scrollTo(0, 0)
    if (pages < before) scrollBackTo(scrolls.current[pages] ?? 0)
  }, [pages])

  /** 좁은 폭에서 열렸다가 넓어져 창으로 서 있는가 */
  const framed = paged && !phone
  const wasFramed = useRef(false)
  useLayoutEffect(() => {
    const before = wasFramed.current
    wasFramed.current = framed
    // 더한 칸을 걷으면 브라우저가 열기 전의 스크롤 위치로 되돌린다. 창 뒤에서 굴린 페이지를 보던 자리에 둔다.
    if (before && !framed && !phone) scrollBackTo(window.scrollY)
  }, [framed, phone])

  return {
    rememberScroll: () => {
      scrolls.current[opened] = window.scrollY
    },
    forgetScroll: () => {
      scrolls.current = []
    },
    scrollToTop: () => {
      if (phone) window.scrollTo(0, 0)
    },
  }
}
