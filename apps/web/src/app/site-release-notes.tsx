'use client'

import { RELEASE_NOTES } from '@maple-routine/core/constants/release-notes'

import { ReleaseNotesModal } from '../components/organisms/ReleaseNotesModal'

/**
 * 노트 원본을 실은 개발 노트 창. 모든 버전의 글이라 커서, 창을 열 때만 받도록 이 파일을 따로 둔다.
 *
 * @example <SiteReleaseNotes from={open.version} onClose={close} />
 */
export function SiteReleaseNotes({ from, onClose }: { readonly from: string | null; readonly onClose: () => void }) {
  return <ReleaseNotesModal notes={RELEASE_NOTES} from={from} onClose={onClose} />
}
