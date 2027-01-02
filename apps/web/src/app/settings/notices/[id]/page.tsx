import { noticeDisplayTitle } from '@maple-routine/core/features/notice/notice-display'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { noticePosts } from '../../../../features/posts/post-sources'
import { noticePath } from '../../../../navigation/post-paths'
import { pageMetadata } from '../../../../navigation/seo'
import { NoticePostPage } from '../notice-post-page'

interface NoticePageProps {
  readonly params: Promise<{ readonly id: string }>
}

/** 빌드할 때 받은 공지만 굽는다. 그 밖의 id 는 없는 주소다 */
export const dynamicParams = false

export async function generateStaticParams(): Promise<{ id: string }[]> {
  return (await noticePosts()).map(({ id }) => ({ id }))
}

async function noticeOf(params: NoticePageProps['params']) {
  const { id } = await params
  return (await noticePosts()).find((notice) => notice.id === decodeURIComponent(id))
}

export async function generateMetadata({ params }: NoticePageProps): Promise<Metadata> {
  const notice = await noticeOf(params)
  return notice === undefined ? {} : pageMetadata(noticePath(notice.id), noticeDisplayTitle(notice))
}

/** 운영자 공지 하나. 로그인 없이 연다 */
export default async function NoticePage({ params }: NoticePageProps) {
  const notice = await noticeOf(params)
  if (notice === undefined) notFound()
  return <NoticePostPage notices={await noticePosts()} notice={notice} mode="post" />
}
