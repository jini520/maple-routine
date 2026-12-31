import { RELEASE_NOTES } from '@maple-routine/core/constants/release-notes'
import type { Metadata } from 'next'

import { RELEASE_NOTE_LIST_PATH, releaseNotePath } from '../../../navigation/post-paths'
import { pageMetadata } from '../../../navigation/seo'
import { ReleaseNotePostPage } from './release-note-post-page'

/** 넓은 폭에서 가장 최근 버전을 펴서, 대표 주소는 그 버전의 주소다 */
export const metadata: Metadata = pageMetadata(RELEASE_NOTE_LIST_PATH, '개발 노트', undefined, releaseNotePath(RELEASE_NOTES[0].version))

/** 개발 노트 목록. 1024 미만은 목록만, 넓은 폭은 가장 최근 버전을 오른쪽에 편다. 로그인 없이 연다 */
export default function ReleaseNotesPage() {
  return <ReleaseNotePostPage note={RELEASE_NOTES[0]} mode="list" />
}
