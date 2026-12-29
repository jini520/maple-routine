// 로그인 · 온보딩 · 인증 알림 창의 틀. 단계를 바꿔도 같은 창인지, 닫기 X 가 앱과 같은 창에만 있는지, 토스트가 창 위에 서는지,
// 좁은 폭에서 로그인 · 온보딩이 페이지로 서는지 본다.
import type { ToastItem } from '@maple-routine/core/features/toast/store'
import type { ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { FrameScope } from '../../../frame/use-frame'

import {
  AccountDeletionNotice,
  ApiKeyIssueNotice,
  DevelopmentStageKeyNotice,
  RateLimitNotice,
  UnsyncedRecordsNotice,
} from '../AuthNotices'
import { OnboardingWaitWindow, OnboardingWindow } from '../OnboardingWindow'
import { PhoneFirstSyncWindow } from '../PhoneFirstSyncWindow'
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

/** 좁은 폭에서 그린 HTML */
function phone(element: ReactElement): string {
  return renderToStaticMarkup(<FrameScope value="phone">{element}</FrameScope>)
}

/** 판(`role="dialog"`)마다의 클래스 */
function dialogs(html: string): string[][] {
  return [...html.matchAll(/role="dialog"[^>]*class="([^"]*)"/g)].map((match) => match[1].split(' '))
}

/** 어두운 막 없이 화면을 채우는 페이지인가 */
function isPage(html: string): boolean {
  const panels = dialogs(html)
  return !html.includes('bg-scrim') && panels.length === 1 && !panels[0].some((name) => name.startsWith('rounded-'))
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

  it('캐릭터 설정 단계와 기다림 창이 같은 720 × 640 창이다', () => {
    expect(frame(step).size).toBe('w-[720px] h-[640px]')
    expect(frame(<OnboardingWaitWindow label="체크리스트를 준비하고 있어요" />).size).toBe(frame(step).size)
  })

  // MVP 카드는 한 열이라 720 × 640 에 펼치면 양옆과 아래가 빈다.
  it('MVP 단계 창은 높이를 굳히지 않은 480 창이다', () => {
    const mvp = (
      <OnboardingWindow width={480} title="이 등급이 맞나요?" description="설명" onBack={noop} onOpenFaq={noop} action={{ label: '시작하기', onClick: noop }}>
        <div />
      </OnboardingWindow>
    )

    expect(frame(mvp).size).toBe('w-[480px] ')
    expect(frame(mvp)).toMatchObject({ close: false, back: true })
  })

  it('마쳐야 앱이 열려 X 가 없고, 뒤로만 있다', () => {
    expect(frame(step)).toMatchObject({ close: false, back: true })
    expect(frame(<OnboardingWaitWindow label="체크리스트를 준비하고 있어요" />).close).toBe(false)
  })
})

describe('휴대폰 기록 먼저 올리기 창', () => {
  const guide = (notYet: boolean, checking = false) => (
    <PhoneFirstSyncWindow notYet={notYet} checking={checking} onRecheck={noop} onStartWithoutPhone={noop} />
  )
  const NOTE = '아직 휴대폰의 기록이 올라오지 않았어요.'

  // 캐릭터 설정 대신 서는 창이라 닫으면 갈 곳이 없다. 나가는 길은 `휴대폰 없이 웹에서 시작하기` 다.
  it('높이를 굳히지 않은 480 창이고 X 도 뒤로도 없다', () => {
    expect(frame(guide(false))).toEqual({ size: 'w-[480px] ', close: false, back: false })
  })

  it('안쪽 안내는 아직 없음에만 다시 확인 단추 위에 선다', () => {
    const still = renderToStaticMarkup(guide(true))

    expect(renderToStaticMarkup(guide(false))).not.toContain(NOTE)
    expect(still.indexOf(NOTE)).toBeGreaterThan(-1)
    expect(still.indexOf(NOTE)).toBeLessThan(still.indexOf('다시 확인'))
  })

  it('묻는 동안 다시 확인 단추가 대기한다', () => {
    const button = (html: string) => /<button[^>]*>(?:(?!<\/button>).)*다시 확인/s.exec(html)?.[0] ?? ''

    expect(button(renderToStaticMarkup(guide(false, true)))).toMatch(/aria-busy="true"|disabled=""/)
    expect(button(renderToStaticMarkup(guide(false)))).not.toMatch(/aria-busy="true"|disabled=""/)
  })
})

describe('좁은 폭', () => {
  // 휴대폰에서는 로그인 · 온보딩을 앱 화면처럼 페이지로 본다. 창으로 두면 어두운 막 너머로 홈이 비친다.
  it('로그인 · 키 입력 단계는 어두운 막과 둥근 판이 없는 페이지다', () => {
    expect(isPage(phone(signIn('login')))).toBe(true)
    expect(isPage(phone(signIn('key')))).toBe(true)
  })

  it('경고는 로그인 페이지 위의 480 창이고, 높이를 굳히지 않는다', () => {
    const html = phone(signIn('warning'))
    const [page, warning] = dialogs(html)

    expect(html).toContain('API 키로 시작할까요?')
    expect(html).toContain('넥슨 Open API의')
    expect(page.some((name) => name.startsWith('rounded-'))).toBe(false)
    expect(warning).toContain('w-[480px]')
    expect(warning.some((name) => name.startsWith('h-['))).toBe(false)
  })

  it('온보딩의 캐릭터 설정 · 기다림 · MVP 단계도 페이지다', () => {
    const setup = (
      <OnboardingWindow title="관리할 캐릭터를 선택해주세요" description="설명" onBack={noop} onOpenFaq={noop} action={{ label: '계속하기', onClick: noop }}>
        <div />
      </OnboardingWindow>
    )
    const mvp = (
      <OnboardingWindow width={480} title="이 등급이 맞나요?" description="설명" onBack={noop} onOpenFaq={noop} action={{ label: '시작하기', onClick: noop }}>
        <div />
      </OnboardingWindow>
    )

    expect(isPage(phone(setup))).toBe(true)
    expect(isPage(phone(<OnboardingWaitWindow label="체크리스트를 준비하고 있어요" />))).toBe(true)
    expect(isPage(phone(mvp))).toBe(true)
  })

  it('넥슨 로그인 마무리와 휴대폰 기록 먼저 올리기는 창으로 남는다', () => {
    expect(phone(<NexonFinishingWindow />)).toContain('bg-scrim')
    expect(phone(<PhoneFirstSyncWindow notYet={false} checking={false} onRecheck={noop} onStartWithoutPhone={noop} />)).toContain('bg-scrim')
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

  it('화면 위 가운데에 쌓인다', () => {
    const toast: ToastItem = { id: 't1', variant: 'success', message: '결과를 저장했어요', duration: 2000 }
    const stack = /^<div class="([^"]*)"/.exec(renderToStaticMarkup(<ToastList toasts={[toast]} onDismiss={noop} />))?.[1].split(' ') ?? []

    expect(stack).toEqual(expect.arrayContaining(['fixed', 'top-4', 'items-center']))
    expect(stack.some((name) => name.startsWith('bottom-'))).toBe(false)
  })

  it('긴 문구는 자르지 않고 낱말 단위로 줄을 바꾼다', () => {
    const message = '아직 서버에 올리지 못한 기록이 있어 지우지 못했습니다. 잠시 뒤 다시 시도해 주세요.'
    const html = renderToStaticMarkup(<ToastList toasts={[{ id: 't1', variant: 'error', message, duration: null }]} onDismiss={noop} />)
    const text = new RegExp(`<p class="([^"]*)">${message}</p>`).exec(html)?.[1].split(' ') ?? []

    expect(text).toContain('break-keep')
    expect(text).not.toContain('truncate')
  })

  it('판은 상태와 상관없이 팝오버 색이고, 상태는 아이콘 원의 색으로 가른다', () => {
    const variants = ['success', 'info', 'error'] as const
    const parts = variants.map((variant) => {
      const html = renderToStaticMarkup(<ToastList toasts={[{ id: variant, variant, message: '문구', duration: null }]} onDismiss={noop} />)
      const card = /role="(?:alert|status)" class="([^"]*)"/.exec(html)?.[1] ?? ''
      const badge = /<span aria-hidden="true" class="([^"]*rounded-full[^"]*)"/.exec(html)?.[1] ?? ''
      return { card, badge }
    })

    for (const { card } of parts) expect(card.split(' ')).toContain('bg-popover')
    expect(new Set(parts.map(({ badge }) => badge)).size).toBe(variants.length)
  })
})
