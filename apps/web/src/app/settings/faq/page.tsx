import type { Metadata } from 'next'

import { faqPosts } from '../../../features/posts/post-sources'
import { FAQ_LIST_PATH, faqPath } from '../../../navigation/post-paths'
import { pageMetadata } from '../../../navigation/seo'
import { FaqPostPage } from './faq-post-page'

/** 넓은 폭에서 첫 묶음을 펴서, 대표 주소는 그 묶음의 주소다 */
export async function generateMetadata(): Promise<Metadata> {
  const [first] = await faqPosts()
  return pageMetadata(FAQ_LIST_PATH, '자주 묻는 질문', undefined, first === undefined ? FAQ_LIST_PATH : faqPath(first.key))
}

/** 자주 묻는 질문 목록. 1024 미만은 묶음 목록만, 넓은 폭은 첫 묶음을 오른쪽에 편다. 로그인 없이 연다 */
export default async function FaqPage() {
  const sheets = await faqPosts()
  return sheets.length === 0 ? null : <FaqPostPage sheets={sheets} sheet={sheets[0]} mode="list" />
}
