'use client'

import type { AccountManageOpenRequest } from '@maple-routine/core/features/account-manage/open-request'
import { useAccountManageStore, type UnregistrableReason } from '@maple-routine/core/features/account-manage/store'
import { API_KEY_FORM_TITLES } from '@maple-routine/core/features/auth/api-key-titles'
import { NEXON_LOGIN_ENABLED } from '@maple-routine/core/features/auth/nexon-login-enabled'
import { useAuthStore } from '@maple-routine/core/features/auth/store'
import { useMapleIdNameOf, useMapleIdNamesStore } from '@maple-routine/core/features/maple-id/names'
import { useTutorialPage } from '@maple-routine/core/features/tutorial/use-tutorial-page'
import { useEffect, useState } from 'react'

import {
  AccountLimitNotice,
  AccountManageModal,
  AccountSettingsModal,
  ApiKeyDeleteConfirm,
  ReplaceExistingKeyNotice,
  UnregistrableKeyNotice,
} from '../../../components/organisms/AccountManageModals'
import { ApiKeyForm } from '../../../components/organisms/ApiKeyForm'
import { ApiKeyWindow } from '../../../components/organisms/ApiKeyWindow'
import { startNexonRedirect } from '../../../features/auth/nexon-redirect'
import { useFrame } from '../../../frame/use-frame'
import { ACCOUNT_MANAGE_HREF } from '../../../navigation/settings-links'

/** 지금 선 창. 계정 설정 · 키 변경 · 키 삭제 확인은 그 계정을 든다 */
export type AccountManageStep =
  | { readonly kind: 'list' }
  | { readonly kind: 'add' }
  | { readonly kind: 'detail'; readonly accountKey: string }
  | { readonly kind: 'change'; readonly accountKey: string }
  | { readonly kind: 'delete'; readonly accountKey: string }

/**
 * 맡긴 요청으로 처음 설 창. 계정이 정해져 있으면 계정 설정, 키 입력까지 맡겼으면 그 위의 키 입력이다. 맡긴 것이 없으면 목록이다.
 *
 * @example useState(() => firstAccountManageStep(request))
 */
export function firstAccountManageStep(request: AccountManageOpenRequest | null): AccountManageStep {
  if (request === null) return { kind: 'list' }
  if (request.accountKey === null) return { kind: 'list' }
  return request.openKeySheet ? { kind: 'change', accountKey: request.accountKey } : { kind: 'detail', accountKey: request.accountKey }
}

/**
 * 창을 닫으면 돌아갈 창. 키 추가는 목록으로, 키 변경 · 키 삭제 확인은 그 계정의 설정으로, 계정 설정은 목록으로 간다. 목록을 닫으면
 * `null` 이고 설정 페이지로 돌아간다.
 */
export function previousAccountManageStep(step: AccountManageStep): AccountManageStep | null {
  if (step.kind === 'list') return null
  if (step.kind === 'change' || step.kind === 'delete') return { kind: 'detail', accountKey: step.accountKey }
  return { kind: 'list' }
}

/**
 * 키 삭제의 결과로 설 창. 지웠으면 목록이다. 실패하면 묻는 창에 남아 바로 다시 누를 수 있고, 다른 기기 때문에 거절되면 다시 눌러도
 * 같은 답이라 그 계정의 설정으로 돌아간다.
 *
 * @example setStep((current) => stepAfterRemove(result, current))
 */
export function stepAfterRemove(result: 'removed' | 'failed' | 'rejected', step: AccountManageStep): AccountManageStep {
  if (result === 'removed') return { kind: 'list' }
  if (result === 'failed') return step
  return previousAccountManageStep(step) ?? { kind: 'list' }
}

/**
 * 설정의 계정 관리 창들과 그 배선. 검증 · 서버 등록 · 지우기는 앱의 계정 관리 화면과 같은 core `useAccountManageStore` 다.
 *
 * 창은 한 번에 하나다. 등록할 수 없는 키 · 이미 등록된 계정의 키 알림은 키 입력 창 위에 서서, 닫으면 친 키가 남은 키 입력 창이 다시
 * 보인다. 로그인하지 않은 사용자의 키(메인 키)를 바꾸는 것은 호출 한도 알림의 키 바꾸기와 같은 `replaceMainApiKey` 다. 그 키가 개발 단계
 * 키면 셸의 개발 단계 키 창이 알린다.
 *
 * @example {shown === 'accounts' ? <AccountManageHost key={requestKey} request={request} onOpenCharacters={openCharactersOf} onClose={closeAccounts} /> : null}
 */
export function AccountManageHost({
  request,
  onOpenCharacters,
  onClose,
}: {
  /** 다른 창이 맡긴 요청. 이 창을 처음 세울 자리만 정한다 */
  readonly request: AccountManageOpenRequest | null
  /** 새로 등록한 계정의 메이플 ID 를 고른 채 캐릭터 관리 창으로 넘어간다 */
  readonly onOpenCharacters: (mapleId: string) => void
  readonly onClose: () => void
}) {
  const view = useAccountManageStore((state) => state.view)
  const names = useMapleIdNamesStore((state) => state.names)
  const nameOf = useMapleIdNameOf()
  const [step, setStep] = useState<AccountManageStep>(() => firstAccountManageStep(request))
  const [submitting, setSubmitting] = useState(false)
  const [rejection, setRejection] = useState<UnregistrableReason | null>(null)
  const [replacing, setReplacing] = useState<{ readonly accountKey: string; readonly label: string; readonly apiKey: string } | null>(null)
  const [replaceBusy, setReplaceBusy] = useState(false)
  const [limitOpen, setLimitOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)

  // 창을 열 때마다 목록을 다시 읽는다. 다른 탭이나 키 알림이 계정을 바꿨을 수 있다.
  useEffect(() => {
    void useAccountManageStore.getState().load()
  }, [])

  useTutorialPage('accounts', { visible: step.kind === 'list', ready: view !== null, layout: useFrame() === 'phone' ? 'narrow' : 'wide' })

  const accountOf = (accountKey: string) => view?.accounts.find((one) => one.key === accountKey)

  const back = () => {
    const previous = previousAccountManageStep(step)
    if (previous === null) onClose()
    else setStep(previous)
  }

  const startAdding = () => {
    if (view?.canAdd === true) setStep({ kind: 'add' })
    else setLimitOpen(true)
  }

  const addKey = async (apiKey: string) => {
    setSubmitting(true)
    const result = await useAccountManageStore.getState().addKey(apiKey)
    setSubmitting(false)
    if (result.outcome === 'saved') {
      if (result.mapleIdToOpen === undefined) setStep({ kind: 'list' })
      else onOpenCharacters(result.mapleIdToOpen)
    } else if (result.outcome === 'rejected') setRejection(result.reason)
    else if (result.outcome === 'existing') setReplacing({ accountKey: result.accountKey, label: result.label, apiKey })
    else if (result.outcome === 'limit') {
      setStep({ kind: 'list' })
      setLimitOpen(true)
    }
  }

  const confirmReplace = async () => {
    if (replacing === null) return
    setReplaceBusy(true)
    const result = await useAccountManageStore.getState().replaceWithKey(replacing.accountKey, replacing.apiKey)
    setReplaceBusy(false)
    setReplacing(null)
    if (result.outcome === 'saved') setStep({ kind: 'list' })
    else if (result.outcome === 'rejected') setRejection(result.reason)
  }

  const changeKey = async (accountKey: string, apiKey: string) => {
    const account = accountOf(accountKey)
    if (account === undefined) return
    setSubmitting(true)
    if (account.kind === 'mainKey') {
      const replaced = await useAuthStore.getState().replaceMainApiKey(apiKey)
      setSubmitting(false)
      if (replaced !== 'replaced') return
      setStep({ kind: 'detail', accountKey })
      void useAccountManageStore.getState().load()
      return
    }
    const result = await useAccountManageStore.getState().changeKey(accountKey, apiKey)
    setSubmitting(false)
    if (result.outcome === 'saved') setStep({ kind: 'detail', accountKey })
    else if (result.outcome === 'rejected') setRejection(result.reason)
  }

  const removeAccount = async (accountKey: string) => {
    setDeleting(true)
    const result = await useAccountManageStore.getState().removeAccount(accountKey)
    setDeleting(false)
    setStep((current) => stepAfterRemove(result, current))
  }

  return (
    <>
      {step.kind === 'list' ? (
        <AccountManageModal
          view={view}
          nexonLoginEnabled={NEXON_LOGIN_ENABLED}
          nameOf={nameOf}
          onAdd={startAdding}
          onOpenAccount={(account) => setStep({ kind: 'detail', accountKey: account.key })}
          onLinkNexon={() => void startNexonRedirect({ fresh: false, returnTo: ACCOUNT_MANAGE_HREF })}
          onClose={back}
        />
      ) : null}
      {step.kind === 'detail' ? (
        <AccountSettingsModal
          account={accountOf(step.accountKey)}
          names={names}
          onSaveNames={(changes) => useMapleIdNamesStore.getState().save(changes)}
          onChangeKey={() => setStep({ kind: 'change', accountKey: step.accountKey })}
          onDeleteKey={() => setStep({ kind: 'delete', accountKey: step.accountKey })}
          onClose={back}
        />
      ) : null}
      {step.kind === 'add' ? (
        <ApiKeyWindow
          title={API_KEY_FORM_TITLES.add}
          form={<ApiKeyForm submitting={submitting} onSubmit={(apiKey) => void addKey(apiKey)} />}
          onClose={back}
        />
      ) : null}
      {step.kind === 'change' ? (
        <ApiKeyWindow
          title={API_KEY_FORM_TITLES.change}
          form={<ApiKeyForm submitting={submitting} onSubmit={(apiKey) => void changeKey(step.accountKey, apiKey)} />}
          onClose={back}
        />
      ) : null}
      {step.kind === 'delete' ? (
        <ApiKeyDeleteConfirm busy={deleting} onConfirm={() => void removeAccount(step.accountKey)} onClose={back} />
      ) : null}
      {rejection === null ? null : <UnregistrableKeyNotice reason={rejection} onClose={() => setRejection(null)} />}
      {replacing === null ? null : (
        <ReplaceExistingKeyNotice
          label={replacing.label}
          busy={replaceBusy}
          onReplace={() => void confirmReplace()}
          onClose={() => setReplacing(null)}
        />
      )}
      {limitOpen ? <AccountLimitNotice onClose={() => setLimitOpen(false)} /> : null}
    </>
  )
}
