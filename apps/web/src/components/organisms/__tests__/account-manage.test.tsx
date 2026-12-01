// 웹 계정 관리 창. 키를 검증 · 등록 · 지우는 일은 앱과 같은 core 스토어가 하고 그쪽 시험이 본다. 여기서는 창이 어떤 계정과 행을
// 세우는지를 본다. 로그인 여부에 따른 `API 키 추가` 와 넥슨 로그인 블록, 빈 상태, 이 기기에 키가 없는 부계정 줄, 무효 키 표시,
// 계정 종류마다의 API 키 행, 메이플 ID 이름 칸의 처음 상태, 등록할 수 없는 키 알림의 두 모양과 발급 안내 링크다.
import type { AccountManageView, ManagedAccount } from '@maple-routine/core/features/account-manage/accounts'
import { KEYLESS_SUB_ACCOUNT_LINE } from '@maple-routine/core/features/account-manage/copy'
import { mapleIdNameOf } from '@maple-routine/core/lib/maple-id-name'
import type { ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { AccountManageModal, AccountSettingsModal, UnregistrableKeyNotice } from '../AccountManageModals'

const noop = () => {}
const html = (element: ReactElement) => renderToStaticMarkup(element)

function account(kind: ManagedAccount['kind'], key: string, label: string, extra: Partial<ManagedAccount> = {}): ManagedAccount {
  return { key, kind, label, apiKey: null, invalid: false, mapleIds: [], mapleIdHashes: [], ...extra }
}

const LOGIN = account('login', 'n1', '넥슨 ID 계정', { mapleIds: [{ accountId: 'm1', representative: '단풍라라' }] })
const SUB = account('subKey', 'n2', 'API 키 1 계정', { mapleIds: [{ accountId: 'm2', representative: null }] })
const MAIN_KEY = account('mainKey', 'n3', 'API 키 계정', { mapleIds: [{ accountId: 'm3', representative: '도토리' }] })

function list(view: AccountManageView | null, nexonLoginEnabled = true): string {
  return html(
    <AccountManageModal
      view={view}
      nexonLoginEnabled={nexonLoginEnabled}
      nameOf={(accountId) => `이름-${accountId}`}
      onAdd={noop}
      onOpenAccount={noop}
      onLinkNexon={noop}
      onClose={noop}
    />,
  )
}

function settings(target: ManagedAccount | undefined, names: Record<string, string> = {}): string {
  return html(
    <AccountSettingsModal
      account={target}
      names={names}
      onSaveNames={async () => {}}
      onChangeKey={noop}
      onDeleteKey={noop}
      onClose={noop}
    />,
  )
}

/** 글자 `label` 이 든 단추 하나의 여는 태그 */
function buttonTagWith(markup: string, label: string): string {
  const end = markup.indexOf(label)
  if (end < 0) throw new Error(`${label} 이 없다`)
  const start = markup.lastIndexOf('<button', end)
  return markup.slice(start, markup.indexOf('>', start) + 1)
}

describe('계정 관리 창', () => {
  // 계정이 늘어도 같은 자리에서 찾게 창 머리 바로 아래에 둔다.
  it('넥슨 로그인 사용자는 `API 키 추가` 가 계정보다 먼저 서고 로그인 블록이 없다', () => {
    const markup = list({ hasLogin: true, accounts: [LOGIN, SUB], canAdd: true, hasKeylessSubAccount: false })

    expect(markup.indexOf('API 키 추가')).toBeLessThan(markup.indexOf('넥슨 ID 계정 설정'))
    expect(markup.indexOf('넥슨 ID 계정 설정')).toBeLessThan(markup.indexOf('API 키 1 계정 설정'))
    expect(markup).not.toContain('넥슨 로그인')
  })

  it('계정마다 메이플 ID 의 보이는 이름과, 있으면 대표 캐릭터가 선다', () => {
    const markup = list({ hasLogin: true, accounts: [LOGIN, SUB], canAdd: true, hasKeylessSubAccount: false })

    expect(markup).toContain('이름-m1')
    expect(markup).toContain('단풍라라')
    expect(markup).toContain('이름-m2')
  })

  it('API 키 계정이 없으면 빈 상태가, 이 기기에 키가 없는 부계정이 있으면 그 줄이 선다', () => {
    const empty = list({ hasLogin: true, accounts: [LOGIN], canAdd: true, hasKeylessSubAccount: false })
    const keyless = list({ hasLogin: true, accounts: [LOGIN, SUB], canAdd: true, hasKeylessSubAccount: true })

    expect(empty).toContain('등록한 API 키가 없어요')
    expect(empty).not.toContain(KEYLESS_SUB_ACCOUNT_LINE)
    expect(keyless).not.toContain('등록한 API 키가 없어요')
    expect(keyless).toContain(KEYLESS_SUB_ACCOUNT_LINE)
  })

  // 로그인하지 않은 사용자는 부계정을 넣을 수 없어 `API 키 추가` · 빈 상태 · 키 없는 부계정 줄이 뜻이 없다.
  it('로그인하지 않은 사용자는 넥슨 로그인 블록과 키 계정만 서고, 로그인 입구가 꺼져 있으면 블록도 없다', () => {
    const view: AccountManageView = { hasLogin: false, accounts: [MAIN_KEY], canAdd: false, hasKeylessSubAccount: false }
    const enabled = list(view)
    const disabled = list(view, false)

    expect(enabled).toContain('넥슨 로그인')
    expect(enabled.indexOf('넥슨 로그인')).toBeLessThan(enabled.indexOf('API 키 계정 설정'))
    expect(enabled).not.toContain('API 키 추가')
    expect(enabled).not.toContain('등록한 API 키가 없어요')
    expect(disabled).not.toContain('넥슨 로그인')
    expect(disabled).toContain('API 키 계정 설정')
  })

  it('무효가 된 키의 계정 행에만 `유효하지 않은 키` 가 선다', () => {
    const markup = list({
      hasLogin: true,
      accounts: [LOGIN, { ...SUB, invalid: true }],
      canAdd: true,
      hasKeylessSubAccount: false,
    })

    expect(buttonTagWith(markup, 'API 키 1 계정 설정')).toBeTruthy()
    const subRow = markup.slice(markup.indexOf('API 키 1 계정 설정'))
    expect(subRow.slice(0, subRow.indexOf('</button>'))).toContain('유효하지 않은 키')
    const loginRow = markup.slice(markup.indexOf('넥슨 ID 계정 설정'))
    expect(loginRow.slice(0, loginRow.indexOf('</button>'))).not.toContain('유효하지 않은 키')
  })

  it('읽기 전에는 계정 대신 불러오는 중이다', () => {
    const markup = list(null)

    expect(markup).toContain('불러오고 있어요')
    expect(markup).not.toContain('API 키 추가')
  })
})

describe('계정 설정 창', () => {
  // 키 하나가 넥슨 계정 하나라 키 행은 계정 단위다. 로그인하지 않은 사용자의 키는 유일한 수단이라 지우는 일은 로그아웃이 맡는다.
  it('넥슨 ID 계정은 API 키 행이 없고, 메인 키 계정은 변경만, 부계정은 변경과 삭제가 선다', () => {
    const login = settings(LOGIN)
    const main = settings(MAIN_KEY)
    const sub = settings(SUB)

    expect(login).not.toContain('API 키 변경')
    expect(main).toContain('API 키 변경')
    expect(main).not.toContain('API 키 삭제')
    expect(sub).toContain('API 키 변경')
    expect(sub).toContain('API 키 삭제')
  })

  it('제목이 `… 설정` 이고 읽기 전에는 `계정 설정` 과 불러오는 중이다', () => {
    expect(settings(SUB)).toContain('API 키 1 계정 설정')
    expect(settings(undefined)).toContain('계정 설정')
    expect(settings(undefined)).toContain('불러오고 있어요')
  })

  // 기본 이름은 17바이트라 16바이트 상한 칸의 값이 될 수 없다. 바꾼 적 없으면 비운 칸에 흐린 글자로 보인다.
  it('바꾼 적 없는 이름 칸은 비어 있고 기본 이름이 흐린 글자이며, 고친 것이 없어 `저장` 이 꺼져 있다', () => {
    const markup = settings(MAIN_KEY)
    const input = markup.slice(markup.indexOf('<input'), markup.indexOf('>', markup.indexOf('<input')) + 1)

    expect(input).toContain('value=""')
    expect(input).toContain(`placeholder="${mapleIdNameOf('m3')}"`)
    expect(buttonTagWith(markup, '저장')).toContain('disabled=""')
  })

  it('바꾼 이름이 있으면 그 이름에서 시작한다', () => {
    const markup = settings(MAIN_KEY, { m3: '본캐 계정' })

    expect(markup).toContain('value="본캐 계정"')
  })

  it('메이플 ID 가 없는 계정은 이름 칸 없이 API 키 행만 선다', () => {
    const markup = settings({ ...SUB, mapleIds: [] })

    expect(markup).not.toContain('메이플 ID 이름')
    expect(markup).toContain('API 키 변경')
  })
})

describe('등록할 수 없는 키 알림', () => {
  it('개발 단계 키는 글 대신 넣은 키와 필요한 키 두 줄이다', () => {
    const markup = html(<UnregistrableKeyNotice reason="developmentStage" onClose={noop} />)

    expect(markup).toContain('넣으신 키')
    expect(markup).toContain('서비스 단계')
  })

  // 이미 등록된 계정이나 다른 계정의 키는 키를 고르는 문제라 발급 안내가 맞지 않는다.
  it('발급 안내 링크는 키를 새로 받아야 하는 이유에만 선다', () => {
    const link = 'API 키 발급 방법 보기'

    expect(html(<UnregistrableKeyNotice reason="invalid" onClose={noop} />)).toContain(link)
    expect(html(<UnregistrableKeyNotice reason="developmentStage" onClose={noop} />)).toContain(link)
    expect(html(<UnregistrableKeyNotice reason="otherAccount" onClose={noop} />)).not.toContain(link)
    expect(html(<UnregistrableKeyNotice reason="alreadyRegistered" onClose={noop} />)).not.toContain(link)
  })
})
