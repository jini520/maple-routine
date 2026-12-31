import { RELEASE_NOTES } from '@maple-routine/core/constants/release-notes'
import type { MetadataRoute } from 'next'

import { faqPosts, noticePosts } from '../features/posts/post-sources'
import { faqPath, noticePath, releaseNotePath } from '../navigation/post-paths'
import { INDEXED_PATHS, SITE_ORIGIN } from '../navigation/seo'

/** 정적 내보내기라 빌드할 때 한 번 만든다 */
export const dynamic = 'force-static'

/**
 * 검색엔진에 알리는 페이지 목록(`/sitemap.xml`). 검색에 내보내는 주소와 공지 · 개발 노트 · 자주 묻는 질문의 글 주소를 대표 주소로 적는다.
 * 세 페이지의 목록 주소는 대표 주소가 가장 최근 글이라 적지 않는다
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [notices, sheets] = await Promise.all([noticePosts(), faqPosts()])
  const posts = [
    ...notices.map(({ id }) => noticePath(id)),
    ...RELEASE_NOTES.map(({ version }) => releaseNotePath(version)),
    ...sheets.map(({ key }) => faqPath(key)),
  ]
  return [...INDEXED_PATHS, ...posts].map((path) => ({ url: `${SITE_ORIGIN}${path}` }))
}
