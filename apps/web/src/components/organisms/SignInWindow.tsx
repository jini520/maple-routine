'use client'

import { DATA_UTIL_LOGIN_URL } from '@maple-routine/core/constants/links'
import { AlertTriangle, KeyRound, Lock } from 'lucide-react'
import { useId, type ReactNode } from 'react'

import { IconBadge } from '../atoms/IconBadge'
import { Spinner } from '../atoms/Spinner'
import { IconButton } from '../atoms/IconButton'
import { ModalBackButton } from '../atoms/ModalBackButton'
import { NameLockup } from '../molecules/NameLockup'
import { NexonLoginButton } from '../molecules/NexonLoginButton'
import { TextLink } from '../molecules/TextLink'
import { useFrame } from '../../frame/use-frame'
import { ModalFrame } from './ModalFrame'

/** 로그인 창의 단계. 로그인 → API 키 경고 → API 키 입력이다 */
export type SignInStep = 'login' | 'warning' | 'key'

export interface SignInWindowProps {
  readonly step: SignInStep
  /** 넥슨 로그인 입구를 세우는가. 꺼져 있으면 넥슨 버튼이 없고 키 입력으로 경고 없이 간다 */
  readonly nexonLoginEnabled: boolean
  /** `자주 묻는 질문`. 문항이 없으면 `null` 이고 글자 버튼을 그리지 않는다 */
  readonly onOpenFaq: (() => void) | null
  readonly onClose: () => void
  readonly onBack: () => void
  readonly onNexonLogin: () => void
  /** 로그인 단계의 `API 키로 시작하기` */
  readonly onStartWithApiKey: () => void
  /** 경고 단계의 `그래도 API 키로 시작하기` */
  readonly onContinueWithApiKey: () => void
  /** 키 입력 단계의 폼 */
  readonly apiKeyForm: ReactNode
}

/**
 * 로그인 창. 로그인 · API 키 경고 · API 키 입력이 480 창 하나에서 내용만 바뀐다. 창이 커지거나 움직이면 어디가 바뀌었는지 놓치기 때문에,
 * 높이도 가장 긴 로그인 단계(424)로 둔다.
 *
 * 좁은 폭에서는 로그인 · 키 입력이 화면 전체를 덮는 페이지이고, 경고는 로그인 페이지 위의 창이다. 앱의 로그인 화면과 그 위의 경고
 * 모달과 같은 짜임이다. 경고 창은 다른 단계와 한 판을 쓰지 않아 높이가 내용을 따르고, 창 밖을 누르면 로그인 페이지로 돌아간다.
 *
 * 세 단계 모두 오른쪽 위 X 로 닫고 로그인 없이 홈을 계속 본다. 경고와 키 입력은 왼쪽 위 뒤로로 앞 단계에 간다.
 *
 * @example
 * <SignInWindow step={step} nexonLoginEnabled onOpenFaq={openFaq} onClose={close} … apiKeyForm={<ApiKeyForm … />} />
 */
export function SignInWindow(props: SignInWindowProps) {
  const titleId = useId()
  const page = useFrame() === 'phone'

  if (page) {
    const key = props.step === 'key'
    return (
      <>
        <ModalFrame width={480} phonePage label={key ? undefined : '로그인'} labelledBy={key ? titleId : undefined} onClose={props.onClose}>
          {key ? <KeyStep {...props} titleId={titleId} page /> : <LoginStep {...props} page />}
        </ModalFrame>
        {props.step === 'warning' ? (
          <ModalFrame width={480} labelledBy={titleId} onClose={props.onBack}>
            <WarningStep {...props} titleId={titleId} />
          </ModalFrame>
        ) : null}
      </>
    )
  }

  return (
    <ModalFrame
      width={480}
      label={props.step === 'login' ? '로그인' : undefined}
      labelledBy={props.step === 'login' ? undefined : titleId}
      onClose={props.onClose}
      className="h-[424px] rounded-[28px] px-[22px] pt-[22px] pb-3.5"
    >
      {props.step === 'login' ? (
        <LoginStep {...props} />
      ) : props.step === 'warning' ? (
        <WarningStep {...props} titleId={titleId} />
      ) : (
        <KeyStep {...props} titleId={titleId} />
      )}
    </ModalFrame>
  )
}

function LoginStep(
  props: SignInWindowProps & {
    /** 좁은 폭의 페이지인가. 내용을 세로 가운데에 두고 손으로 나눈 줄을 푼다 */
    readonly page?: boolean
  },
) {
  return (
    <>
      <div className="flex h-7 shrink-0 items-center">
        {props.onOpenFaq === null ? null : (
          <button type="button" onClick={props.onOpenFaq} className="py-1 text-sm font-semibold text-text-muted">
            자주 묻는 질문
          </button>
        )}
        <span className="flex-1" />
        <IconButton label="닫기" icon="x" onClick={props.onClose} />
      </div>
      <div className={`flex flex-1 flex-col items-center gap-8 ${props.page ? 'justify-center pb-7' : 'px-5 pt-12 pb-10'}`}>
        <div className="flex flex-col items-center gap-12">
          <NameLockup />
          {/* 두 줄이 한 문장이라 사이를 벌리지 않는다. 줄은 창 폭에 맞춰 손으로 나누고, 페이지는 폭대로 흐른다. 넥슨 로그인이 꺼져 있으면 없는 수단을 말하지 않는다. */}
          <p className="text-center text-sm break-keep text-text-muted">
            넥슨 Open API의 메이플스토리 스케줄러와 강화 기록을{props.page ? ' ' : <br />}
            {props.nexonLoginEnabled ? '불러오려면 넥슨 로그인이 필요해요.' : '불러오려면 API 키 입력이 필요해요.'}
          </p>
        </div>
        {props.nexonLoginEnabled ? (
          <div className="flex flex-col items-center gap-3">
            <NexonLoginButton onClick={props.onNexonLogin} className={`h-[46px] ${props.page ? 'w-full max-w-[420px]' : 'w-[342px]'}`} />
            <TextLink href={DATA_UTIL_LOGIN_URL} size="xs" className="px-3 py-0.5">
              게임 데이터 활용 로그인이란?
            </TextLink>
          </div>
        ) : null}
      </div>
      <button type="button" onClick={props.onStartWithApiKey} className="self-center px-3 py-2 text-xs text-text-muted">
        API 키로 시작하기
      </button>
    </>
  )
}

/** 경고 · 키 입력의 머리 한 줄. `‹` · 아이콘 배지 · 제목(`children`) · X 다 */
function StepHead({ onBack, onClose, children }: { readonly onBack: () => void; readonly onClose: () => void; readonly children: ReactNode }) {
  return (
    <div className="flex h-8 shrink-0 items-center gap-2">
      <ModalBackButton onClick={onBack} />
      {children}
      <span className="flex-1" />
      <IconButton label="닫기" icon="x" onClick={onClose} />
    </div>
  )
}

/** 키로 가기 전에 넥슨 로그인을 한 번 더 권하는 단계. 어떤 기능이 잠기는지는 적지 않는다. 목록이 정해지지 않아 적으면 거짓이 될 수 있다 */
function WarningStep(props: SignInWindowProps & { readonly titleId: string }) {
  return (
    <div className="flex flex-col gap-4">
      <StepHead onBack={props.onBack} onClose={props.onClose}>
        <IconBadge icon={AlertTriangle} tone="rise" size={32} />
        <h2 id={props.titleId} className="text-lg font-bold text-text">
          API 키로 시작할까요?
        </h2>
      </StepHead>
      <div className="flex flex-col gap-1.5">
        {/* 자물쇠인 것은 머리의 경고 삼각형과 겹치지 않게 하려는 것이다. 이 칸이 말하는 것은 잠긴 기능이다. */}
        <p className="flex items-center gap-2.5 rounded-[12px] bg-field px-3 py-2.5 text-sm break-keep text-text">
          <Lock size={18} strokeWidth={1.75} className="shrink-0 text-rise" aria-hidden="true" />
          일부 기능은 넥슨 로그인으로만 쓸 수 있어요
        </p>
        <p className="rounded-[12px] bg-field px-3 py-2.5 text-sm break-keep text-text-muted">앞으로 나오는 기능도 넥슨 로그인을 기준으로 만들어요.</p>
      </div>
      <div className="flex flex-col items-center gap-1">
        <NexonLoginButton onClick={props.onNexonLogin} className="h-12 w-full" />
        <button type="button" onClick={props.onContinueWithApiKey} className="px-3 pt-2.5 pb-0.5 text-xs text-text-muted">
          그래도 API 키로 시작하기
        </button>
      </div>
    </div>
  )
}

function KeyStep(
  props: SignInWindowProps & {
    readonly titleId: string
    /** 좁은 폭의 페이지인가. 열쇠 배지를 빼야 제목과 `일부 기능 제한` 이 한 줄에 든다 */
    readonly page?: boolean
  },
) {
  return (
    <div className="flex flex-col gap-4">
      <StepHead onBack={props.onBack} onClose={props.onClose}>
        {props.page ? null : <IconBadge icon={KeyRound} tone="accent" size={32} />}
        <h2 id={props.titleId} className="text-base font-bold whitespace-nowrap text-text">
          API 키로 시작하기
        </h2>
        {props.nexonLoginEnabled ? (
          <span className="flex items-center gap-1 rounded-full bg-rise-soft px-2 py-[3px] text-chip font-semibold whitespace-nowrap text-rise">
            <AlertTriangle size={12} strokeWidth={2} aria-hidden="true" />
            일부 기능 제한
          </span>
        ) : null}
      </StepHead>
      {props.apiKeyForm}
    </div>
  )
}

/**
 * 넥슨 로그인에서 돌아와 세션을 받는 동안의 480 창. 계정 관리의 넥슨 연동과 넥슨 화면에서 그만두고 돌아온 탭에 선다. 로그인 창의 새
 * 로그인은 이 창 대신 로그인 뒤 기록 받기 창(`SignInPullWindow`)이 선다. 기다리는 시간의 거의 전부가 기록 받기이고, 두 창을 차례로 세우면
 * 1초도 안 돼서 바뀌어 번쩍이기 때문이다.
 *
 * 로그인 창과 같은 크기라 같은 자리에 선다. 스피너와 글뿐이고 X 가 없다.
 *
 * @example
 * <NexonFinishingWindow />
 */
export function NexonFinishingWindow() {
  return (
    <ModalFrame width={480} label="넥슨 로그인을 마무리하고 있어요" className="h-[424px] items-center justify-center gap-3 rounded-[28px] p-[22px]">
      <Spinner size={24} />
      <p className="text-sm text-text-muted">넥슨 로그인을 마무리하고 있어요</p>
    </ModalFrame>
  )
}
