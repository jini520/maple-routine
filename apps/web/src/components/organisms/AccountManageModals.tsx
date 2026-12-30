'use client'

import { GUIDE_URL } from '@maple-routine/core/constants/links'
import type { AccountManageView, ManagedAccount } from '@maple-routine/core/features/account-manage/accounts'
import {
  ACCOUNT_LIMIT_COPY,
  ACCOUNT_LOGIN_BLOCK_NOTE,
  API_KEY_DELETE_COPY,
  INVALID_KEY_MARK,
  KEYLESS_SUB_ACCOUNT_LINE,
  NO_SUB_KEYS_COPY,
  REPLACE_EXISTING_KEY_COPY,
  replaceExistingKeyNoteOf,
  UNREGISTRABLE_KEY_NOTES,
  UNREGISTRABLE_KEY_TITLE,
  unregistrableNeedsGuide,
} from '@maple-routine/core/features/account-manage/copy'
import type { UnregistrableReason } from '@maple-routine/core/features/account-manage/store'
import { MAPLE_ID_NAME_MAX_BYTES } from '@maple-routine/core/features/maple-id/names'
import { mapleIdNameOf } from '@maple-routine/core/lib/maple-id-name'
import { AlertTriangle, KeyRound } from 'lucide-react'
import { useState } from 'react'

import { Button } from '../atoms/Button'
import { SectionTitle } from '../atoms/SectionTitle'
import { EmptyState } from '../molecules/EmptyState'
import { InsetRow } from '../molecules/InsetRow'
import { LoadingState } from '../molecules/LoadingState'
import { MapleIdNameField } from '../molecules/MapleIdNameField'
import { NexonLoginButton } from '../molecules/NexonLoginButton'
import { SettingsRow } from '../molecules/SettingsRow'
import { NoticeModal } from './NoticeModal'
import { WebModal } from './WebModal'

/** 계정 하나. 누르는 `… 계정 설정` 행과 그 아래 메이플 ID 이름 · 대표 캐릭터 */
function AccountGroup({
  account,
  nameOf,
  onOpen,
}: {
  readonly account: ManagedAccount
  readonly nameOf: (accountId: string) => string
  readonly onOpen: () => void
}) {
  return (
    <section className="flex flex-col gap-1">
      <SettingsRow
        label={`${account.label} 설정`}
        kind="chevron"
        alert={account.invalid ? INVALID_KEY_MARK : undefined}
        onClick={onOpen}
      />
      {account.mapleIds.length === 0 ? null : (
        <ul className="flex flex-col gap-2.5 px-3.5 pt-2 pb-2.5">
          {account.mapleIds.map((mapleId) => (
            <li key={mapleId.accountId} className="flex flex-col gap-0.5">
              <span className="text-sm font-bold text-text">{nameOf(mapleId.accountId)}</span>
              {mapleId.representative === null ? null : <span className="text-xs text-text-muted">{mapleId.representative}</span>}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

/**
 * 설정의 `계정 관리` 480 창. 앱의 계정 관리 목록과 같은 계정 · 차례다. 넥슨 로그인 사용자는 맨 위 오른쪽 `API 키 추가`, 넥슨 ID 계정,
 * API 키 계정(없으면 빈 상태) 차례이고, 로그인하지 않은 사용자는 넥슨 로그인 블록과 키 계정이다.
 *
 * `API 키 추가` 를 창 머리 바로 아래에 두는 것은 계정이 늘어도 같은 자리에 있게 하려는 것이다.
 *
 * @example <AccountManageModal view={view} nexonLoginEnabled={NEXON_LOGIN_ENABLED} nameOf={nameOf} onAdd={add} onOpenAccount={open} onLinkNexon={link} onClose={close} />
 */
export function AccountManageModal({
  view,
  nexonLoginEnabled,
  nameOf,
  onAdd,
  onOpenAccount,
  onLinkNexon,
  onClose,
}: {
  /** 읽기 전이면 `null` */
  readonly view: AccountManageView | null
  /** 넥슨 로그인 입구가 켜져 있는가. 꺼져 있으면 로그인 블록이 없다 */
  readonly nexonLoginEnabled: boolean
  /** 메이플 ID 의 보이는 이름(바꾼 이름 또는 기본 이름) */
  readonly nameOf: (accountId: string) => string
  /** `API 키 추가` 와 이 기기에 키가 없는 부계정 줄 */
  readonly onAdd: () => void
  readonly onOpenAccount: (account: ManagedAccount) => void
  readonly onLinkNexon: () => void
  readonly onClose: () => void
}) {
  const [main, ...subs] = view?.accounts ?? []
  return (
    <WebModal title="계정 관리" width={480} onClose={onClose} holdsTutorial={false}>
      {view === null ? (
        <LoadingState message="불러오고 있어요" />
      ) : (
        <div className="flex flex-col gap-3">
          {view.hasLogin ? (
            <button type="button" onClick={onAdd} className="self-end px-1 py-0.5 text-xs font-semibold text-accent-ink hover:underline">
              API 키 추가
            </button>
          ) : nexonLoginEnabled ? (
            <div className="flex flex-col gap-2.5 rounded-[10px] bg-field p-3">
              <p className="px-0.5 text-xs text-text-muted">{ACCOUNT_LOGIN_BLOCK_NOTE}</p>
              <NexonLoginButton onClick={onLinkNexon} className="aspect-[712/96] w-full" />
            </div>
          ) : null}
          {main === undefined ? null : <AccountGroup account={main} nameOf={nameOf} onOpen={() => onOpenAccount(main)} />}
          {!view.hasLogin ? null : subs.length === 0 ? (
            <EmptyState icon={KeyRound} title={NO_SUB_KEYS_COPY.title} description={NO_SUB_KEYS_COPY.description} radius={14} surface="field" />
          ) : (
            subs.map((account) => <AccountGroup key={account.key} account={account} nameOf={nameOf} onOpen={() => onOpenAccount(account)} />)
          )}
          {view.hasLogin && view.hasKeylessSubAccount ? <SettingsRow label={KEYLESS_SUB_ACCOUNT_LINE} kind="chevron" onClick={onAdd} /> : null}
        </div>
      )}
    </WebModal>
  )
}

/**
 * 메이플 ID 이름 칸들과 `저장`. 칸은 바꾼 이름에서 시작하고, 바꾼 적 없으면 비운 채 기본 이름을 흐린 글자로 보인다. 기본 이름은
 * 17바이트라 16바이트 상한 칸의 값이 될 수 없다. 고친 값은 이 부품이 들고 있어 창을 닫으면 저장하지 않은 값이 함께 사라진다.
 */
function NameFields({
  account,
  names,
  onSave,
}: {
  readonly account: ManagedAccount
  readonly names: Readonly<Record<string, string>>
  readonly onSave: (changes: Record<string, string>) => Promise<void>
}) {
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)

  const changes: Record<string, string> = {}
  for (const { accountId } of account.mapleIds) {
    const draft = drafts[accountId]
    if (draft === undefined) continue
    const typed = draft.trim()
    if (typed !== (names[accountId] ?? '')) changes[accountId] = typed
  }
  const changed = Object.keys(changes).length > 0

  const save = async () => {
    setSaving(true)
    try {
      await onSave(changes)
      setDrafts({})
    } catch {
      // 서버가 받지 않았다. 문구는 저장 쪽이 띄웠고 고친 값을 칸에 둔다. 다른 기기 때문에 거절된 저장도 받기가 끝난 뒤 다시 누르면
      // 저장되므로 그대로 둔다.
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="flex flex-col gap-2">
      <SectionTitle>메이플 ID 이름</SectionTitle>
      {account.mapleIds.map((mapleId) => (
        <MapleIdNameField
          key={mapleId.accountId}
          label={`${mapleId.representative ?? mapleIdNameOf(mapleId.accountId)} 메이플 ID 이름`}
          representative={mapleId.representative}
          value={drafts[mapleId.accountId] ?? names[mapleId.accountId] ?? ''}
          placeholder={mapleIdNameOf(mapleId.accountId)}
          maxBytes={MAPLE_ID_NAME_MAX_BYTES}
          onChange={(text) => setDrafts((current) => ({ ...current, [mapleId.accountId]: text }))}
        />
      ))}
      <Button variant="primary" onClick={() => void save()} busy={saving} disabled={!changed} className="h-[43px] w-full">
        저장
      </Button>
    </section>
  )
}

/**
 * 넥슨 계정 하나의 480 계정 설정 창. 앱의 계정 상세와 같은 내용이다. 위가 `메이플 ID 이름` 칸들과 `저장`, 아래가 `API 키` 의 `API 키 변경` ·
 * `API 키 삭제` 행이다.
 *
 * 넥슨 ID 계정에는 `API 키` 가 없다. 로그인하지 않은 사용자의 키 계정에는 `API 키 변경` 만 있다. 그 키가 유일한 수단이라 지우면 로그아웃과
 * 같고, 그 일은 앱 정보 및 계정 창의 로그아웃이 맡는다. `API 키 삭제` 는 설정의 `계정 삭제` 처럼 셰브런 행이고, 확인 창이 빨간 글자로 받는다.
 *
 * @example <AccountSettingsModal account={account} names={names} onSaveNames={save} onChangeKey={change} onDeleteKey={confirm} onClose={back} />
 */
export function AccountSettingsModal({
  account,
  names,
  onSaveNames,
  onChangeKey,
  onDeleteKey,
  onClose,
}: {
  /** 읽기 전이면 `undefined` */
  readonly account: ManagedAccount | undefined
  /** 바꾼 메이플 ID 이름 */
  readonly names: Readonly<Record<string, string>>
  readonly onSaveNames: (changes: Record<string, string>) => Promise<void>
  readonly onChangeKey: () => void
  readonly onDeleteKey: () => void
  readonly onClose: () => void
}) {
  /** 이름 저장이 서버 답을 기다리는 중. 그동안 창을 닫거나 다른 창으로 넘어가지 않는다. 넘어가면 실패했을 때 친 이름이 사라진다 */
  const [waiting, setWaiting] = useState(false)
  const saveNames = async (changes: Record<string, string>): Promise<void> => {
    setWaiting(true)
    try {
      await onSaveNames(changes)
    } finally {
      setWaiting(false)
    }
  }
  /** 기다리는 동안에는 하지 않는 일 */
  const unlessWaiting = (act: () => void) => () => {
    if (!waiting) act()
  }
  return (
    <WebModal title={account === undefined ? '계정 설정' : `${account.label} 설정`} width={480} onClose={unlessWaiting(onClose)}>
      {account === undefined ? (
        <LoadingState message="불러오고 있어요" />
      ) : (
        <div className="flex flex-col gap-5">
          {account.mapleIds.length === 0 ? null : <NameFields account={account} names={names} onSave={saveNames} />}
          {account.kind === 'login' ? null : (
            <section className="flex flex-col gap-2">
              <SectionTitle>API 키</SectionTitle>
              <div className="flex flex-col gap-1">
                <SettingsRow label="API 키 변경" kind="chevron" onClick={unlessWaiting(onChangeKey)} />
                {account.kind === 'subKey' ? <SettingsRow label="API 키 삭제" kind="chevron" onClick={unlessWaiting(onDeleteKey)} /> : null}
              </div>
            </section>
          )}
        </div>
      )}
    </WebModal>
  )
}

/**
 * `API 키 삭제` 의 400 확인 창. 되돌릴 수 없어 큰 버튼이 `취소` 이고 삭제는 아래 빨간 글자다. 지우는 동안은 닫히지 않는다.
 *
 * @example <ApiKeyDeleteConfirm busy={deleting} onConfirm={remove} onClose={back} />
 */
export function ApiKeyDeleteConfirm({
  busy,
  onConfirm,
  onClose,
}: {
  readonly busy: boolean
  readonly onConfirm: () => void
  readonly onClose: () => void
}) {
  return (
    <NoticeModal
      icon={AlertTriangle}
      tone="rise"
      title={API_KEY_DELETE_COPY.title}
      description={API_KEY_DELETE_COPY.note}
      action={{ label: API_KEY_DELETE_COPY.keep, onClick: onClose, disabled: busy }}
      secondary={{ label: API_KEY_DELETE_COPY.remove, onClick: onConfirm, danger: true, busy, disabled: busy }}
      onClose={busy ? undefined : onClose}
    />
  )
}

/**
 * 넣은 키가 검증이나 서버 등록에 걸렸을 때의 400 알림. 키 입력 창 위에 서고, 닫으면 친 키가 남은 키 입력 창으로 돌아간다. 개발 단계 키는
 * 글 대신 `넣으신 키` · `필요한 키` 두 줄이다. 발급 안내 링크는 키를 새로 받아야 하는 이유(무효 키 · 개발 단계 키)에만 단다.
 *
 * @example {rejection === null ? null : <UnregistrableKeyNotice reason={rejection} onClose={() => setRejection(null)} />}
 */
export function UnregistrableKeyNotice({ reason, onClose }: { readonly reason: UnregistrableReason; readonly onClose: () => void }) {
  return (
    <NoticeModal
      icon={KeyRound}
      tone="rise"
      title={UNREGISTRABLE_KEY_TITLE}
      description={reason === 'developmentStage' ? undefined : UNREGISTRABLE_KEY_NOTES[reason]}
      content={
        reason === 'developmentStage' ? (
          <>
            <InsetRow label="넣으신 키" value="개발 단계" />
            <InsetRow label="필요한 키" value="서비스 단계" valueClassName="font-bold text-accent-ink" />
          </>
        ) : undefined
      }
      action={{ label: '다시 입력하기', onClick: onClose }}
      secondary={unregistrableNeedsGuide(reason) ? { label: 'API 키 발급 방법 보기', href: GUIDE_URL } : undefined}
      onClose={onClose}
    />
  )
}

/**
 * `API 키 추가` 로 넣은 키가 등록된 부계정의 키일 때 그 계정의 키를 바꿀지 묻는 400 창. 키 입력 창 위에 서고, 닫으면 키 입력 창으로
 * 돌아간다. 바꾸는 동안은 닫히지 않는다.
 *
 * @example <ReplaceExistingKeyNotice label="API 키 1 계정" busy={busy} onReplace={replace} onClose={back} />
 */
export function ReplaceExistingKeyNotice({
  label,
  busy,
  onReplace,
  onClose,
}: {
  /** 그 계정의 이름(`API 키 1 계정`) */
  readonly label: string
  readonly busy: boolean
  readonly onReplace: () => void
  readonly onClose: () => void
}) {
  return (
    <NoticeModal
      icon={KeyRound}
      tone="accent"
      title={REPLACE_EXISTING_KEY_COPY.title}
      description={replaceExistingKeyNoteOf(label)}
      action={{ label: REPLACE_EXISTING_KEY_COPY.action, onClick: onReplace, busy, disabled: busy }}
      onClose={busy ? undefined : onClose}
    />
  )
}

/**
 * 이 기기의 넥슨 계정이 5개일 때 `API 키 추가` 가 띄우는 400 알림.
 *
 * @example {limitOpen ? <AccountLimitNotice onClose={() => setLimitOpen(false)} /> : null}
 */
export function AccountLimitNotice({ onClose }: { readonly onClose: () => void }) {
  return (
    <NoticeModal
      icon={KeyRound}
      tone="accent"
      title={ACCOUNT_LIMIT_COPY.title}
      description={ACCOUNT_LIMIT_COPY.description}
      action={{ label: '확인', onClick: onClose }}
      onClose={onClose}
    />
  )
}
