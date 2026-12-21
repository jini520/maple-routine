'use client'

import { NEXON_LOGIN_ENABLED } from '@maple-routine/core/features/auth/nexon-login-enabled'
import { loadSavedApiKey } from '@maple-routine/core/features/auth/saved-key'
import { useAuthStore } from '@maple-routine/core/features/auth/store'
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import { useSignInPullStore } from '@maple-routine/core/features/server-sync/sign-in-pull-progress'
import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'

import { ApiKeyForm } from '../../components/organisms/ApiKeyForm'
import { FaqModal } from '../../components/organisms/FaqModal'
import { SignInWindow, type SignInStep } from '../../components/organisms/SignInWindow'
import { startNexonRedirect } from '../../features/auth/nexon-redirect'
import { useFrame } from '../../frame/use-frame'
import { releasePageEntry, useBackClosesPage } from '../../navigation/back-closes-page'

/**
 * 로그인 창을 스토어에 잇는 자리. 단계는 창이 열려 있는 동안만 든다. 닫았다 다시 열면 로그인부터 보인다.
 *
 * 넥슨 로그인은 지금 탭을 넥슨으로 옮긴다. 키 로그인이 성공하면 창을 닫고, 진입 단계대로 온보딩 창이 서거나 today 로 간다.
 * 실패는 core 가 앱과 같은 토스트로 알리고 창은 그대로 둔다.
 *
 * 키 로그인이 기록을 받는 동안에는 로그인 창을 내리고 그 자리에 로그인 뒤 기록 받기 창(`SignInPullHost`)이 선다. 두 창을 겹치면 막이
 * 두 겹이 되고 높이가 다른 로그인 창이 뒤로 비친다.
 *
 * @example
 * <SignInHost onClose={close} />
 */
export function SignInHost({ onClose }: { readonly onClose: () => void }) {
  const [step, setStep] = useState<SignInStep>('login')
  const [faqOpen, setFaqOpen] = useState(false)
  const [savedKey, setSavedKey] = useState<string | null>(null)
  const faq = useFaqSheet('sign-in')
  const verifying = useAuthStore((state) => state.status === 'verifying')
  const pulling = useSignInPullStore((state) => state.phase !== 'idle')
  const pathname = usePathname()
  // 좁은 폭에서는 화면 전체를 덮는 페이지라 휴대폰의 뒤로 가기로 닫는다. 기록 받기 창이 서면 페이지가 내려가 더한 기록을 걷는다.
  useBackClosesPage(useFrame() === 'phone' && !pulling, onClose)
  useEffect(() => {
    if (pulling) releasePageEntry()
  }, [pulling])

  // 온보딩을 마치지 않고 로그아웃한 사람이 다시 열면 앞서 넣은 키가 칸에 있다.
  useEffect(() => {
    let alive = true
    void loadSavedApiKey().then((key) => {
      if (alive) setSavedKey(key)
    })
    return () => {
      alive = false
    }
  }, [])

  const nexonLogin = () => void startNexonRedirect({ fresh: true, returnTo: pathname })

  return (
    <>
      {pulling ? null : (
        <SignInWindow
          step={step}
          nexonLoginEnabled={NEXON_LOGIN_ENABLED}
          onOpenFaq={faq === null ? null : () => setFaqOpen(true)}
          onClose={onClose}
          onBack={() => setStep(step === 'key' && NEXON_LOGIN_ENABLED ? 'warning' : 'login')}
          onNexonLogin={nexonLogin}
          // 경고는 넥슨 로그인을 한 번 더 권하는 단계라, 넥슨 로그인이 없으면 거치지 않는다.
          onStartWithApiKey={() => setStep(NEXON_LOGIN_ENABLED ? 'warning' : 'key')}
          onContinueWithApiKey={() => setStep('key')}
          apiKeyForm={
            <ApiKeyForm
              key={savedKey ?? ''}
              initialApiKey={savedKey ?? undefined}
              submitting={verifying}
              // 온보딩 중에 다시 연 창은 진입 단계가 그대로일 수 있어 셸이 닫지 않는다. 받으면 스스로 닫는다.
              onSubmit={(apiKey) =>
                void useAuthStore
                  .getState()
                  .signIn(apiKey)
                  .then((signedIn) => {
                    if (signedIn) onClose()
                  })
              }
            />
          }
        />
      )}
      {faqOpen && faq !== null ? <FaqModal faq={faq} onClose={() => setFaqOpen(false)} /> : null}
    </>
  )
}
