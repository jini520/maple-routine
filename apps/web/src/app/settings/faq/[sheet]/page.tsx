import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { faqPosts } from '../../../../features/posts/post-sources'
import { faqPath } from '../../../../navigation/post-paths'
import { pageMetadata } from '../../../../navigation/seo'
import { FaqPostPage } from '../faq-post-page'

interface FaqSheetPageProps {
  readonly params: Promise<{ readonly sheet: string }>
}

/** 빌드할 때 받은 묶음만 굽는다. 그 밖의 묶음은 없는 주소다 */
export const dynamicParams = false

export async function generateStaticParams(): Promise<{ sheet: string }[]> {
  return (await faqPosts()).map(({ key }) => ({ sheet: key }))
}

async function sheetOf(params: FaqSheetPageProps['params']) {
  const { sheet } = await params
  return (await faqPosts()).find(({ key }) => key === decodeURIComponent(sheet))
}

export async function generateMetadata({ params }: FaqSheetPageProps): Promise<Metadata> {
  const sheet = await sheetOf(params)
  return sheet === undefined ? {} : pageMetadata(faqPath(sheet.key), `자주 묻는 질문 · ${sheet.title}`)
}

/** 자주 묻는 질문 한 묶음. 로그인 없이 연다 */
export default async function FaqSheetPage({ params }: FaqSheetPageProps) {
  const sheet = await sheetOf(params)
  if (sheet === undefined) notFound()
  return <FaqPostPage sheets={await faqPosts()} sheet={sheet} mode="post" />
}
