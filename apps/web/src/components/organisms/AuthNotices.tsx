'use client'

import { GUIDE_URL } from '@maple-routine/core/constants/links'
import type { InvalidKeyDestination } from '@maple-routine/core/features/auth/key-problem'
import { AlertTriangle, CalendarClock, CircleUserRound, Gauge, KeyRound } from 'lucide-react'

import { InsetNote, InsetRow } from '../molecules/InsetRow'
import { TextLink } from '../molecules/TextLink'
import { NoticeModal } from './NoticeModal'

/*
 * 로그인과 저장된 키를 다루는 400 알림 창 다섯. 문구와 버튼은 앱의 같은 이름 모달과 같다.
 *
 * 닫기 X 는 앱과 같다. 개발 단계 키 · 동기화하지 못한 기록은 물러나도 되는 창이라 X 가 있다. 조회 실패 안내 · 호출 한도 초과 · 삭제
 * 예정 계정은 골라야 지나가는 창이라 X 가 없다. 닫으면 뒤의 페이지가 제 기능을 못 하거나 하던 일이 끝나지 않은 채 남는다.
 */

/**
 * 개발 단계 키를 넣었을 때. 주 버튼은 폼으로 돌아가는 것이고 발급 안내는 링크로 내린다.
 *
 * @example
 * <DevelopmentStageKeyNotice onClose={acknowledge} />
 */
export function DevelopmentStageKeyNotice({ onClose }: { readonly onClose: () => void }) {
  return (
    <NoticeModal
      icon={KeyRound}
      tone="accent"
      title="이 키로는 연결할 수 없습니다"
      description="넥슨 오픈 API에서 단계를 ‘서비스 단계’로 골라 키를 새로 발급받은 뒤 입력해주세요."
      content={
        // 두 칸이 붙어 있어야 두 낱말이 같은 축의 두 값으로 읽힌다.
        <>
          <InsetRow label="넣으신 키" value="개발 단계" />
          <InsetRow label="필요한 키" value="서비스 단계" valueClassName="font-bold text-accent-ink" />
        </>
      }
      action={{ label: '다시 입력하기', onClick: onClose }}
      secondary={{ label: '발급 방법 자세히 보기', href: GUIDE_URL }}
      onClose={onClose}
    />
  )
}

/**
 * 다른 사람으로 로그인할 때 앞 사람의 올리지 못한 기록을 버릴지. 되살릴 수 없어 안전한 `그만두기` 가 주 버튼이다.
 *
 * @example
 * <UnsyncedRecordsNotice count={3} onAnswer={answer} />
 */
export function UnsyncedRecordsNotice({ count, onAnswer }: { readonly count: number; readonly onAnswer: (discard: boolean) => void }) {
  return (
    <NoticeModal
      icon={AlertTriangle}
      tone="rise"
      title="동기화하지 못한 기록이 있습니다"
      content={
        <InsetNote>{`앞서 쓰던 계정의 기록 ${count}건을 아직 서버에 올리지 못했습니다. 버리고 로그인하면 이 기기에서 지워지고 되살릴 수 없습니다.`}</InsetNote>
      }
      action={{ label: '그만두기', onClick: () => onAnswer(false) }}
      secondary={{ label: '버리고 로그인', onClick: () => onAnswer(true), danger: true }}
      onClose={() => onAnswer(false)}
    />
  )
}

/** 무효 키 알림의 본문. 확인을 누르면 화면이 바뀌어서 다음에 무슨 일이 일어나는지 먼저 말한다 */
const INVALID_KEY_BODY: Record<InvalidKeyDestination, string> = {
  accounts: '이 키의 캐릭터를 추적에서 빼고 계정 관리로 이동합니다.',
  characterSetup: '이 키의 캐릭터를 추적에서 빼고 캐릭터 설정으로 이동합니다.',
  signIn: '키 입력 화면으로 이동합니다.',
}

/** 저장된 수단으로 앞으로 갈 수 없을 때. 무효 키는 확인 뒤 가는 곳을, 로그인 만료는 두 경우 모두 참인 처방을 말한다 */
export type ApiKeyIssue = { readonly kind: 'invalid'; readonly destination: InvalidKeyDestination } | { readonly kind: 'signInRequired' }

/**
 * 조회 실패 안내. 확인을 눌러야 지우고 옮긴다.
 *
 * @example
 * <ApiKeyIssueNotice issue={{ kind: 'signInRequired' }} onConfirm={confirm} />
 */
export function ApiKeyIssueNotice({ issue, onConfirm }: { readonly issue: ApiKeyIssue; readonly onConfirm: () => void }) {
  return issue.kind === 'invalid' ? (
    <NoticeModal
      icon={KeyRound}
      tone="rise"
      title="API 키가 더 이상 유효하지 않습니다"
      description={INVALID_KEY_BODY[issue.destination]}
      action={{ label: '확인', onClick: onConfirm }}
    />
  ) : (
    <NoticeModal
      icon={CircleUserRound}
      tone="rise"
      title="넥슨 로그인이 만료됐습니다"
      description="다시 로그인해주세요."
      action={{ label: '확인', onClick: onConfirm }}
    />
  )
}

/**
 * 저장된 키가 429 를 받았을 때. 키를 지우지 않고 다시 부를지 다른 키를 넣을지 고르게 한다.
 *
 * 첫 429 는 잠깐 몰린 것일 수 있어 `다시 시도` 가 앞이다. 다시 불러도 429 면 하루 한도에 걸린 개발 단계 키일 가능성이 커서 `다른 키 입력`
 * 이 앞으로 온다.
 *
 * @example
 * <RateLimitNotice attempt={1} canEnterOtherKey onRetry={retry} onEnterOtherKey={enterOtherKey} />
 */
export function RateLimitNotice({
  attempt,
  canEnterOtherKey,
  onRetry,
  onEnterOtherKey,
}: {
  /** 같은 키로 연달아 받은 429 의 차례(1부터) */
  readonly attempt: number
  readonly canEnterOtherKey: boolean
  readonly onRetry: () => void
  readonly onEnterOtherKey: () => void
}) {
  const retry = { label: '다시 시도', onClick: onRetry }
  const otherKey = { label: '다른 키 입력', onClick: onEnterOtherKey }
  const otherKeyFirst = canEnterOtherKey && attempt >= 2
  return (
    <NoticeModal
      icon={Gauge}
      tone="rise"
      title="호출 한도를 초과했습니다"
      content={
        <>
          <p className="flex items-center gap-2.5 rounded-[12px] bg-field px-3 py-2.5 text-sm text-text">
            <KeyRound size={18} strokeWidth={1.75} className="shrink-0 text-rise" aria-hidden="true" />
            서비스 단계 키인지 확인해주세요
          </p>
          <p className="rounded-[12px] bg-field px-3 py-2.5 text-sm text-text-muted">
            개발 단계 키라면 넥슨 오픈 API에서 ‘서비스 단계’ 키를 새로 발급받아 입력해주세요.
          </p>
          <TextLink href={GUIDE_URL} size="xs" className="self-end px-0.5 py-0.5">
            API 키 발급 방법 보기
          </TextLink>
        </>
      }
      action={otherKeyFirst ? otherKey : retry}
      secondary={!canEnterOtherKey ? undefined : otherKeyFirst ? retry : otherKey}
    />
  )
}

/**
 * 삭제를 예약한 계정으로 다시 들어왔을 때. 고르지 않고 닫으면 서버가 쓰기를 거절하는 채로 쓰게 되어 X 가 없다.
 *
 * @example
 * <AccountDeletionNotice dateText={deletionDateText(deletesAt)} busy={false} onCancelDeletion={cancel} onSignOut={signOut} />
 */
export function AccountDeletionNotice({
  dateText,
  busy,
  onCancelDeletion,
  onSignOut,
}: {
  readonly dateText: string
  readonly busy: boolean
  readonly onCancelDeletion: () => void
  readonly onSignOut: () => void
}) {
  return (
    <NoticeModal
      icon={CalendarClock}
      tone="accent"
      title="삭제 예정인 계정이에요"
      content={<InsetNote>{`${dateText}에 삭제돼요. 계속 쓰려면 삭제를 취소해 주세요.`}</InsetNote>}
      action={{ label: '삭제 취소', onClick: onCancelDeletion, busy, disabled: busy }}
      secondary={{ label: '로그아웃', onClick: onSignOut, disabled: busy }}
    />
  )
}
