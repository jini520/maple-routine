import type { MetadataRoute } from 'next'

import { INDEXED_PATHS, SITE_ORIGIN } from '../navigation/seo'

/** 정적 내보내기라 빌드할 때 한 번 만든다 */
export const dynamic = 'force-static'

/** 검색엔진에 알리는 페이지 목록(`/sitemap.xml`). 검색에 내보내는 주소를 대표 주소로 적는다 */
export default function sitemap(): MetadataRoute.Sitemap {
  return INDEXED_PATHS.map((path) => ({ url: `${SITE_ORIGIN}${path}` }))
}
