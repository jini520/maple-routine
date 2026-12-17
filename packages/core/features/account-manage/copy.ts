/**
 * 계정 관리의 문구. 앱의 계정 관리 페이지 · 모달과 웹의 계정 관리 창이 함께 쓴다. 한쪽만 고치면 같은 일을 두 말로 알리게 된다.
 */
import type { UnregistrableReason } from './store'

/** `등록할 수 없는 키예요` 의 제목 */
export const UNREGISTRABLE_KEY_TITLE = '등록할 수 없는 키예요'

/** `등록할 수 없는 키예요` 의 이유별 안내. 개발 단계 키는 글 대신 `넣으신 키` · `필요한 키` 두 줄로 알린다 */
export const UNREGISTRABLE_KEY_NOTES: Record<Exclude<UnregistrableReason, 'developmentStage'>, string> = {
  invalid: '넥슨 Open API 에서 확인되지 않는 키예요. 키를 다시 확인해 주세요.',
  noMapleId: '이 API 키에 연결된 메이플 ID 를 찾지 못했어요.',
  alreadyRegistered: '이미 등록된 넥슨 계정의 키예요. 같은 넥슨 계정은 한 번만 등록할 수 있어요.',
  otherAccount: '이 계정과 넥슨 계정이 일치하지 않는 키예요. 다른 API 키를 넣어 주세요.',
  registeredElsewhere: '다른 넥슨 ID 의 부계정으로 등록된 계정의 키예요. 그 넥슨 ID 에서 해제한 뒤에 등록할 수 있어요.',
  hasSubAccounts: '부계정을 등록해 둔 넥슨 ID 의 키예요. 그 넥슨 ID 의 부계정을 모두 해제한 뒤에 등록할 수 있어요.',
  loginIsSubAccount: '지금 로그인한 넥슨 ID 가 다른 넥슨 ID 의 부계정이에요. 부계정인 넥슨 ID 는 부계정을 등록할 수 없어요.',
}

/**
 * 발급 안내를 다는 이유인가. 키를 새로 받아야 하는 이유만이다. 이미 등록된 계정이나 다른 계정의 키는 키를 고르는 문제이고, 서버
 * 등록의 거절은 키가 아니라 등록이 막힌 것이다.
 */
export function unregistrableNeedsGuide(reason: UnregistrableReason): boolean {
  return reason === 'developmentStage' || reason === 'invalid'
}

/** `API 키 삭제` 확인. 삭제가 서버의 부계정 등록까지 해제해 다른 기기에서도 그 계정의 기록이 빠진다 */
export const API_KEY_DELETE_COPY = {
  title: 'API 키를 삭제할까요?',
  note: '부계정 등록을 해제하고 이 기기에서 키를 지워요. 이 계정의 캐릭터와 보스 수익 · 가계부 기록이 다른 기기에서도 빠져요. 기록은 서버에 남아 다시 등록하면 돌아와요.',
  keep: '취소',
  remove: 'API 키 삭제',
} as const

/** 추가한 키가 등록된 부계정의 키일 때 그 계정의 키를 바꿀지 묻는 창 */
export const REPLACE_EXISTING_KEY_COPY = {
  title: '이미 등록된 계정의 API 키예요',
  action: '바꾸기',
} as const

/**
 * 이미 등록된 계정의 키를 바꿀지 묻는 창의 설명.
 *
 * @param label 그 계정의 이름(`API 키 1 계정`)
 */
export function replaceExistingKeyNoteOf(label: string): string {
  return `${label}의 키를 새로 입력한 키로 바꿀까요?`
}

/** 이 기기의 넥슨 계정이 상한일 때 `API 키 추가` 가 띄우는 창. 버튼을 숨기면 왜 추가할 수 없는지 보이지 않는다 */
export const ACCOUNT_LIMIT_COPY = {
  title: '더 추가할 수 없어요',
  description: '넥슨 계정은 넥슨 ID 를 포함해 5개까지 등록할 수 있어요.',
} as const

/** 넥슨 로그인 사용자에게 API 키 계정이 없을 때의 빈 상태 */
export const NO_SUB_KEYS_COPY = {
  title: '등록한 API 키가 없어요',
  description: '다른 넥슨 계정의 API 키를 추가하면 그 계정의 캐릭터도 함께 관리할 수 있어요.',
} as const

/** 로그인하지 않은 사용자의 넥슨 로그인 블록 안내 */
export const ACCOUNT_LOGIN_BLOCK_NOTE = '부계정을 추가하려면 넥슨 로그인이 필요해요.'

/** 서버에 등록돼 있지만 이 기기에 키가 없는 부계정이 있을 때의 줄 */
export const KEYLESS_SUB_ACCOUNT_LINE = '이 기기에 키가 없는 부계정이 있어요'

/** 키가 무효가 된 계정 행의 오른쪽 표시 */
export const INVALID_KEY_MARK = '유효하지 않은 키'
