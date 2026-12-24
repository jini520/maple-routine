'use client'

import { useAppEntryStore, type AppEntryStore } from '@maple-routine/core/features/app-entry/store'
import { useApiKeyNotice } from '@maple-routine/core/features/auth/use-api-key-notice'
import { historyFloorDateKey } from '@maple-routine/core/features/cashbook/range'
import { useCharacterManage } from '@maple-routine/core/features/character-manage/use-character-manage'
import { useCharacterSelectionStore } from '@maple-routine/core/features/character-selection/store'
import { useDataStartChoice } from '@maple-routine/core/features/data-start-date/choice'
import { DATA_START_DESCRIPTION, DATA_START_TITLE } from '@maple-routine/core/features/data-start-date/copy'
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import { useMvpAskStore, type MvpAskAccount } from '@maple-routine/core/features/mvp-grade/flow-store'
import { useMvpOnboardingDraft } from '@maple-routine/core/features/mvp-grade/onboarding-draft'
import {
  askPhoneFirstSync,
  recheckPhoneFirstSync,
  resetPhoneFirstSyncGuide,
  startWithoutPhone,
  usePhoneFirstSyncGuideStore,
} from '@maple-routine/core/features/server-sync/phone-first-sync-guide'
import { useToastStore } from '@maple-routine/core/features/toast/store'
import { getCurrentKstDateKey } from '@maple-routine/core/lib/scheduler/reset-clock'
import type { FaqSheetContent } from '@maple-routine/core/types/faq'
import { useEffect, useState } from 'react'

import { CharacterSetupColumns } from '../../components/organisms/CharacterSetupColumns'
import { DataStartDateRow } from '../../components/organisms/DataStartDateModals'
import { FaqModal } from '../../components/organisms/FaqModal'
import { MvpConfirmCard, MvpPickCard, MvpWeeklyOffRow } from '../../components/organisms/MvpGradeCards'
import { OnboardingWaitWindow, OnboardingWindow } from '../../components/organisms/OnboardingWindow'
import { PhoneFirstSyncWindow } from '../../components/organisms/PhoneFirstSyncWindow'

/** 온보딩 창의 단계. 앱의 온보딩 화면 넷과 같은 차례다 */
type OnboardingView = 'characterSetup' | 'mvpPick' | 'mvpConfirm' | 'dataStartDate'

const START_LABEL = '적용 시작일'

/** 그 단계의 FAQ 를 여는 함수. 문항이 없으면 `null` 이다 */
function useFaqOpener(faq: FaqSheetContent | null, open: (faq: FaqSheetContent) => void): (() => void) | null {
  return faq === null ? null : () => open(faq)
}

interface StepProps {
  readonly onBack: () => void
  readonly onNext: () => void
  readonly onOpenFaq: (faq: FaqSheetContent) => void
}

/** MVP 등급 단계를 건너뛰거나 마친 뒤 기록 시작일 단계로 가는 함수 */
type ToDataStart = () => void

/** 캐릭터 설정. 앱의 `CharacterSetupScreen` 과 같은 저장 순서와 대기 두 단이다 */
function CharacterSetupStep({
  onBack,
  onNext,
  onOpenFaq,
  onBackToSignIn,
  onDataStart,
}: StepProps & { readonly onBackToSignIn: () => void; readonly onDataStart: ToDataStart }) {
  // 진입 뒤 캐릭터 관리와 같은 일을 하는 단계라 같은 FAQ 를 보인다.
  const openFaq = useFaqOpener(useFaqSheet('settings-characters'), onOpenFaq)
  const manage = useCharacterManage()
  const [phase, setPhase] = useState<'idle' | 'saving' | 'seeding'>('idle')

  // 429 만 넘긴다. 401 은 방금 넣은 키가 나쁘다는 뜻이라 이 창의 실패로 남아 `다시 시도` 를 준다.
  useApiKeyNotice(manage.rosterError?.kind === 'rateLimited' ? manage.rosterError : null)
  useApiKeyNotice(manage.accountsError?.kind === 'rateLimited' ? manage.accountsError : null)

  const submit = async () => {
    const representativeOcid = manage.representativeOcid
    setPhase('saving')
    try {
      const next = await useAppEntryStore.getState().completeCharacterSetup(manage.selectedOcids, () => setPhase('seeding'))
      // 대표는 목록을 저장한 뒤에 쓴다. 먼저 쓰면 목록 저장이 아직 목록에 없는 대표를 지운다. 대표는 표식뿐이라 실패는 삼킨다.
      await useCharacterSelectionStore
        .getState()
        .setRepresentative(representativeOcid)
        .catch(() => {})
      if (next === 'mvpGrade') onNext()
      if (next === 'dataStartDate') onDataStart()
    } finally {
      setPhase('idle')
    }
  }

  // 체크리스트를 채우는 동안은 고른 캐릭터 수만큼 걸려, 버튼 스피너로는 멈춘 것처럼 보인다.
  if (phase === 'seeding') return <OnboardingWaitWindow label="체크리스트를 준비하고 있어요" />

  return (
    <OnboardingWindow
      title="관리할 캐릭터를 선택해주세요"
      description="선택한 캐릭터만 스케줄러 목록에 표시됩니다. 최소 한 개는 선택해주세요."
      onBack={onBack}
      onOpenFaq={openFaq}
      action={{
        label: '계속하기',
        onClick: () => void submit(),
        disabled: manage.selectedOcids.length === 0,
        busy: phase === 'saving',
      }}
    >
      <CharacterSetupColumns manage={manage} onBackToSignIn={onBackToSignIn} />
    </OnboardingWindow>
  )
}

/** 모든 메이플 ID 의 등급을 고르는 단계. 앱의 `MvpGradePickScreen` 과 같다 */
function MvpPickStep({ onBack, onNext, onOpenFaq, onDataStart }: StepProps & { readonly onDataStart: ToDataStart }) {
  const openFaq = useFaqOpener(useFaqSheet('settings-mvp-grade'), onOpenFaq)
  const ask = useMvpAskStore((state) => state.ask)
  const accounts = useMvpAskStore((state) => state.accounts)
  const savedWeeklyOff = useMvpAskStore((state) => state.weeklyOff)
  const grades = useMvpOnboardingDraft((state) => state.grades)
  const starts = useMvpOnboardingDraft((state) => state.starts)
  const today = getCurrentKstDateKey(new Date())

  // 캐릭터 설정이 막 끝났거나 페이지를 다시 열었으면 물을 것을 잰다. 물을 ID 가 없으면 이 단계를 끝내고, 기록 시작일을 물으면 그 단계로 간다.
  useEffect(() => {
    if (useMvpAskStore.getState().ask !== null) return
    const finishIfNothing = () => {
      const next = useMvpAskStore.getState().ask
      if (next !== null && next.kind !== 'weekly') return
      void useAppEntryStore
        .getState()
        .finishMvpOnboarding()
        .then((stage) => {
          if (stage === 'dataStartDate') onDataStart()
        })
    }
    void useMvpAskStore.getState().evaluate(new Date()).then(finishIfNothing, finishIfNothing)
    // 열 때 한 번 잰다. 단계를 옮기는 함수는 창이 사는 동안 같은 일을 한다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const accountKey = accounts.map((account) => account.accountId).join(',')
  useEffect(() => {
    // 같은 ID 들이면 초안을 다시 채우지 않는다. 배열 참조가 아니라 ID 로 본다.
    if (accountKey !== '') useMvpOnboardingDraft.getState().seed(accountKey.split(','), today, savedWeeklyOff)
  }, [accountKey, today, savedWeeklyOff])

  const ready = ask !== null && ask.kind !== 'weekly' && accounts.length > 0

  return (
    <OnboardingWindow
      width={480}
      title="MVP 등급을 알려주세요"
      description="고른 캐릭터의 메이플 ID마다 골라 주세요. 고르지 않으면 일반으로 계산해요."
      onBack={onBack}
      onOpenFaq={openFaq}
      action={{ label: '다음', onClick: onNext, disabled: !ready }}
    >
      {ready ? (
        <div className="flex flex-col gap-4">
          {accounts.map((account) => (
            <MvpPickCard
              key={account.accountId}
              account={account}
              grade={grades[account.accountId] ?? 'normal'}
              onGrade={(grade) => useMvpOnboardingDraft.getState().setGrade(account.accountId, grade)}
              start={starts[account.accountId] ?? today}
              startLabel={START_LABEL}
              floorDate={historyFloorDateKey(today)}
              today={today}
              onStart={(dateKey) => useMvpOnboardingDraft.getState().setStart(account.accountId, dateKey)}
            />
          ))}
        </div>
      ) : (
        <div role="status" aria-busy="true" className="flex h-full min-h-[200px] items-center justify-center text-sm text-text-muted">
          불러오고 있어요
        </div>
      )}
    </OnboardingWindow>
  )
}

/**
 * 고른 등급을 보이고 저장하는 단계. 앱의 `MvpGradeConfirmScreen` 과 같다. 단추는 기록 시작일 단계가 뒤에 있으면 `다음`, 이 단계가
 * 마지막이면 `시작하기` 다.
 *
 * @param accounts 고르기에서 넘어올 때의 목록. 저장이 스토어를 비운 뒤에도 카드가 남고, 기록 시작일 단계에서 돌아와도 같은 카드가 선다
 */
function MvpConfirmStep({ accounts, onBack, onNext, onOpenFaq }: StepProps & { readonly accounts: readonly MvpAskAccount[] }) {
  const openFaq = useFaqOpener(useFaqSheet('mvp-grade-confirm'), onOpenFaq)
  const asksDataStartDate = useAppEntryStore((state) => state.asksDataStartDate)
  const grades = useMvpOnboardingDraft((state) => state.grades)
  const starts = useMvpOnboardingDraft((state) => state.starts)
  const weeklyOff = useMvpOnboardingDraft((state) => state.weeklyOff)
  const [busy, setBusy] = useState(false)
  const today = getCurrentKstDateKey(new Date())

  const start = async () => {
    setBusy(true)
    try {
      const saved = await useMvpAskStore.getState().complete(
        {
          choices: accounts.map((account) => ({
            accountId: account.accountId,
            grade: grades[account.accountId] ?? 'normal',
            startDate: starts[account.accountId] ?? today,
            changed: true,
          })),
          weeklyOff,
          bulkApply: false,
        },
        new Date(),
      )
      if (!saved) return
      const stage = await useAppEntryStore.getState().finishMvpOnboarding()
      if (stage === 'dataStartDate') onNext()
    } catch {
      useToastStore.getState().showError('저장하지 못했습니다')
    } finally {
      setBusy(false)
    }
  }

  return (
    <OnboardingWindow
      width={480}
      title="이 등급이 맞나요?"
      description="경매장 수수료와 스타포스 비용을 이 등급으로 계산해요."
      onBack={onBack}
      onOpenFaq={openFaq}
      action={{ label: asksDataStartDate ? '다음' : '시작하기', onClick: () => void start(), busy }}
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-3">
          {accounts.map((account) => (
            <MvpConfirmCard
              key={account.accountId}
              account={account}
              grade={grades[account.accountId] ?? 'normal'}
              start={starts[account.accountId] ?? today}
              startLabel={START_LABEL}
            />
          ))}
        </div>
        <MvpWeeklyOffRow checked={weeklyOff} onChange={(next) => useMvpOnboardingDraft.getState().setWeeklyOff(next)} />
      </div>
    </OnboardingWindow>
  )
}

/** 온보딩 마지막 단계의 기록 시작일. 앱의 `DataStartDateScreen` 과 같다. FAQ 는 두지 않는다 */
function DataStartStep({ onBack }: { readonly onBack: () => void }) {
  const choice = useDataStartChoice(null)
  const [busy, setBusy] = useState(false)

  const start = async () => {
    setBusy(true)
    try {
      await useAppEntryStore.getState().finishDataStartOnboarding(choice.selected)
    } catch {
      useToastStore.getState().showError('저장하지 못했습니다')
    } finally {
      setBusy(false)
    }
  }

  return (
    <OnboardingWindow
      width={480}
      title={DATA_START_TITLE}
      description={DATA_START_DESCRIPTION}
      onBack={onBack}
      onOpenFaq={null}
      action={{ label: '시작하기', onClick: () => void start(), disabled: choice.range === null && !choice.failed, busy }}
    >
      <DataStartDateRow dateKey={choice.selected} range={choice.range} onAskRange={choice.askRange} onChange={choice.setSelected} />
    </OnboardingWindow>
  )
}

function firstView(stage: AppEntryStore['stage']): OnboardingView {
  if (stage === 'mvpGrade') return 'mvpPick'
  if (stage === 'dataStartDate') return 'dataStartDate'
  return 'characterSetup'
}

/**
 * 휴대폰이 아직 기록을 올리지 않은 기존 사용자의 안내 창. 휴대폰을 보다가 탭으로 돌아오면 저절로 다시 묻는다. 탭이 보이게 되는 것과
 * 창이 포커스를 받는 것을 함께 듣는다. 탭을 띄워 둔 채 휴대폰을 본 사용자는 탭이 다시 보이게 되지 않는다.
 */
function PhoneFirstSyncStep() {
  const notYet = usePhoneFirstSyncGuideStore((state) => state.notYet)
  const checking = usePhoneFirstSyncGuideStore((state) => state.checking)

  useEffect(() => {
    const onReturn = () => {
      if (document.visibilityState === 'visible') void recheckPhoneFirstSync('return')
    }
    document.addEventListener('visibilitychange', onReturn)
    window.addEventListener('focus', onReturn)
    return () => {
      document.removeEventListener('visibilitychange', onReturn)
      window.removeEventListener('focus', onReturn)
    }
  }, [])

  return (
    <PhoneFirstSyncWindow
      notYet={notYet}
      checking={checking}
      onRecheck={() => void recheckPhoneFirstSync('button')}
      onStartWithoutPhone={startWithoutPhone}
    />
  )
}

/**
 * 진입 온보딩 창을 스토어에 잇는 자리. 진입 단계가 캐릭터 설정이나 MVP 등급인 동안 비로그인 홈 위에 선다.
 *
 * 앱의 온보딩 스택과 같은 차례다. 캐릭터 설정의 뒤로는 로그인 창을 연다(로그인 화면 위에 캐릭터 설정이 서는 앱과 같다). MVP 등급
 * 고르기의 뒤로는 캐릭터 설정, 확인의 뒤로는 고르기다. 기록 시작일의 뒤로는 MVP 등급 확인이고, 그 단계를 건너뛰었거나 페이지를 다시
 * 열어 이 단계부터 섰으면 캐릭터 설정이다. 페이지를 다시 열면 저장된 단계에서 잇는다. 앱이 열리면(`ready`) 셸이 이 창을 내리고 today
 * 로 보낸다.
 *
 * 캐릭터 설정부터 세울 때는 서버에 먼저 묻는다. 휴대폰이 아직 기록을 올리지 않은 기존 사용자면 캐릭터 설정 대신 안내 창을 세운다.
 * 묻는 동안은 아무 창도 세우지 않는다. 캐릭터 설정을 먼저 세우면 답이 온 뒤 안내 창으로 바뀌며 번쩍인다. MVP 등급부터 세울 때는
 * 캐릭터 설정을 이미 저장해 묻지 않는다.
 *
 * @example <OnboardingHost onBackToSignIn={openSignIn} />
 */
export function OnboardingHost({ onBackToSignIn }: { readonly onBackToSignIn: () => void }) {
  const [view, setView] = useState<OnboardingView>(() => firstView(useAppEntryStore.getState().stage))
  // MVP 등급 확인에 넘어간 목록. 없으면 그 단계를 지나지 않았다.
  const [confirmAccounts, setConfirmAccounts] = useState<readonly MvpAskAccount[] | null>(null)
  const [asks] = useState(() => view === 'characterSetup')
  const guide = usePhoneFirstSyncGuideStore((state) => state.view)
  const [faq, setFaq] = useState<FaqSheetContent | null>(null)

  useEffect(() => {
    if (asks) void askPhoneFirstSync()
    return resetPhoneFirstSyncGuide
  }, [asks])

  // 묻기 전 첫 그림 · 묻는 중 · 올라온 기록을 받는 중(받기 창만 선다)에는 아무 창도 세우지 않는다.
  const holding = asks && (guide === 'idle' || guide === 'asking' || guide === 'pulling')

  return (
    <>
      {holding ? null : asks && guide === 'guide' ? (
        <PhoneFirstSyncStep />
      ) : view === 'characterSetup' ? (
        <CharacterSetupStep
          onBack={onBackToSignIn}
          onNext={() => setView('mvpPick')}
          onDataStart={() => setView('dataStartDate')}
          onOpenFaq={setFaq}
          onBackToSignIn={onBackToSignIn}
        />
      ) : view === 'mvpPick' ? (
        <MvpPickStep
          onBack={() => setView('characterSetup')}
          onNext={() => {
            setConfirmAccounts(useMvpAskStore.getState().accounts)
            setView('mvpConfirm')
          }}
          onDataStart={() => setView('dataStartDate')}
          onOpenFaq={setFaq}
        />
      ) : view === 'mvpConfirm' ? (
        <MvpConfirmStep
          accounts={confirmAccounts ?? []}
          onBack={() => setView('mvpPick')}
          onNext={() => setView('dataStartDate')}
          onOpenFaq={setFaq}
        />
      ) : (
        <DataStartStep onBack={() => setView(confirmAccounts === null ? 'characterSetup' : 'mvpConfirm')} />
      )}
      {faq === null ? null : <FaqModal faq={faq} onClose={() => setFaq(null)} />}
    </>
  )
}
