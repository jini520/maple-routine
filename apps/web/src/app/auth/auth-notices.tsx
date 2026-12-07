'use client'

import { accountKeyOfApiKey, useAccountManageOpenStore } from '@maple-routine/core/features/account-manage/open-request'
import { API_KEY_FORM_TITLES } from '@maple-routine/core/features/auth/api-key-titles'
import { cancelPendingAccountDeletion, deletionDateText, pendingAccountDeletion } from '@maple-routine/core/features/auth/account-deletion'
import type { InvalidKeyDestination } from '@maple-routine/core/features/auth/key-problem'
import type { ApiKeyNotice } from '@maple-routine/core/features/auth/state'
import { useAuthStore } from '@maple-routine/core/features/auth/store'
import { useUnsyncedPromptStore } from '@maple-routine/core/features/auth/unsynced-prompt'
import { pullRefresh } from '@maple-routine/core/features/refresh/pull'
import { useToastStore } from '@maple-routine/core/features/toast/store'
import { useEffect, useState } from 'react'

import { ApiKeyForm } from '../../components/organisms/ApiKeyForm'
import { ApiKeyWindow } from '../../components/organisms/ApiKeyWindow'
import {
  AccountDeletionNotice,
  ApiKeyIssueNotice,
  DevelopmentStageKeyNotice,
  RateLimitNotice,
  UnsyncedRecordsNotice,
} from '../../components/organisms/AuthNotices'

/**
 * 저장된 키로 조회가 막힌 것을 알리는 창. 조회 실패 안내 · 호출 한도 초과와, 한도 알림의 `다른 키 입력` 이 여는 키 바꾸기 창을 든다.
 * 앱의 `ApiKeyNoticeModal` 과 같은 흐름이다.
 *
 * 부계정 키의 `다른 키 입력` 은 계정 관리의 그 계정에서 키를 바꾸게 보낸다. 셸이 설정 페이지로 보내고, 설정 페이지가 그 계정의 계정 설정
 * 창과 키 입력 창을 연다.
 */
export function ApiKeyNoticeHost() {
  const notice = useAuthStore((state) => state.apiKeyNotice)
  const [replacing, setReplacing] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const invalid = notice?.kind === 'invalid' ? notice : null
  const rateLimited = notice?.kind === 'rateLimited' ? notice : null
  const destination = useNoticeAnswer(invalid, (one) => useAuthStore.getState().invalidKeyDestination(one.apiKey))
  const keyRole = useNoticeAnswer(rateLimited, (one) => useAuthStore.getState().rateLimitedKeyRole(one.apiKey))

  const retry = () => {
    useAuthStore.getState().retryRateLimitNotice()
    void pullRefresh()
  }

  const enterOtherKey = () => {
    const apiKey = rateLimited?.apiKey ?? null
    useAuthStore.getState().retryRateLimitNotice()
    if (keyRole === 'main' || apiKey === null) {
      setReplacing(true)
      return
    }
    void accountKeyOfApiKey(apiKey).then((accountKey) => {
      if (accountKey !== null) useAccountManageOpenStore.getState().open({ accountKey, openKeySheet: true })
    })
  }

  const replace = async (apiKey: string) => {
    setSubmitting(true)
    const result = await useAuthStore.getState().replaceMainApiKey(apiKey)
    setSubmitting(false)
    if (result !== 'replaced') return
    setReplacing(false)
    void pullRefresh()
  }

  return (
    <>
      {rateLimited === null ? null : (
        <RateLimitNotice
          attempt={rateLimited.attempt ?? 1}
          canEnterOtherKey={keyRole !== null}
          onRetry={retry}
          onEnterOtherKey={enterOtherKey}
        />
      )}
      {notice?.kind === 'signInRequired' ? (
        <ApiKeyIssueNotice issue={{ kind: 'signInRequired' }} onConfirm={() => void useAuthStore.getState().confirmApiKeyNotice()} />
      ) : null}
      {/* 가는 곳이 정해지기 전에는 그리지 않는다. 읽던 본문이 바뀌면 안 된다. */}
      {invalid !== null && destination !== null ? (
        <ApiKeyIssueNotice
          issue={{ kind: 'invalid', destination: destination satisfies InvalidKeyDestination }}
          onConfirm={() => void useAuthStore.getState().confirmApiKeyNotice()}
        />
      ) : null}
      {replacing ? (
        <ApiKeyWindow
          title={API_KEY_FORM_TITLES.replace}
          form={<ApiKeyForm submitting={submitting} onSubmit={(apiKey) => void replace(apiKey)} />}
          onClose={() => setReplacing(false)}
        />
      ) : null}
    </>
  )
}

/**
 * 알림 하나에 묻는 비동기 답. 그 알림의 것일 때만 돌려준다. 다음 알림의 답이 오기 전에 앞 알림의 답이 남으면 안 된다.
 */
function useNoticeAnswer<T>(notice: ApiKeyNotice | null, ask: (notice: ApiKeyNotice) => Promise<T>): T | null {
  const [answered, setAnswered] = useState<{ readonly notice: ApiKeyNotice; readonly value: T } | null>(null)
  useEffect(() => {
    if (notice === null) return
    let alive = true
    void ask(notice).then((value) => {
      if (alive) setAnswered({ notice, value })
    })
    return () => {
      alive = false
    }
    // 묻는 함수는 부를 때마다 새로 만들어진다. 알림이 바뀔 때만 다시 묻는다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [notice])
  return notice !== null && answered?.notice === notice ? answered.value : null
}

/** 개발 단계 키를 넣었을 때의 창. 로그인 창 · 키 바꾸기 창 위에 선다 */
export function DevelopmentStageKeyHost() {
  const blocked = useAuthStore((state) => state.developmentStageBlocked)
  if (!blocked) return null
  return <DevelopmentStageKeyNotice onClose={() => useAuthStore.getState().acknowledgeDevelopmentStageKey()} />
}

/** 다른 사람으로 로그인할 때 앞 사람의 올리지 못한 기록을 묻는 창 */
export function UnsyncedRecordsHost() {
  const count = useUnsyncedPromptStore((state) => state.count)
  const answer = useUnsyncedPromptStore((state) => state.answer)
  if (count === null) return null
  return <UnsyncedRecordsNotice count={count} onAnswer={answer} />
}

/** 삭제를 예약한 계정으로 다시 들어온 사람에게 취소를 묻는 창. 페이지를 열 때와 로그인할 때 모두 한 번 묻는다 */
export function AccountDeletionHost() {
  const signedIn = useAuthStore((state) => state.status === 'signedIn')
  const [deletesAt, setDeletesAt] = useState<Date | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!signedIn) return
    let alive = true
    void pendingAccountDeletion().then((date) => {
      if (alive) setDeletesAt(date)
    })
    return () => {
      alive = false
    }
  }, [signedIn])

  if (!signedIn || deletesAt === null) return null

  const cancel = async () => {
    setBusy(true)
    const cancelled = await cancelPendingAccountDeletion()
    setBusy(false)
    if (cancelled) setDeletesAt(null)
    else useToastStore.getState().showError('삭제를 취소하지 못했습니다. 잠시 뒤 다시 시도해 주세요.')
  }

  return (
    <AccountDeletionNotice
      dateText={deletionDateText(deletesAt)}
      busy={busy}
      onCancelDeletion={() => void cancel()}
      onSignOut={() => {
        setDeletesAt(null)
        void useAuthStore.getState().signOut()
      }}
    />
  )
}
