import type { ReleaseNote } from '@maple-routine/core/types/release-notes'

/** 개발 노트 하나의 버전과 날짜 */
export type ReleaseNoteHead = Pick<ReleaseNote, 'version' | 'date'>

/** 더보기에 보이는 최근 버전 수. 위의 소식 칸과 같은 세 줄이다 */
const LINES = 3

/**
 * 최근 버전의 버전과 날짜. 노트 원본은 모든 버전의 글이라 커서 페이지에 싣지 않고, 빌드할 때 이것만 뽑아 굽는다.
 *
 * @example latestReleaseNotes(RELEASE_NOTES)
 */
export function latestReleaseNotes(notes: readonly ReleaseNote[]): readonly ReleaseNoteHead[] {
  return notes.slice(0, LINES).map(({ version, date }) => ({ version, date }))
}
