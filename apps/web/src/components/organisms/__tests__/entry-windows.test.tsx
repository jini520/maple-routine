// 로그인 · 온보딩 · 인증 알림 창의 틀. 단계를 바꿔도 같은 창인지, 닫기 X 가 앱과 같은 창에만 있는지, 토스트가 창 위에 서는지 본다.
import type { ToastItem } from '@maple-routine/core/features/toast/store'
import type { ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import {
  AccountDeletionNotice,
  ApiKeyIssueNotice,
  DevelopmentStageKeyNotice,
  RateLimitNotice,
  UnsyncedRecordsNotice,
} from '../AuthNotices'
import { OnboardingWaitWindow, OnboardingWindow } from '../OnboardingWindow'
import { NexonFinishingWindow, SignInWindow, type SignInStep } from '../SignInWindow'
import { ToastList } from '../ToastStack'

const noop = () => {}

/** 창 판의 폭 · 높이 클래스와 닫기 · 뒤로 단추가 있는지 */
function frame(element: ReactElement): { size: string; close: boolean; back: boolean } {
  const html = renderToStaticMarkup(element)
  const dialog = /role="dialog"[^>]*class="([^"]*)"/.exec(html)?.[1] ?? ''
  const size = ['w-', 'h-'].map((prefix) => dialog.split(' ').find((name) => name.startsWith(`${prefix}[`)) ?? '').join(' ')
  return { size, close: html.includes('aria-label="닫기"'), back: html.includes('aria-label="뒤로"') }
}

function signIn(step: SignInStep) {
  return (
    <SignInWindow
      step={step}
      nexonLoginEnabled
      onOpenFaq={noop}
      onClose={noop}
      onBack={noop}
      onNexonLogin={noop}
      onStartWithApiKey={noop}
      onContinueWithApiKey={noop}
      apiKeyForm={<form />}
    />
  )
}

describe('로그인 창', () => {
  // 창이 커지거나 움직이면 어디가 바뀌었는지 놓친다.
  it('로그인 · 경고 · 키 입력이 같은 크기의 480 창이고, 넥슨 로그인 마무리 창도 그 크기다', () => {
    const sizes = (['login', 'warning', 'key'] as const).map((step) => frame(signIn(step)).size)

    expect(new Set(sizes)).toEqual(new Set(['w-[480px] h-[424px]']))
    expect(frame(<NexonFinishingWindow />).size).toBe(sizes[0])
  })

  it('세 단계 모두 X 로 닫고, 뒤로는 경고와 키 입력에만 있다', () => {
    expect(frame(signIn('login'))).toMatchObject({ close: true, back: false })
    expect(frame(signIn('warning'))).toMatchObject({ close: true, back: true })
    expect(frame(signIn('key'))).toMatchObject({ close: true, back: true })
  })

  it('넥슨 로그인 마무리 창은 닫을 수 없다. 세션을 받는 몇 초 동안의 창이다', () => {
    expect(frame(<NexonFinishingWindow />).close).toBe(false)
  })
})

describe('온보딩 창', () => {
  const step = (
    <OnboardingWindow title="관리할 캐릭터를 선택해주세요" description="설명" onBack={noop} onOpenFaq={noop} action={{ label: '계속하기', onClick: noop }}>
      <div />
    </OnboardingWindow>
  )

  it('단계 창과 기다림 창이 같은 720 × 640 창이다', () => {
    expect(frame(step).size).toBe('w-[720px] h-[640px]')
    expect(frame(<OnboardingWaitWindow label="체크리스트를 준비하고 있어요" />).size).toBe(frame(step).size)
  })

  it('마쳐야 앱이 열려 X 가 없고, 뒤로만 있다', () => {
    expect(frame(step)).toMatchObject({ close: false, back: true })
    expect(frame(<OnboardingWaitWindow label="체크리스트를 준비하고 있어요" />).close).toBe(false)
  })
})

describe('인증 알림 창', () => {
  // 앱과 같다. 닫으면 뒤의 폼으로 돌아가는 창만 X 가 있고, 고르지 않고 닫으면 쓸 수 없게 되는 창은 없다.
  const notices: [string, ReactElement, boolean][] = [
    ['개발 단계 키', <DevelopmentStageKeyNotice key="dev" onClose={noop} />, true],
    ['동기화하지 못한 기록', <UnsyncedRecordsNotice key="unsynced" count={3} onAnswer={noop} />, true],
    ['조회 실패 안내', <ApiKeyIssueNotice key="invalid" issue={{ kind: 'invalid', destination: 'signIn' }} onConfirm={noop} />, false],
    ['로그인 만료', <ApiKeyIssueNotice key="expired" issue={{ kind: 'signInRequired' }} onConfirm={noop} />, false],
    ['호출 한도 초과', <RateLimitNotice key="rate" attempt={1} canEnterOtherKey onRetry={noop} onEnterOtherKey={noop} />, false],
    [
      '삭제 예정 계정',
      <AccountDeletionNotice key="deletion" dateText="2026년 12월 31일" busy={false} onCancelDeletion={noop} onSignOut={noop} />,
      false,
    ],
  ]

  it.each(notices)('%s 창은 400 이고 X 는 앱과 같다', (_name, element, closable) => {
    expect(frame(element)).toMatchObject({ size: expect.stringContaining('w-[400px]'), close: closable })
  })
})

describe('토스트', () => {
  it('창이 떠 있어도 창 위에 선다', () => {
    const toast: ToastItem = { id: 't1', variant: 'error', message: '넥슨 로그인에 실패했습니다', duration: null }
    const toastHtml = renderToStaticMarkup(<ToastList toasts={[toast]} onDismiss={noop} />)
    const windowHtml = renderToStaticMarkup(signIn('login'))
    const layer = (html: string) => Number(/\bz-(?:\[)?(\d+)/.exec(html)?.[1])

    expect(layer(toastHtml)).toBeGreaterThan(layer(windowHtml))
  })
})
