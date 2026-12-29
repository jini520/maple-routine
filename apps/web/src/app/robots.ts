import type { MetadataRoute } from 'next'

import { SITE_ORIGIN } from '../navigation/seo'

/** 정적 내보내기라 빌드할 때 한 번 만든다 */
export const dynamic = 'force-static'

/**
 * 검색엔진의 수집 규칙(`/robots.txt`). 모든 페이지를 허락하고 서버 경로를 빼며 사이트맵 위치를 알린다.
 *
 * 웹이 이 파일을 내지 않으면 루트 nginx 가 안내 사이트의 것을 내서 info 의 사이트맵을 알린다.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/admin', '/v1/', '/app/', '/ota/'] },
    sitemap: `${SITE_ORIGIN}/sitemap.xml`,
  }
}
