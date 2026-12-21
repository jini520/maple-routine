'use client'

import { usePathname } from 'next/navigation'
import { useState, useSyncExternalStore } from 'react'

import { AdUnit } from '../components/atoms/AdUnit'
import { AD_CONFIG, adScriptUrl, hasAdUnits } from '../features/ads/ad-config'
import {
  MARGIN_AD_HEIGHT,
  adSizeAfter,
  endAdSlot,
  railWidthAfter,
  showsAds,
  showsMarginAds,
  topAdSlot,
  type AdSize,
  type MarginAdWidth,
} from '../features/ads/ad-placement'
import { FRAME_RESPONSIVE, frameOf, type FrameKind } from '../frame/frame-boot'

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
 * 맨 위 광고. 자리는 `PageFrame` 이 구간마다의 크기로 잡고, 광고를 띄우지 않는 페이지에서는 빈 자리로 둔다.
 *
 * 페이지를 옮기면 광고 단위를 새로 만든다. 사용자가 다른 페이지를 연 것이라 정적 사이트에서 새 페이지를 불러온 것과 같다.
 */
export function SiteAdBanner() {
  const pathname = usePathname()
  const { client, slots } = AD_CONFIG
  if (client === null || slots.top === null || !showsAds(pathname)) return null
  return <SizedAd key={pathname} client={client} slot={slots.top} pick={topAdSlot} />
}

/**
 * 폭이 1024 보다 좁은 틀의 본문 끝 광고. 본문 아래 48 에 자리를 잡고, 넓은 틀에서는 자리를 숨긴다. 광고를 띄우지 않는 페이지에는 자리도 없다.
 */
export function SiteAdEnd() {
  const pathname = usePathname()
  const { client, slots } = AD_CONFIG
  if (client === null || slots.end === null || !showsAds(pathname)) return null
  return (
    <div className="mt-12 hidden justify-center phone:flex mid:flex">
      <div className="flex h-[250px] w-[300px] mid:h-[90px] mid:w-[728px] ad-468:h-[60px] ad-468:w-[468px]">
        <SizedAd key={pathname} client={client} slot={slots.end} pick={endAdSlot} />
      </div>
    </div>
  )
}

/**
 * 틀의 폭 구간에 맞춘 크기의 광고 하나. 크기는 처음 창 폭을 알 때 정하고, 창이 바뀌어 자리가 광고보다 작아지면 지운다(`adSizeAfter`).
 * 폭 구간이 꺼져 있으면 구운 HTML 에서도 넓은 틀의 크기다.
 */
function SizedAd({ client, slot, pick }: { readonly client: string; readonly slot: string; readonly pick: (frame: FrameKind, layoutWidth: number) => AdSize | null }) {
  const layoutWidth = useLayoutWidth()
  const [size, setSize] = useState<AdSize | null | undefined>(undefined)
  const next = adSizeAfter(size, layoutWidth === 0 && FRAME_RESPONSIVE ? undefined : pick(frameOf(layoutWidth, FRAME_RESPONSIVE), layoutWidth))
  if (next !== size) setSize(next)
  if (next === null || next === undefined) return null
  return <AdUnit client={client} slot={slot} width={next.width} height={next.height} test={AD_CONFIG.test} />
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
