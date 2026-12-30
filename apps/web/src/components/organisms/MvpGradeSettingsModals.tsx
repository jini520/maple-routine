'use client'

import {
  MVP_GRADE_DELETE_COPY,
  MVP_GRADE_EDIT_COPY,
  MVP_GRADE_LOAD_FAILED,
  MVP_GRADE_REMOVE_LINE,
  mvpGradeDeleteNoteOf,
} from '@maple-routine/core/features/mvp-grade/settings-copy'
import type { MvpGradeAccountView } from '@maple-routine/core/features/mvp-grade/settings-store'
import { formatDayLabel } from '@maple-routine/core/lib/calendar'
import { mvpBenefitText, type MvpGradeKey } from '@maple-routine/core/lib/mvp/grades'
import type { MvpGradeEntry } from '@maple-routine/core/lib/mvp/history'
import type { FaqSheetContent } from '@maple-routine/core/types/faq'
import { AlertTriangle, ChevronRight } from 'lucide-react'
import { Fragment, useState, type ReactNode } from 'react'

import { SectionTitle } from '../atoms/SectionTitle'
import { Switch } from '../atoms/Switch'
import { ErrorState } from '../molecules/ErrorState'
import { GradeTimelineRow } from '../molecules/GradeTimelineRow'
import { LoadingState } from '../molecules/LoadingState'
import { ModalActions } from '../molecules/ModalActions'
import { MvpGradeGrid, MvpPlate } from '../molecules/MvpGrade'
import { FaqModal } from './FaqModal'
import { MvpAccountIdentity, StartDateRow } from './MvpGradeCards'
import { NoticeModal } from './NoticeModal'
import { WebModal } from './WebModal'

/** 창과 그 위에 여는 FAQ 창. 물음표는 FAQ 가 있을 때만 선다 */
function WithFaq({
  faq,
  children,
}: {
  readonly faq: FaqSheetContent | null
  readonly children: (openFaq: (() => void) | undefined) => ReactNode
}) {
  const [open, setOpen] = useState(false)
  return (
    <>
      {children(faq === null ? undefined : () => setOpen(true))}
      {faq !== null && open ? <FaqModal faq={faq} onClose={() => setOpen(false)} /> : null}
    </>
  )
}

/** 목록 창의 ID 카드 하나. 머리 · 지금 등급 한 줄 · `이력 N건 보기` 다 */
function AccountCard({
  account,
  onChange,
  onOpenHistory,
}: {
  readonly account: MvpGradeAccountView
  readonly onChange: () => void
  readonly onOpenHistory: () => void
}) {
  const current = account.history[account.history.length - 1]
  return (
    <section className="flex flex-col gap-1.5">
      <div className="px-1 pt-0.5 pb-1">
        <MvpAccountIdentity
          account={account}
          trailing={
            <button type="button" onClick={onChange} className="shrink-0 py-1 text-xs font-semibold text-accent-ink hover:underline">
              변경
            </button>
          }
        />
      </div>
      {current === undefined ? null : (
        <div className="rounded-[10px] bg-field px-3">
          <GradeTimelineRow entry={current} isNow connector={false} plateHeight={16} />
        </div>
      )}
      <button
        type="button"
        onClick={onOpenHistory}
        className="flex items-center justify-between rounded-[10px] bg-field px-3 py-2.5 text-left hover:bg-hover"
      >
        <span className="text-xs font-bold text-text-muted">{`이력 ${account.history.length}건 보기`}</span>
        <ChevronRight size={16} strokeWidth={2} className="text-text-muted" aria-hidden="true" />
      </button>
    </section>
  )
}

/**
 * 설정의 `MVP 등급` 480 창. 앱의 MVP 등급 페이지와 같은 내용이다. 메이플 ID 마다 머리와 `변경` · 지금 등급 한 줄 · `이력 N건 보기` 가
 * 서고, 맨 아래가 `매주 등급 확인` 스위치다. 이력을 다 펼치지 않는 것은 이력이 쌓이면 창이 끝없이 길어져서다.
 *
 * 읽지 못하면 다시 시도를 둔다. 실패를 빈 목록으로 보이면 ID 가 없는 것처럼 읽힌다.
 *
 * @example <MvpGradeListModal status={status} accounts={accounts} weeklyOff={weeklyOff} faq={faq} … onClose={close} />
 */
export function MvpGradeListModal({
  status,
  accounts,
  weeklyOff,
  faq,
  onRetry,
  onChange,
  onOpenHistory,
  onWeeklyCheck,
  onClose,
}: {
  readonly status: 'idle' | 'loading' | 'ready' | 'failed'
  readonly accounts: readonly MvpGradeAccountView[]
  /** 저장된 `앞으로 등급은 직접 바꿀게요`. 스위치는 그 반대다 */
  readonly weeklyOff: boolean
  readonly faq: FaqSheetContent | null
  readonly onRetry: () => void
  readonly onChange: (accountId: string) => void
  readonly onOpenHistory: (accountId: string) => void
  readonly onWeeklyCheck: (on: boolean) => void
  readonly onClose: () => void
}) {
  return (
    <WithFaq faq={faq}>
      {(openFaq) => (
        <WebModal title="MVP 등급" width={480} onClose={onClose} onOpenFaq={openFaq}>
          <div className="flex flex-col gap-4">
            {status === 'ready' ? (
              <div className="flex flex-col gap-3">
                {accounts.map((account) => (
                  <AccountCard
                    key={account.accountId}
                    account={account}
                    onChange={() => onChange(account.accountId)}
                    onOpenHistory={() => onOpenHistory(account.accountId)}
                  />
                ))}
              </div>
            ) : status === 'failed' ? (
              <ErrorState
                title={MVP_GRADE_LOAD_FAILED.title}
                description={MVP_GRADE_LOAD_FAILED.description}
                action={{ label: '다시 시도', onClick: onRetry }}
              />
            ) : (
              <LoadingState message="불러오고 있어요" />
            )}
            <button
              type="button"
              role="switch"
              aria-checked={!weeklyOff}
              onClick={() => onWeeklyCheck(weeklyOff)}
              className="flex items-center gap-2 rounded-[10px] bg-field px-3.5 py-3 text-left hover:bg-hover"
            >
              <span className="min-w-0 flex-1 text-sm font-semibold text-text">매주 등급 확인</span>
              <Switch on={!weeklyOff} size="md" />
            </button>
          </div>
        </WebModal>
      )}
    </WithFaq>
  )
}

/**
 * 메이플 ID 하나의 `MVP 등급 이력` 480 창. 앱의 ID 이력 페이지와 같은 내용이다. 위 카드가 지금 등급 · 혜택 · 시작 날짜와 `등급 변경`
 * 이고, 아래가 이력 전체의 타임라인이다. 해가 바뀌는 자리에 연도 줄이 서서 길어져도 어디쯤인지 읽힌다. 줄을 누르면 그 기록을 고친다.
 *
 * @example <MvpGradeHistoryModal account={account} faq={faq} onChange={openChange} onEdit={openEdit} onClose={backToList} />
 */
export function MvpGradeHistoryModal({
  account,
  faq,
  onChange,
  onEdit,
  onClose,
}: {
  readonly account: MvpGradeAccountView
  readonly faq: FaqSheetContent | null
  readonly onChange: () => void
  /** 줄을 눌렀을 때. 그 줄의 시작일 */
  readonly onEdit: (startDate: string) => void
  readonly onClose: () => void
}) {
  const current = account.history[account.history.length - 1]
  const newestFirst = [...account.history].reverse()
  return (
    <WithFaq faq={faq}>
      {(openFaq) => (
        <WebModal title="MVP 등급 이력" width={480} onClose={onClose} onOpenFaq={openFaq}>
          <div className="flex flex-col gap-4">
            <section className="flex flex-col gap-2">
              <div className="px-1 pt-0.5">
                <MvpAccountIdentity account={account} />
              </div>
              {current === undefined ? null : (
                <div className="flex flex-col gap-1.5 rounded-[10px] bg-field px-3 py-2.5">
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-text-muted">지금 등급</span>
                    <MvpPlate grade={current.grade} height={18} />
                  </div>
                  <p className="text-xs text-text-muted">{mvpBenefitText(current.grade)}</p>
                  <p className="text-11 text-text-muted">{`${formatDayLabel(current.startDate)}부터`}</p>
                </div>
              )}
              <button type="button" onClick={onChange} className="rounded-full bg-field px-4 py-2 text-xs font-semibold text-text hover:bg-hover">
                등급 변경
              </button>
            </section>
            <section className="flex flex-col gap-2">
              <SectionTitle>{`이력 ${account.history.length}건`}</SectionTitle>
              <div className="rounded-[14px] bg-field px-5 py-1.5">
                {newestFirst.map((entry, index) => {
                  const year = entry.startDate.slice(0, 4)
                  const newYear = index === 0 || newestFirst[index - 1]?.startDate.slice(0, 4) !== year
                  return (
                    <Fragment key={entry.startDate}>
                      {newYear ? (
                        <p className={`pl-[22px] text-11 font-bold text-text-muted ${index === 0 ? 'pt-1 pb-0.5' : 'pt-3 pb-0.5'}`}>{year}</p>
                      ) : null}
                      <GradeTimelineRow
                        entry={entry}
                        isNow={index === 0}
                        connector={index < newestFirst.length - 1}
                        plateHeight={15}
                        onClick={() => onEdit(entry.startDate)}
                      />
                    </Fragment>
                  )
                })}
              </div>
            </section>
          </div>
        </WebModal>
      )}
    </WithFaq>
  )
}

/**
 * 등급 변경 · 기록 고치기 480 창. 앱의 두 시트와 같은 내용이다. 시작일 줄 · 일곱 칸 격자 · 혜택 한 줄 · 고른 날의 뜻 한 줄이고 바닥이
 * `저장` 이다. 기록 고치기는 그 아래에 `이 기록 지우기` 가 선다.
 *
 * 확인 단계가 없는 것은 저장하면 뒤의 창이 결과를 보여서다. 시작일은 넓은 창의 머리에 닫기가 서서 본문 첫 줄에 둔다.
 *
 * @param kind `change` 는 등급 변경, `edit` 는 기록 고치기
 * @example <MvpGradeEditModal kind="change" date={today} min={floor} max={today} initialGrade={grade} onSave={save} onClose={back} />
 */
export function MvpGradeEditModal({
  kind,
  date: initialDate,
  min,
  max,
  initialGrade,
  onSave,
  onDelete,
  onClose,
}: {
  readonly kind: 'change' | 'edit'
  /** 처음 고른 시작일 */
  readonly date: string
  /** 고를 수 있는 가장 이른 날 */
  readonly min: string
  /** 고를 수 있는 가장 늦은 날 */
  readonly max: string
  readonly initialGrade: MvpGradeKey
  /** 고른 날과 등급을 적는다. 끝나면 부르는 쪽이 창을 닫는다 */
  readonly onSave: (date: string, grade: MvpGradeKey) => Promise<void>
  /** 기록 고치기의 `이 기록 지우기` */
  readonly onDelete?: () => void
  readonly onClose: () => void
}) {
  const copy = MVP_GRADE_EDIT_COPY[kind]
  const [date, setDate] = useState(initialDate)
  const [grade, setGrade] = useState<MvpGradeKey>(initialGrade)
  const [saving, setSaving] = useState(false)

  const save = async () => {
    setSaving(true)
    try {
      await onSave(date, grade)
    } finally {
      setSaving(false)
    }
  }
  /** 서버 답을 기다리는 동안에는 닫지 않는다. 닫으면 늦게 끝난 저장이 그사이 연 창을 바꾼다 */
  const close = () => {
    if (!saving) onClose()
  }

  return (
    <WebModal
      title={copy.title}
      width={480}
      onClose={close}
      footer={
        <ModalActions
          action={{ label: '저장', onClick: () => void save(), busy: saving }}
          secondary={onDelete === undefined ? undefined : { label: MVP_GRADE_REMOVE_LINE, onClick: onDelete, danger: true, disabled: saving }}
        />
      }
    >
      <div className="flex flex-col gap-3">
        <StartDateRow label="시작일" dateKey={date} min={min} max={max} onChange={setDate} />
        <MvpGradeGrid selected={grade} onSelect={setGrade} />
        <p className="px-1 text-xs text-text-muted">{mvpBenefitText(grade)}</p>
        <p className="px-1 text-xs text-text-muted">{copy.description}</p>
      </div>
    </WebModal>
  )
}

/**
 * 등급 기록 지우기 확인(400). 되돌릴 수 없어 주 버튼이 `그대로 두기` 이고 지우기는 아래 빨간 글자다. 안전한 쪽을 채운 버튼이 가리키게
 * 하려는 것이다.
 *
 * @example <MvpGradeDeleteConfirm entry={entry} busy={removing} onConfirm={remove} onClose={backToHistory} />
 */
export function MvpGradeDeleteConfirm({
  entry,
  busy = false,
  onConfirm,
  onClose,
}: {
  readonly entry: MvpGradeEntry
  /** 지우기를 서버가 받기를 기다리는 중. 그동안 창을 닫을 수 없다 */
  readonly busy?: boolean
  readonly onConfirm: () => void
  readonly onClose: () => void
}) {
  return (
    <NoticeModal
      icon={AlertTriangle}
      tone="rise"
      title={MVP_GRADE_DELETE_COPY.title}
      description={mvpGradeDeleteNoteOf(entry)}
      action={{ label: MVP_GRADE_DELETE_COPY.keep, onClick: onClose, disabled: busy }}
      secondary={{ label: MVP_GRADE_DELETE_COPY.remove, onClick: onConfirm, danger: true, busy }}
      onClose={busy ? undefined : onClose}
    />
  )
}
