'use client'

import { useCallback, useLayoutEffect, useRef, useState } from 'react'

import { useDemoSize } from './demo-stage'

/** 팝오버를 연 앵커와 연 순간의 자리 */
export interface PopoverAnchor<T extends HTMLElement> {
  readonly ref: React.RefObject<T | null>
  /** 열려 있으면 연 순간의 앵커 자리, 닫혀 있으면 `null` */
  readonly rect: DOMRect | null
  readonly toggle: () => void
  readonly close: () => void
}

/**
 * 누른 자리에 붙는 팝오버 하나를 여닫는 훅. 열 때 앵커의 자리를 재 둔다. 팝오버는 화면 기준으로 떠서 연 뒤에는 자리를 다시 재지 않는다.
 *
 * `opened` 는 누르지 않고 연 채로 그린다. 튜토리얼의 데모 화면이 준다. 데모의 메뉴는 닫히지 않으므로 화면 크기가 바뀌면 다시 잰다.
 *
 * 받은 묶음은 풀어서 쓴다. 묶음째 들고 `time.rect` 를 읽으면 린트가 렌더 중에 ref 를 읽는 것으로 본다.
 *
 * @example const { ref: timeRef, rect: timeRect, toggle: toggleTime, close: closeTime } = usePopoverAnchor<HTMLButtonElement>()
 */
export function usePopoverAnchor<T extends HTMLElement>(opened = false): PopoverAnchor<T> {
  const ref = useRef<T>(null)
  const [rect, setRect] = useState<DOMRect | null>(null)
  const close = useCallback(() => setRect(null), [])
  const toggle = useCallback(() => {
    setRect((open) => (open !== null ? null : (ref.current?.getBoundingClientRect() ?? null)))
  }, [])
  const demoSize = useDemoSize()
  useLayoutEffect(() => {
    if (!opened) return
    setRect(ref.current?.getBoundingClientRect() ?? null)
    return close
  }, [opened, demoSize, close])
  return { ref, rect, toggle, close }
}
