/** 키 입력을 연 곳. 로그인의 첫 키 · 쓰는 중의 메인 키 바꾸기 · 계정 관리의 추가와 변경 */
export type ApiKeyFormPurpose = 'start' | 'replace' | 'add' | 'change'

/**
 * 키 입력의 제목. 앱의 키 입력 시트와 웹의 키 입력 창이 함께 쓴다. 칸과 버튼은 같고 제목만 연 곳의 이름이다.
 *
 * @example <ApiKeyWindow title={API_KEY_FORM_TITLES.add} … />
 */
export const API_KEY_FORM_TITLES: Record<ApiKeyFormPurpose, string> = {
  start: 'API 키로 시작하기',
  replace: '다른 API 키로 바꾸기',
  add: 'API 키 추가',
  change: 'API 키 변경',
}
