import { RELEASE_NOTES } from '@maple-routine/core/constants/release-notes'
import type { ReleaseNote } from '@maple-routine/core/types/release-notes'

import { ReleaseNoteCard } from '../../../components/molecules/ReleaseNoteCard'
import { RELEASE_NOTE_LIST_PATH, releaseNotePath } from '../../../navigation/post-paths'
import { PostPageHost } from '../post-page-host'

/**
 * 개발 노트 페이지. 모든 버전의 목록과 `note` 한 버전의 카드다. 노트는 앱 개발 노트 화면과 같은 원본이다. 카드에 버전 줄이 있어 카드 머리에
 * 제목을 따로 두지 않는다.
 *
 * @example <ReleaseNotePostPage note={RELEASE_NOTES[0]} mode="list" />
 */
export function ReleaseNotePostPage({ note, mode }: { readonly note: ReleaseNote; readonly mode: 'list' | 'post' }) {
  return (
    <PostPageHost
      title="개발 노트"
      faqKey="settings-release-notes"
      listHref={RELEASE_NOTE_LIST_PATH}
      rows={RELEASE_NOTES.map(({ version, date }) => ({ href: releaseNotePath(version), title: version, sub: date }))}
      selectedHref={releaseNotePath(note.version)}
      mode={mode}
      postTitle={note.version}
      showHeading={false}
    >
      <ReleaseNoteCard note={note} />
    </PostPageHost>
  )
}
