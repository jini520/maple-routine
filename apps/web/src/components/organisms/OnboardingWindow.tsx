'use client'

import { useId, type ReactNode } from 'react'

import { Button } from '../atoms/Button'
import { ModalBackButton } from '../atoms/ModalBackButton'
import { Spinner } from '../atoms/Spinner'
import { ModalFrame } from './ModalFrame'

/** 창 바닥의 주 버튼 */
export interface OnboardingAction {
  readonly label: string
  readonly onClick: () => void
  readonly disabled?: boolean
  readonly busy?: boolean
}

const FRAME_CLASS = 'gap-4 rounded-[28px] p-[22px]'
const WIDE_FRAME_CLASS = `h-[640px] ${FRAME_CLASS}`
/** 좁은 폭의 페이지. 여백과 바탕은 페이지가 정한다 */
const PAGE_CLASS = 'gap-4'

/**
 * 진입 온보딩의 창. 캐릭터 설정은 두 열이라 720 × 640 이고, MVP 등급 고르기 · 확인은 한 열 카드라 `width={480}` 으로 높이가 내용을
 * 따르는 480 이다. 같은 폭의 단계끼리는 창의 크기와 자리가 그대로다.
 *
 * 마쳐야 앱이 열려 닫기 X 가 없고 창 밖을 눌러도 닫히지 않는다. 위는 `‹` · 제목 · `자주 묻는 질문` 한 줄과 그 아래 설명, 아래는 주
 * 버튼이고 그 사이의 내용만 창 안에서 스크롤한다. 720 은 캐릭터 설정의 두 칸이 따로 굴러 본문을 굴리지 않는다. 본문이 통째로 구르면
 * 메이플 ID 고르개 얼굴의 머리가 본문 끝에서 잘린다.
 *
 * 좁은 폭에서는 화면 전체를 덮는 페이지다. 머리 줄에 `‹` 와 `자주 묻는 질문` 만 두고 제목은 그 아래 줄로 내린다. 앱 화면과 같은 짜임이고,
 * 한 줄에 두면 제목이 말줄임으로 잘린다.
 *
 * @example
 * <OnboardingWindow title="관리할 캐릭터를 선택해주세요" description="…" onBack={back} onOpenFaq={openFaq} action={{ label: '계속하기', onClick: next }}>…</OnboardingWindow>
 * @example <OnboardingWindow width={480} title="이 등급이 맞나요?" description="…" onBack={back} onOpenFaq={openFaq} action={…}>…</OnboardingWindow>
 */
export function OnboardingWindow({
  width = 720,
  title,
  description,
  onBack,
  onOpenFaq,
  action,
  children,
}: {
  readonly width?: 480 | 720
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
    <ModalFrame width={width} labelledBy={titleId} className={width === 720 ? WIDE_FRAME_CLASS : FRAME_CLASS} phonePage pageClassName={PAGE_CLASS}>
      <div className="flex h-7 shrink-0 items-center gap-1.5 phone:h-auto phone:flex-wrap phone:gap-y-2">
        <ModalBackButton
          onClick={() => {
            // 서버 답을 기다리는 동안에는 돌아가지 않는다. 돌아가면 끝난 저장이 돌아간 단계를 넘기거나 창을 내린다.
            if (action.busy !== true) onBack()
          }}
        />
        <span className="hidden flex-1 phone:block" />
        <h2 id={titleId} className="min-w-0 flex-1 truncate text-lg font-bold text-text phone:order-last phone:basis-full phone:whitespace-normal">
          {title}
        </h2>
        {onOpenFaq === null ? null : (
          <button type="button" onClick={onOpenFaq} className="shrink-0 py-1 text-sm font-semibold text-text-muted hover:text-text">
            자주 묻는 질문
          </button>
        )}
      </div>
      <p className="shrink-0 text-sm break-keep text-text-muted">{description}</p>
      {width === 720 ? (
        <div className="flex min-h-0 flex-1 flex-col">{children}</div>
      ) : (
        <div className="-mr-4 min-h-0 flex-1 overflow-y-auto pr-4">{children}</div>
      )}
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
    <ModalFrame width={720} label={label} className={`${WIDE_FRAME_CLASS} items-center justify-center`} phonePage pageClassName="items-center justify-center">
      <div role="status" aria-busy="true" className="flex flex-col items-center gap-3">
        <Spinner size={24} />
        <p className="text-sm text-text-muted">{label}</p>
      </div>
    </ModalFrame>
  )
}
