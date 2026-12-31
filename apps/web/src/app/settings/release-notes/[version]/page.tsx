import { RELEASE_NOTES } from '@maple-routine/core/constants/release-notes'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { releaseNotePath } from '../../../../navigation/post-paths'
import { pageMetadata } from '../../../../navigation/seo'
import { ReleaseNotePostPage } from '../release-note-post-page'

interface ReleaseNotePageProps {
  readonly params: Promise<{ readonly version: string }>
}

/** 노트 원본에 있는 버전만 굽는다. 그 밖의 버전은 없는 주소다 */
export const dynamicParams = false

export function generateStaticParams(): { version: string }[] {
  return RELEASE_NOTES.map(({ version }) => ({ version }))
}

async function noteOf(params: ReleaseNotePageProps['params']) {
  const { version } = await params
  return RELEASE_NOTES.find((note) => note.version === decodeURIComponent(version))
}

export async function generateMetadata({ params }: ReleaseNotePageProps): Promise<Metadata> {
  const note = await noteOf(params)
  return note === undefined ? {} : pageMetadata(releaseNotePath(note.version), `개발 노트 ${note.version}`)
}

/** 개발 노트 한 버전. 로그인 없이 연다 */
export default async function ReleaseNotePage({ params }: ReleaseNotePageProps) {
  const note = await noteOf(params)
  if (note === undefined) notFound()
  return <ReleaseNotePostPage note={note} mode="post" />
}
