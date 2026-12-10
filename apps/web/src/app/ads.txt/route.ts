import { AD_CONFIG, adsTxt } from '../../features/ads/ad-config'

// 정적 내보내기가 빌드할 때 한 번 불러 `out/ads.txt` 로 굽는다.
export const dynamic = 'force-static'

/** 루트의 `ads.txt`. AdSense 심사가 이 파일로 사이트를 확인한다 */
export function GET(): Response {
  return new Response(adsTxt(AD_CONFIG.client), { headers: { 'content-type': 'text/plain; charset=utf-8' } })
}
