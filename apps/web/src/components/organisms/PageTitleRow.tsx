'use client'

import type { FaqSheetContent } from '@maple-routine/core/types/faq'
import { ArrowLeft, CircleQuestionMark } from 'lucide-react'
import Link from 'next/link'
import { useState, type ReactNode } from 'react'

import { FaqModal } from './FaqModal'

const BACK_CLASS = 'mr-[3px] shrink-0 text-text hover:opacity-70'

/**
 * 페이지 본문 맨 위의 제목 줄. 앱의 `PageHeaderTitleRow` 자리다. 왼쪽에 굵은 24 제목과 그 페이지의 자주 묻는 질문을 여는 물음표, 오른쪽에
 * 세그먼트 · ＋ 같은 할 일을 둔다.
 *
 * 물음표는 문항 묶음이 없으면 그리지 않는다. 문항이 아직 없는 페이지에도 미리 달아 두는 입구라서다. `onFaq` 를 주면 창을 여기서 열지 않고
 * 그 함수를 부른다. 좁은 폭의 인벤토리처럼 연 창을 세어 휴대폰의 뒤로 가기로 닫는 페이지가 쓴다.
 *
 * `badge` 는 제목과 물음표 사이의 배지(MASPI 의 `beta`)다.
 *
 * `caption` 은 제목 아래 작은 한 줄(`12:34:56 기준`)이다. 있으면 오른쪽 할 일이 두 줄의 가운데가 아니라 제목 줄에 선다.
 *
 * `backHref` 를 주면 제목 앞에 그 주소로 가는 ← 가 선다. 더보기 아래의 설정처럼 상단 바에 자기 메뉴가 없는 페이지가 올라갈 곳이다.
 * `onBack` 을 주면 ← 가 주소로 가는 링크가 아니라 그 함수를 부르는 단추다. 좁은 폭의 MASPI 상세 페이지처럼 주소가 그대로인 페이지가
 * 목록으로 돌아갈 때 쓴다.
 *
 * `lead` 는 제목 묶음 바로 오른쪽에 붙는 조작(보스 수입의 기간 스테퍼)이다. 있으면 제목 묶음 · `lead` · 할 일이 모두 제목 묶음 두 줄의
 * 가운데에 선다. 그 조작은 기간이라 제목 묶음과 한 덩어리로 읽혀야 하고, 할 일과는 가운데 빈자리로 떨어진다.
 *
 * @example <PageTitleRow title="파티 스케줄" faq={useFaqSheet('appointments')}><Segment … /><AddMenu … /></PageTitleRow>
 * @example <PageTitleRow title="컨텐츠 스케줄러" faq={faq} caption={formatFetchedAt(fetchedAt)}><Segment … /></PageTitleRow>
 * @example <PageTitleRow title="보스 수입" faq={faq} caption={caption} lead={<PeriodStepper size="sm" … />}><Segment … /></PageTitleRow>
 * @example <PageTitleRow title="설정" faq={faq} backHref="/settings" />
 * @example <PageTitleRow title="MASPI" faq={faq} onBack={backToList} />
 */
export function PageTitleRow({
  title,
  faq,
  onFaq,
  badge,
  backHref,
  onBack,
  caption = '',
  lead,
  children,
}: {
  readonly title: string
  readonly faq: FaqSheetContent | null
  /** 물음표를 눌렀을 때. `faq` 대신 쓴다 */
  readonly onFaq?: () => void
  /** 제목 앞 ← 가 가는 주소 */
  readonly backHref?: string
  /** 제목 앞 ← 를 눌렀을 때. `backHref` 대신 쓴다 */
  readonly onBack?: () => void
  /** 제목 바로 오른쪽의 배지 */
  readonly badge?: ReactNode
  /** 제목 아래 한 줄. 빈 글자면 줄을 두지 않는다 */
  readonly caption?: string
  /** 제목 묶음 오른쪽에 붙는 조작 */
  readonly lead?: ReactNode
  readonly children?: ReactNode
}) {
  const [faqOpen, setFaqOpen] = useState(false)
  const openFaq = onFaq ?? (faq === null ? undefined : () => setFaqOpen(true))
  const heading = (
    <div className="flex min-w-0 items-center gap-[5px]">
      {backHref === undefined ? null : (
        <Link href={backHref} aria-label="뒤로" className={BACK_CLASS}>
          <ArrowLeft size={22} strokeWidth={2} aria-hidden="true" />
        </Link>
      )}
      {onBack === undefined ? null : (
        <button type="button" aria-label="뒤로" onClick={onBack} className={BACK_CLASS}>
          <ArrowLeft size={22} strokeWidth={2} aria-hidden="true" />
        </button>
      )}
      <h1 className="truncate text-2xl font-bold text-text">{title}</h1>
      {badge}
      {openFaq === undefined ? null : (
        <button
          type="button"
          aria-label="자주 묻는 질문"
          onClick={openFaq}
          className="shrink-0 text-text-muted opacity-70 hover:opacity-100"
        >
          <CircleQuestionMark size={18} strokeWidth={2} aria-hidden="true" />
        </button>
      )}
    </div>
  )
  const faqModal = faqOpen && faq !== null ? <FaqModal faq={faq} onClose={() => setFaqOpen(false)} /> : null
  if (lead !== undefined) {
    return (
      <div className="flex items-center gap-2.5">
        <div className="flex shrink-0 flex-col gap-0.5">
          {heading}
          {caption === '' ? null : <p className="text-xs text-text-subtle tabular-nums">{caption}</p>}
        </div>
        {/* 제목 묶음과 기간 사이. 줄 간격 10 에 12 를 더 띄운다 */}
        <span aria-hidden="true" className="w-3 shrink-0" />
        {lead}
        <span aria-hidden="true" className="min-w-0 flex-1" />
        {children}
        {faqModal}
      </div>
    )
  }
  return (
    <div className={`flex gap-2.5 ${caption === '' ? 'items-center' : 'items-start'}`}>
      {caption === '' ? (
        <div className="flex min-w-0 flex-1">{heading}</div>
      ) : (
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          {heading}
          <p className="text-xs text-text-subtle tabular-nums">{caption}</p>
        </div>
      )}
      {caption === '' ? children : <div className="flex shrink-0 items-center gap-2.5 pt-[3px]">{children}</div>}
      {faqModal}
    </div>
  )
}
