'use client'

import {
  acceptSharePercentText,
  crystalPayoutMeso,
  sharePercentText,
  sharesFromPercentText,
} from '@maple-routine/core/lib/boss/party-shares'
import { auctionFeePercentOf, type MvpGradeKey } from '@maple-routine/core/lib/mvp/grades'
import type { BossPartyShareColumns } from '@maple-routine/core/storage/boss-party-settings'
import type { BossDifficulty } from '@maple-routine/core/types'
import { X } from 'lucide-react'
import { useId, useState, type ReactNode } from 'react'

import { Button } from '../atoms/Button'
import { CheckBox } from '../atoms/CheckBox'
import { DifficultyBadge } from '../atoms/DifficultyBadge'
import { BossIcon } from '../molecules/BossIcon'
import { DifficultyExpander } from '../molecules/DifficultyExpander'
import { MvpPlate } from '../molecules/MvpGrade'
import { NumberStepper } from '../molecules/NumberStepper'
import { Segment } from '../molecules/Segment'
import { ModalFrame } from './ModalFrame'

/** 분배를 가르는 세 조각. 글자가 곧 상태다 */
const SPLIT_OPTIONS = ['기본', '비율', '제외'] as const

/** 고를 수 있는 송금 수수료. `0%` 는 경매장을 거치지 않는 약속이다 */
const FEE_OPTIONS = ['0%', '3%', '5%'] as const

/**
 * 비율로 갈아탈 때 놓이는 값. 2 / 3(66.667%) 이다. 반반으로 두면 2인 균등과 한 메소도 다르지 않아, 비율을 켜 놓고 아무것도 고르지 않은
 * 상태가 켜기 전과 같아진다.
 */
const SEED_SHARES = { myShare: 2, sharesTotal: 3 }

const NO_SHARES: BossPartyShareColumns = { crystalMyShare: null, crystalSharesTotal: null, splitFeePercent: null }

function percentTextOf(shares: BossPartyShareColumns): string {
  return sharePercentText(shares.crystalMyShare ?? SEED_SHARES.myShare, shares.crystalSharesTotal ?? SEED_SHARES.sharesTotal)
}

/**
 * 창 안 한 줄. 왼쪽에 이름, 오른쪽 끝에 값이다.
 *
 * @param input 줄 전체가 그 안의 입력 칸 하나를 누르는 자리다. 단추가 든 줄에 주면 누름이 첫 단추로 간다
 */
function FormRow({
  label,
  strong = false,
  input = false,
  children,
}: {
  readonly label: ReactNode
  readonly strong?: boolean
  readonly input?: boolean
  readonly children: ReactNode
}) {
  const Row = input ? 'label' : 'div'
  return (
    <Row className={`flex min-h-8 items-center gap-2 ${input ? 'cursor-maple-text' : ''}`}>
      <span className={`flex items-center gap-1.5 text-xs whitespace-nowrap ${strong ? 'font-bold text-text' : 'text-text-muted'}`}>{label}</span>
      <span className="flex min-w-0 flex-1 items-center justify-end gap-[3px]">{children}</span>
    </Row>
  )
}

/**
 * 파티 인원 창. 앱의 `PartySizeModal` 을 400 창으로 띄운 것이다. 머리는 보스 초상 · 이름 · 난이도, 그 아래 분배 방식(`기본 · 비율 · 제외`)에 따라
 * 파티 인원이나 결정석 비율 · 수수료, 받는 금액, `적용` 이다.
 *
 * 고친 값은 `적용` 을 누를 때 한 번 밖으로 나간다. 인원 · 비율은 고치는 동안 여러 번 바뀌어서, 바뀔 때마다 쓰면 저장과 토스트가 여러 번 일어난다.
 * 닫으면 고친 값은 버린다. 난이도를 바꾸면 그 난이도의 저장값으로 다시 뜬다. 파티 인원은 (보스 · 난이도)마다라 옛 난이도의 편집은 갈 곳이
 * 없다.
 *
 * @example <PartySizeModal bossKey="lotus" bossName="스우" difficulties={…} difficulty="hard" partySize={2} maxPartySize={6} shares={shares} onApply={apply} onClose={close} />
 */
export function PartySizeModal({
  bossKey,
  bossName,
  difficulties,
  difficulty,
  partySize,
  maxPartySize,
  shares,
  crystalPriceMeso = null,
  autoFee = null,
  onSelectDifficulty,
  onApply,
  onClose,
}: {
  readonly bossKey: string
  readonly bossName: string
  readonly difficulties: readonly BossDifficulty[]
  /** 지금 고른 난이도. 바뀌면 인원과 비율이 그 난이도의 저장값으로 갈아탄다 */
  readonly difficulty: BossDifficulty
  readonly partySize: number
  readonly maxPartySize: number
  /** 이 난이도에 저장돼 있는 비율. `null` 칸은 균등이다 */
  readonly shares: BossPartyShareColumns
  /** `받는 금액` 을 셀 결정석 가격. 모르면 `null` 이고 그 줄을 그리지 않는다. 0 메소로 적으면 받는 돈이 없는 것처럼 읽힌다 */
  readonly crystalPriceMeso?: number | null
  /** 송금 수수료 `자동` 의 등급과 요율. 모르면 `null` 이라 값 자리가 빈다 */
  readonly autoFee?: { readonly grade: MvpGradeKey; readonly percent: number } | null
  /** 난이도를 골랐다. 저장하지 않는다. 주지 않으면 고르개 대신 난이도 배지만 선다. 줄이 난이도를 정하는 보스 관리에서 연 창이다 */
  readonly onSelectDifficulty?: (difficulty: BossDifficulty) => void
  /** 서버 답을 기다리는 저장이면 약속을 돌려준다. 그동안 `적용` 이 스피너를 그리고 닫기를 받지 않는다. 실패 문구는 호출부가 띄운다 */
  readonly onApply: (next: { partySize: number; shares: BossPartyShareColumns }) => void | Promise<void>
  readonly onClose: () => void
}) {
  const titleId = useId()
  const [draft, setDraft] = useState({ partySize, shares })
  /** `onApply` 가 돌려준 약속을 기다리는 중 */
  const [applying, setApplying] = useState(false)
  /** % 칸의 글자. `33.` 처럼 치는 중인 글자는 비율로 못 옮기지만 칸에는 남아야 해서 비율과 따로 든다 */
  const [percentText, setPercentText] = useState(() => percentTextOf(shares))
  const [seededAt, setSeededAt] = useState(difficulty)
  if (seededAt !== difficulty) {
    setSeededAt(difficulty)
    setDraft({ partySize, shares })
    setPercentText(percentTextOf(shares))
  }

  const setShares = (next: BossPartyShareColumns) => setDraft((current) => ({ ...current, shares: next }))
  const usesShares = draft.shares.crystalSharesTotal !== null
  const excluded = draft.shares.crystalExcluded === true
  const splitFeeAuto = draft.shares.splitFeeAuto === true
  // 등급을 따르는 동안은 요율 칸이 비어 그 등급 요율을 고른 것으로 보인다. 등급을 모르면 일반 요율이다.
  const splitFeePercent = draft.shares.splitFeePercent ?? autoFee?.percent ?? auctionFeePercentOf(null)
  const effectiveFeePercent = splitFeeAuto ? (autoFee?.percent ?? draft.shares.splitFeePercent) : draft.shares.splitFeePercent
  const payoutMeso =
    crystalPriceMeso === null || excluded
      ? null
      : crystalPayoutMeso(crystalPriceMeso, draft.partySize, {
          myShare: draft.shares.crystalMyShare,
          sharesTotal: draft.shares.crystalSharesTotal,
          splitFeePercent: effectiveFeePercent,
        })

  function selectSplit(option: (typeof SPLIT_OPTIONS)[number]): void {
    // `제외` 는 그 전의 인원 · 비율 · 수수료를 지우고 솔로로 둔다. 다시 고르면 새로 정한다.
    if (option === '제외') return setDraft({ partySize: 1, shares: { ...NO_SHARES, crystalExcluded: true } })
    if (option === '기본') return setShares(NO_SHARES)
    if (usesShares) return
    setPercentText(sharePercentText(SEED_SHARES.myShare, SEED_SHARES.sharesTotal))
    // 비율로 바꿀 때 송금 수수료는 자동(내 등급 요율)으로 시작한다.
    setShares({ crystalMyShare: SEED_SHARES.myShare, crystalSharesTotal: SEED_SHARES.sharesTotal, splitFeePercent: null, splitFeeAuto: true })
  }

  function changePercent(next: string): void {
    const text = acceptSharePercentText(percentText, next)
    setPercentText(text)
    const parsed = sharesFromPercentText(text)
    if (parsed !== null) setShares({ ...draft.shares, crystalMyShare: parsed.myShare, crystalSharesTotal: parsed.sharesTotal })
  }

  async function apply(): Promise<void> {
    if (applying) return
    setApplying(true)
    try {
      // 자동이면 요율은 그 등급 요율로 내보낸다. 보스 수익 행이 이 값으로 그 기록을 다시 센다.
      await onApply(splitFeeAuto ? { ...draft, shares: { ...draft.shares, splitFeePercent: effectiveFeePercent } } : draft)
    } catch {
      // 실패 문구는 호출부가 띄운다. 창은 고친 값을 든 채 남는다.
    }
    setApplying(false)
  }
  const close = applying ? () => undefined : onClose

  return (
    <ModalFrame width={400} labelledBy={titleId} onClose={close} className="flex flex-col gap-3.5 rounded-[20px] p-[26px]">
      <div className="flex items-start gap-2.5">
        <span className="overflow-hidden rounded-full">
          <BossIcon bossKey={bossKey} size={36} />
        </span>
        <div className="flex min-w-0 flex-1 flex-col items-start gap-[5px]">
          <h2 id={titleId} className="truncate text-base font-bold text-text">
            {bossName}
          </h2>
          {onSelectDifficulty === undefined ? (
            <DifficultyBadge difficulty={difficulty} size="card" />
          ) : (
            <DifficultyExpander label={bossName} difficulties={difficulties} value={difficulty} onChange={onSelectDifficulty} />
          )}
        </div>
        <button
          type="button"
          aria-label="닫기"
          disabled={applying}
          onClick={close}
          className="flex h-[30px] w-9 shrink-0 items-center justify-center rounded-full bg-field text-text-muted hover:bg-hover hover:text-text"
        >
          <X aria-hidden="true" size={18} strokeWidth={2} />
        </button>
      </div>

      <div className="flex flex-col gap-3.5">
        <FormRow label="분배 방식" strong>
          <Segment label="분배 방식" options={SPLIT_OPTIONS} selected={excluded ? '제외' : usesShares ? '비율' : '기본'} onSelect={selectSplit} />
        </FormRow>
        {excluded ? null : usesShares ? (
          <>
            <FormRow label="결정석" input>
              {/* 바탕 없는 숫자다. 칸이 비거나 `33.` 처럼 비율로 못 옮기는 글자로 끝나면 마지막으로 받은 비율로 되돌려 적는다. */}
              <input
                aria-label="결정석 내 몫"
                inputMode="decimal"
                value={percentText}
                onChange={(event) => changePercent(event.target.value)}
                onBlur={() => {
                  if (sharesFromPercentText(percentText) === null) setPercentText(percentTextOf(draft.shares))
                }}
                className="w-24 bg-transparent text-right text-lg font-bold text-text tabular-nums outline-none"
              />
              <span className="text-xs text-text-muted">%</span>
            </FormRow>
            <FormRow
              label={
                <>
                  수수료
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={splitFeeAuto}
                    onClick={() =>
                      // 끄는 순간 방금까지 자동이던 요율을 고른 채 선다.
                      setShares({
                        ...draft.shares,
                        splitFeeAuto: !splitFeeAuto,
                        splitFeePercent: splitFeeAuto && autoFee !== null ? autoFee.percent : draft.shares.splitFeePercent,
                      })
                    }
                    className="ml-0.5 flex items-center gap-1.5"
                  >
                    <CheckBox checked={splitFeeAuto} />
                    자동
                  </button>
                </>
              }
            >
              {splitFeeAuto ? (
                autoFee === null ? null : (
                  <span className="flex items-center gap-[5px]">
                    <MvpPlate grade={autoFee.grade} height={18} />
                    <span className="text-xs font-bold text-text tabular-nums">{`${autoFee.percent}%`}</span>
                  </span>
                )
              ) : (
                <Segment
                  label="수수료"
                  options={FEE_OPTIONS}
                  selected={`${splitFeePercent}%` as (typeof FEE_OPTIONS)[number]}
                  onSelect={(option) => setShares({ ...draft.shares, splitFeeAuto: false, splitFeePercent: Number.parseInt(option, 10) })}
                />
              )}
            </FormRow>
          </>
        ) : (
          <FormRow
            label={
              <>
                파티 인원
                <span className="rounded-full bg-accent-soft px-2 py-0.5 font-semibold text-accent-ink tabular-nums">{`최대 ${maxPartySize}명`}</span>
              </>
            }
          >
            <NumberStepper
              label={`${bossName} 파티원 수`}
              value={draft.partySize}
              max={maxPartySize}
              onChange={(next) => setDraft((current) => ({ ...current, partySize: next }))}
            />
          </FormRow>
        )}
        {payoutMeso === null ? null : (
          <div className="flex items-baseline gap-2">
            <span className="flex-1 text-xs text-text-muted">받는 금액</span>
            <span className="text-lg font-bold text-text tabular-nums">{payoutMeso.toLocaleString()}</span>
            <span className="-ml-[5px] text-xs text-text-muted">메소</span>
          </div>
        )}
      </div>

      <Button variant="primary" busy={applying} onClick={() => void apply()} className="w-full">
        적용
      </Button>
    </ModalFrame>
  )
}
