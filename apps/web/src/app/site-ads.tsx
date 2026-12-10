'use client'

import { usePathname } from 'next/navigation'
import { useState, useSyncExternalStore } from 'react'

import { AdUnit } from '../components/atoms/AdUnit'
import { AD_CONFIG, adScriptUrl, hasAdUnits } from '../features/ads/ad-config'
import {
  MARGIN_AD_HEIGHT,
  TOP_AD_SIZE,
  railWidthAfter,
  showsAds,
  showsMarginAds,
  type MarginAdWidth,
} from '../features/ads/ad-placement'

/**
 * Google 광고 스크립트. 광고를 띄우는 페이지에만 싣는다. 구운 HTML 에 들어가 내보낸 파일 검사가 페이지마다 본다.
 *
 * React 가 `async` 스크립트를 `<head>` 로 올리고 한 번만 싣는다. 페이지를 옮겨 다시 그려도 새로 받지 않는다.
 */
export function SiteAdScript() {
  const pathname = usePathname()
  if (AD_CONFIG.client === null || !hasAdUnits(AD_CONFIG) || !showsAds(pathname)) return null
  return <script async src={adScriptUrl(AD_CONFIG.client)} crossOrigin="anonymous" />
}

/**
 * 공지 줄 아래 광고. 자리는 `PageFrame` 이 잡고, 광고를 띄우지 않는 페이지에서는 빈 자리로 둔다.
 *
 * 페이지를 옮기면 광고 단위를 새로 만든다. 사용자가 다른 페이지를 연 것이라 정적 사이트에서 새 페이지를 불러온 것과 같다.
 */
export function SiteAdBanner() {
  const pathname = usePathname()
  const { client, slots, test } = AD_CONFIG
  if (client === null || slots.top === null || !showsAds(pathname)) return null
  return <AdUnit key={pathname} client={client} slot={slots.top} width={TOP_AD_SIZE.width} height={TOP_AD_SIZE.height} test={test} />
}

/** 여백 광고. 페이지를 옮기면 크기를 다시 정하고 광고 단위를 새로 만든다 */
export function SiteAdRails() {
  const pathname = usePathname()
  const { client, slots } = AD_CONFIG
  if (client === null || (slots.left === null && slots.right === null)) return null
  if (!showsAds(pathname) || !showsMarginAds(pathname)) return null
  return <MarginAds key={pathname} client={client} />
}

const WIDTH_CLASS: Record<MarginAdWidth, string> = { 300: 'w-[300px]', 160: 'w-[160px]', 120: 'w-[120px]' }

// 창의 resize 가 아니라 문서 요소의 크기를 본다. 내용이 늦게 차서 스크롤 막대가 생기면 창 크기는 그대로인데 폭이 줄어든다.
function subscribeLayoutWidth(onChange: () => void): () => void {
  const observer = new ResizeObserver(onChange)
  observer.observe(document.documentElement)
  return () => observer.disconnect()
}

/** 스크롤 막대를 뺀 창 폭. 구운 HTML 과 하이드레이션 렌더에서는 0 이다 */
function useLayoutWidth(): number {
  return useSyncExternalStore(
    subscribeLayoutWidth,
    () => document.documentElement.clientWidth,
    () => 0,
  )
}

/**
 * 양쪽 여백의 광고. 본문 밖 24 에 서서, 페이지를 내리면 화면 위 24 에 붙어 따라 내려오다가 본문 끝에서 멈춘다.
 *
 * 크기는 처음 창 폭을 알 때 정하고, 창을 줄이거나 스크롤 막대가 생겨 들어가지 않게 되면 지운다(`railWidthAfter`).
 */
function MarginAds({ client }: { readonly client: string }) {
  const layoutWidth = useLayoutWidth()
  const [width, setWidth] = useState<MarginAdWidth | null | undefined>(undefined)
  const next = railWidthAfter(width, layoutWidth)
  if (next !== width) setWidth(next)
  if (next === null || next === undefined) return null

  const { slots, test } = AD_CONFIG
  const unit = (slot: string) => (
    <div className="sticky top-6 flex">
      <AdUnit client={client} slot={slot} width={next} height={MARGIN_AD_HEIGHT} test={test} />
    </div>
  )
  return (
    <>
      {slots.left === null ? null : <div className={`absolute inset-y-0 right-full mr-6 ${WIDTH_CLASS[next]}`}>{unit(slots.left)}</div>}
      {slots.right === null ? null : <div className={`absolute inset-y-0 left-full ml-6 ${WIDTH_CLASS[next]}`}>{unit(slots.right)}</div>}
    </>
  )
}
