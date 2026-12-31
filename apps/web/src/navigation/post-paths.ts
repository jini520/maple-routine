/**
 * 공지 · 개발 노트 · 자주 묻는 질문 페이지의 주소. 목록 주소 하나와 빌드할 때 받은 글마다의 글 주소다.
 *
 * 글 주소의 라우트(`POST_ROUTES`)는 `app/` 의 폴더 이름과 같아야 한다. 광고 · 화면 종류 · 웹 주소 검사가 그 모양으로 글 주소를 가린다.
 */
export const NOTICE_LIST_PATH = '/settings/notices'
export const RELEASE_NOTE_LIST_PATH = '/settings/release-notes'
export const FAQ_LIST_PATH = '/settings/faq'

/** 목록 주소. 넓은 폭에서 가장 최근 글을 펴므로 대표 주소가 그 글이다 */
export const POST_LIST_PATHS = [NOTICE_LIST_PATH, RELEASE_NOTE_LIST_PATH, FAQ_LIST_PATH] as const

export const POST_ROUTES = [`${NOTICE_LIST_PATH}/[id]`, `${RELEASE_NOTE_LIST_PATH}/[version]`, `${FAQ_LIST_PATH}/[sheet]`] as const

/** 운영자 공지 하나의 주소. id 는 서버 공지 id 다 */
export function noticePath(id: string): string {
  return `${NOTICE_LIST_PATH}/${encodeURIComponent(id)}`
}

/** 개발 노트 한 버전의 주소(`/settings/release-notes/1.1.0`) */
export function releaseNotePath(version: string): string {
  return `${RELEASE_NOTE_LIST_PATH}/${encodeURIComponent(version)}`
}

/** 자주 묻는 질문 한 묶음의 주소. key 는 FAQ 묶음 key(`today`)다 */
export function faqPath(key: string): string {
  return `${FAQ_LIST_PATH}/${encodeURIComponent(key)}`
}
