import type { Metadata } from 'next'

import { noticePosts } from '../../../features/posts/post-sources'
import { NOTICE_LIST_PATH, noticePath } from '../../../navigation/post-paths'
import { pageMetadata } from '../../../navigation/seo'
import { NoticePostPage } from './notice-post-page'

/** 넓은 폭에서 가장 최근 공지를 펴서, 대표 주소는 그 공지의 주소다 */
export async function generateMetadata(): Promise<Metadata> {
  const [latest] = await noticePosts()
  return pageMetadata(NOTICE_LIST_PATH, 'NOTICE', undefined, latest === undefined ? NOTICE_LIST_PATH : noticePath(latest.id))
}

/** NOTICE 목록. 1024 미만은 목록만, 넓은 폭은 가장 최근 공지를 오른쪽에 편다. 로그인 없이 연다 */
export default async function NoticesPage() {
  const notices = await noticePosts()
  return notices.length === 0 ? null : <NoticePostPage notices={notices} notice={notices[0]} mode="list" />
}
