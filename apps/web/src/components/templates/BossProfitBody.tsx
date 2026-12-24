'use client'

import type { BossCycle } from '@maple-routine/core/types'
import type { FaqSheetContent } from '@maple-routine/core/types/faq'
import { Leaf } from 'lucide-react'
import Link from 'next/link'
import type { ReactNode } from 'react'

import { CHARACTER_MANAGE_HREF } from '../../navigation/settings-links'
import { ProfitIcon } from '../atoms/icons'
import { Spinner } from '../atoms/Spinner'
import { FailedNotice, NoticeRow } from '../molecules/NoticeRow'
import { PeriodStepper, type StepperAction } from '../molecules/PeriodStepper'
import { Segment } from '../molecules/Segment'
import { PageTitleRow } from '../organisms/PageTitleRow'

const TABS: readonly BossCycle[] = ['weekly', 'monthly']
const TAB_LABELS: Record<BossCycle, string> = { weekly: '주간', monthly: '월간' }

/** 제목 줄의 값. 기간 스테퍼 · 아이템 가격 입력 · 보스 관리 · 주간/월간 탭이다 */
export interface ProfitHeadView {
  readonly tab: BossCycle
  readonly onSelectTab: (tab: BossCycle) => void
  readonly period: {
    readonly primary: string
    readonly secondary: string
    readonly prev: StepperAction
    readonly next: StepperAction
    readonly jumpForward: StepperAction
  }
  /** 아이템 가격 입력 창을 여는 버튼(`DropPriceButton`) 자리. 주간 탭에만 서고 월간 탭이면 `null` 이다 */
  readonly dropPrice: ReactNode
  /** 고른 캐릭터의 보스 관리 창을 여는 일. 고를 수 있는 캐릭터가 없으면 `null` 이고 버튼이 서지 않는다 */
  readonly onManage: (() => void) | null
}

/**
 * 본문의 상태.
 *
 * - `no-characters`: 추적 캐릭터가 없다. 기간 · 탭 없이 고르러 가는 안내다
 * - `loading`: 이 기간을 아직 읽지 못했거나 창 동기화를 기다린다
 * - `failed`: 카드가 하나도 없는데 기간을 불러오지 못했다. 카드가 있으면 실패는 토스트가 알린다
 * - `no-kills`: 확정된 빈 기간이다
 * - `cards`: 총 수입 요약 · 왼쪽 레일 · 오른쪽 상세. 고를 수 있는 캐릭터가 없으면 상세가 `null` 이다
 */
export type BossProfitBodyState =
  | { readonly kind: 'no-characters' }
  | { readonly kind: 'loading'; readonly message: string }
  | { readonly kind: 'failed'; readonly onRetry: () => void }
  | { readonly kind: 'no-kills' }
  | { readonly kind: 'cards'; readonly summary: ReactNode; readonly rail: ReactNode; readonly detail: ReactNode | null }

function StateBody({ state }: { readonly state: Exclude<BossProfitBodyState, { kind: 'cards' }> }) {
  switch (state.kind) {
    case 'no-characters':
      return (
        <NoticeRow
          icon={Leaf}
          tone="accent"
          title="추적 중인 캐릭터가 없습니다"
          description="설정에서 캐릭터를 선택하면 수입 현황을 확인할 수 있습니다"
          action={
            <Link href={CHARACTER_MANAGE_HREF} className="flex h-9 shrink-0 items-center rounded-full bg-accent px-3.5 text-sm font-bold text-on-accent">
              캐릭터 선택하러 가기
            </Link>
          }
        />
      )
    case 'loading':
      return (
        <div className="flex flex-col items-center gap-3 rounded-[24px] bg-panel px-4 py-8">
          <Spinner />
          <p className="text-xs text-text-muted">{state.message}</p>
        </div>
      )
    case 'failed':
      return <FailedNotice title="이 기간을 불러오지 못했습니다" onRetry={state.onRetry} />
    case 'no-kills':
      return <NoticeRow icon={ProfitIcon} tone="accent" title="아직 처치한 보스가 없습니다" description="보스를 처치하면 수입이 자동으로 집계됩니다" />
  }
}

/**
 * 보스 수입 본문. 앱의 `BossProfitScreen` 과 같은 값 · 같은 흐름이다. 앱은 캐릭터 카드를 펼쳐 보스 줄을 보지만, 웹은 넓은 화면을 살려 왼쪽
 * 레일에서 캐릭터를 고르고 오른쪽 상세에 그 캐릭터의 줄을 두 열로 펼친다.
 *
 * 제목 줄은 제목 · 기간 스테퍼 · (빈자리) · 아이템 가격 입력 · 보스 관리 · 주간/월간 탭이다. 추적 캐릭터가 없으면 제목만 선다. 고를 기간이 없다.
 *
 * @example <BossProfitBody faq={faq} caption={caption} head={head} state={state} />
 */
export function BossProfitBody({
  faq,
  caption,
  head,
  state,
}: {
  readonly faq: FaqSheetContent | null
  /** 실시간 값을 받은 시각(`12:34:56 기준`). 모르면 빈 글자 */
  readonly caption: string
  readonly head: ProfitHeadView
  readonly state: BossProfitBodyState
}) {
  const noCharacters = state.kind === 'no-characters'
  return (
    <div className="flex flex-col gap-4">
      {noCharacters ? (
        <PageTitleRow title="보스 수입" faq={faq} />
      ) : (
        <PageTitleRow
          title="보스 수입"
          faq={faq}
          caption={caption}
          lead={<PeriodStepper size="sm" {...head.period} />}
        >
          {head.dropPrice}
          {head.onManage === null ? null : (
            <button type="button" onClick={head.onManage} className="shrink-0 text-11 font-bold whitespace-nowrap text-text-muted hover:text-text">
              보스 관리
            </button>
          )}
          <Segment label="보스 수입 주기" size="md" options={TABS} selected={head.tab} onSelect={head.onSelectTab} labelOf={(tab) => TAB_LABELS[tab]} />
        </PageTitleRow>
      )}
      {state.kind === 'cards' ? (
        <>
          {state.summary}
          <div className="flex items-start gap-4">
            <ul aria-label="캐릭터" className="flex w-[360px] shrink-0 flex-col gap-2.5">
              {state.rail}
            </ul>
            {state.detail}
          </div>
        </>
      ) : (
        <StateBody state={state} />
      )}
    </div>
  )
}
