'use client'

import { useId, type ReactNode } from 'react'

import { Button } from '../atoms/Button'
import { IconButton } from '../atoms/IconButton'
import { Spinner } from '../atoms/Spinner'
import { ModalFrame } from './ModalFrame'

/** 창 바닥의 주 버튼 */
export interface OnboardingAction {
  readonly label: string
  readonly onClick: () => void
  readonly disabled?: boolean
  readonly busy?: boolean
}

const FRAME_CLASS = 'h-[640px] gap-4 rounded-[28px] p-[22px]'

/**
 * 진입 온보딩의 720 × 640 창. 캐릭터 설정 · MVP 등급 고르기 · MVP 등급 확인이 이 창 하나에서 내용만 바꾼다. 단계가 바뀌어도 창의
 * 크기와 자리는 그대로다.
 *
 * 마쳐야 앱이 열려 닫기 X 가 없고 창 밖을 눌러도 닫히지 않는다. 위는 왼쪽 뒤로 · 오른쪽 `자주 묻는 질문`, 아래는 주 버튼이고 그 사이의
 * 내용만 창 안에서 스크롤한다.
 *
 * @example
 * <OnboardingWindow title="관리할 캐릭터를 선택해주세요" description="…" onBack={back} onOpenFaq={openFaq} action={{ label: '계속하기', onClick: next }}>…</OnboardingWindow>
 */
export function OnboardingWindow({
  title,
  description,
  onBack,
  onOpenFaq,
  action,
  children,
}: {
  readonly title: string
  readonly description: string
  readonly onBack: () => void
  /** 그 단계의 FAQ 를 연다. 문항이 없으면 `null` 이고 버튼이 없다 */
  readonly onOpenFaq: (() => void) | null
  readonly action: OnboardingAction
  readonly children: ReactNode
}) {
  const titleId = useId()
  return (
    <ModalFrame width={720} labelledBy={titleId} className={FRAME_CLASS}>
      <div className="flex h-7 shrink-0 items-center">
        <IconButton label="뒤로" icon="back" onClick={onBack} />
        <span className="flex-1" />
        {onOpenFaq === null ? null : (
          <button type="button" onClick={onOpenFaq} className="py-1 text-sm font-bold text-text-muted hover:text-text">
            자주 묻는 질문
          </button>
        )}
      </div>
      <div className="flex shrink-0 flex-col gap-1">
        <h2 id={titleId} className="text-lg font-bold text-text">
          {title}
        </h2>
        <p className="text-sm text-text-muted">{description}</p>
      </div>
      <div className="-mr-4 min-h-0 flex-1 overflow-y-auto pr-4">{children}</div>
      <Button variant="primary" onClick={action.onClick} disabled={action.disabled} busy={action.busy} className="h-[43px] w-full shrink-0">
        {action.label}
      </Button>
    </ModalFrame>
  )
}

/**
 * 온보딩 창 자리의 기다림. 같은 720 × 640 창 가운데에 스피너와 글만 둔다. 캐릭터를 고른 뒤 체크리스트를 채우는 동안처럼 버튼을 누를 수
 * 없는 때다.
 *
 * @example <OnboardingWaitWindow label="체크리스트를 준비하고 있어요" />
 */
export function OnboardingWaitWindow({ label }: { readonly label: string }) {
  return (
    <ModalFrame width={720} label={label} className={`${FRAME_CLASS} items-center justify-center`}>
      <div role="status" aria-busy="true" className="flex flex-col items-center gap-3">
        <Spinner size={24} />
        <p className="text-sm text-text-muted">{label}</p>
      </div>
    </ModalFrame>
  )
}
