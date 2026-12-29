/** 데모 화면의 계정 관리. 넥슨 ID 로 로그인한 사람이 부계정 하나를 등록한다 */
import type { AccountManageView, ManagedAccount } from '../../account-manage/accounts'
import { CHEONGMYO, KANG_EUNHO } from './characters'
import type { AccountsScene } from './scenes'

/** 키 칸에 채우는 지어낸 글자. 가려진 채로 보인다 */
export const DEMO_API_KEY = 'tutorial_demo_api_key_tutorial_demo_api_key'

/** 지어낸 메이플 ID. 기본 이름이 앞 여덟 글자로 지어진다 */
const MAIN_MAPLE_IDS = [{ accountId: '3f9a1c7e-tutorial-demo-main', representative: KANG_EUNHO.name }]

const LOGIN_ACCOUNT: ManagedAccount = {
  key: 'tutorial-demo-login',
  kind: 'login',
  label: '넥슨 ID 계정',
  apiKey: null,
  invalid: false,
  mapleIds: MAIN_MAPLE_IDS,
  mapleIdHashes: [],
}

/** 넥슨 ID 로 로그인하지 않은 사람의 계정 */
const MAIN_KEY_ACCOUNT: ManagedAccount = { ...LOGIN_ACCOUNT, key: 'tutorial-demo-main-key', kind: 'mainKey', label: 'API 키 계정' }

const SUB_ACCOUNT: ManagedAccount = {
  key: 'tutorial-demo-sub',
  kind: 'subKey',
  label: 'API 키 1 계정',
  apiKey: null,
  invalid: false,
  mapleIds: [{ accountId: '8b2d6e40-tutorial-demo-sub', representative: CHEONGMYO.name }],
  mapleIdHashes: [],
}

export function demoAccounts({ login, added }: AccountsScene): AccountManageView {
  if (!login) return { hasLogin: false, accounts: [MAIN_KEY_ACCOUNT], canAdd: false, hasKeylessSubAccount: false }
  return { hasLogin: true, accounts: added ? [LOGIN_ACCOUNT, SUB_ACCOUNT] : [LOGIN_ACCOUNT], canAdd: true, hasKeylessSubAccount: false }
}
