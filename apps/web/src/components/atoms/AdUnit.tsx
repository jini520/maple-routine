'use client'

import { useEffect, useRef } from 'react'

declare global {
  interface Window {
    /** Google 광고 스크립트가 읽는 요청 줄. 스크립트가 아직 안 왔으면 배열에 쌓였다가 스크립트가 오면 처리된다 */
    adsbygoogle?: object[]
  }
}

/**
 * AdSense 광고 단위 하나. 크기를 못박은 디스플레이 광고이고, 붙을 때 광고를 한 번 요청한다. 광고가 채워지지 않아도 자리는 그대로 둔다.
 *
 * @example <AdUnit client={client} slot={slot} width={970} height={90} test={false} />
 */
export function AdUnit({
  client,
  slot,
  width,
  height,
  test,
}: {
  readonly client: string
  readonly slot: string
  readonly width: number
  readonly height: number
  /** 테스트 광고만 받는가 */
  readonly test: boolean
}) {
  const requested = useRef(false)

  // 개발 서버의 StrictMode 는 효과를 두 번 돌린다. 두 번 요청하면 두 번째 요청이 채울 자리가 없어 오류를 남긴다.
  useEffect(() => {
    if (requested.current) return
    requested.current = true
    // 스크립트가 이미 실렸으면 요청이 그 자리에서 처리되어 오류를 던질 수 있다. 효과 밖으로 나가면 React 가 페이지 전체를 지운다.
    try {
      ;(window.adsbygoogle ??= []).push({})
    } catch (error) {
      console.error(error)
    }
  }, [])

  return (
    <ins
      className="adsbygoogle"
      style={{ display: 'inline-block', width, height }}
      data-ad-client={client}
      data-ad-slot={slot}
      data-adtest={test ? 'on' : undefined}
    />
  )
}
