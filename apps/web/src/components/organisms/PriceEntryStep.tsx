'use client'

import { mesoUnitOf, rememberMesoUnit } from '@maple-routine/core/features/input-card/meso-unit'
import type { InputCardRequest } from '@maple-routine/core/features/input-card/store'
import { useInputCardPress } from '@maple-routine/core/features/input-card/use-card-press'
import { appImage, solErdaFragmentIcon } from '@maple-routine/core/lib/assets/asset-lookup'
import { acceptSharePercentText, sharePercentText, sharesFromPercentText } from '@maple-routine/core/lib/boss/party-shares'
import { defaultMaxPartySize } from '@maple-routine/core/lib/boss/bosses'
import { formatMesoUnits } from '@maple-routine/core/lib/drop/drop-price'
import { caretAfterDigits, digitsBefore } from '@maple-routine/core/lib/meso-input/meso-caret'
import { MAX_MESO, mesoTextOf, mesoValueOf } from '@maple-routine/core/lib/meso-input/meso-pad'
import { MESO_UNITS, MESO_UNIT_LABELS, acceptUnitText, mesoTextOfUnit, shownUnitText, unitTextOf } from '@maple-routine/core/lib/meso-input/meso-unit'
import type { FeeSeed, FeesValue, InputCardIcon, ShareSpec, ShareValue } from '@maple-routine/core/types/input-card'
import type { ImageAssetRef } from '@maple-routine/core/types/image-asset'
import type { MesoUnit } from '@maple-routine/core/types/meso-unit'
import { useLayoutEffect, useRef, useState } from 'react'

import { imageSrc } from '../../lib/image-ref'
import { usePopoverAnchor } from '../../lib/use-popover-anchor'
import { Button } from '../atoms/Button'
import { Spinner } from '../atoms/Spinner'
import { AnchoredPopover } from '../molecules/AnchoredPopover'
import { FeeRow } from '../molecules/FeeRow'
import { NumberStepper } from '../molecules/NumberStepper'
import { Segment } from '../molecules/Segment'

const FEE_OPTIONS = ['없음', '3%', '5%'] as const
const SPLIT_OPTIONS = ['기본', '비율'] as const
const UNIT_OPTIONS = MESO_UNITS.map((unit) => MESO_UNIT_LABELS[unit])

/** 비율로 갈아탈 때 놓이는 값. 반반이면 2인 균등과 한 메소도 달라지지 않아 2 / 3 이다. 앱과 같다 */
const SEED_RATIO = { myShare: 2, sharesTotal: 3 }

/** `비율` 칸의 씨앗. 비율로 나눈 기록이 아니면 고른 적이 없는 것이라 `SEED_RATIO` 다 */
function ratioSeedOf(share: ShareSpec | undefined): { myShare: number; sharesTotal: number } {
  if (share === undefined || share.mode !== 'ratio') return SEED_RATIO
  return { myShare: share.myShare, sharesTotal: share.sharesTotal }
}

/** 수수료 줄 하나가 지금 쓰는 요율. 자동이면 그 등급 요율이고, 등급을 모르면 없음이다 */
function feePercentNow(fee: FeeSeed, autoFee: { readonly percent: number } | null): number | null {
  return fee.auto ? (autoFee?.percent ?? null) : fee.percent
}

function feeSummaryOf(fee: FeeSeed, autoFee: { readonly percent: number } | null): string {
  const percent = feePercentNow(fee, autoFee)
  return percent === null ? '없음' : `${percent}%`
}

function feeOptionOf(percent: number | null): (typeof FEE_OPTIONS)[number] {
  return percent === 3 ? '3%' : percent === 5 ? '5%' : '없음'
}

function feePercentOf(option: (typeof FEE_OPTIONS)[number]): number | null {
  return option === '없음' ? null : Number(option.replace('%', ''))
}

function iconOf(icon: InputCardIcon | undefined): ImageAssetRef | null {
  if (icon === undefined) return null
  if (icon === 'meso') return appImage('meso_pouch')
  if (icon === 'fragment') return solErdaFragmentIcon()
  return icon
}

/**
 * 드롭 하나에 판매가를 매기는 단계. 앱의 입력 카드(`InputCard`)를 창 안에 펼친 것이다. 아이템 · 금액(단위 · 값 · 칩) · 분배(방식 ·
 * 인원이나 비율 · 수수료 · 받는 금액) · 버튼 줄이고, 창의 머리는 부르는 쪽이 세운다.
 *
 * 값은 이 단계가 들고, 확인 · 이전이 친 값과 분배 · 수수료를 함께 내보낸다. 다음 건으로 넘어가면 부르는 쪽이 `key` 를 바꿔 새로 세운다.
 * 웹은 숫자판을 그리지 않는다. 키보드가 늘 있어서다.
 *
 * 버튼의 처리기가 약속을 돌려주면 서버 답을 기다리는 저장이다. 끝날 때까지 누른 버튼이 스피너를 그리고 버튼 셋이 잠긴다. 창을 닫을지와
 * 실패 문구는 부르는 쪽이 정한다.
 *
 * @example <PriceEntryStep key={seq} request={dropPriceCardRequest({ … })} />
 */
export function PriceEntryStep({ request }: { readonly request: InputCardRequest }) {
  const [unit, setUnit] = useState<MesoUnit>(() => (request.unitKey === undefined ? 'base' : mesoUnitOf(request.unitKey)))
  /** 든 글자는 고른 단위의 글자다(`99.9`). 메소 글자로는 내보낼 때 옮긴다 */
  const [draft, setDraft] = useState(() => unitTextOf(request.value, unit))
  /** 인원과 비율 합을 따로 든다. 한 값을 나눠 쓰면 `비율` 에서 고친 합이 `기본` 의 인원을 덮는다 */
  const [partySize, setPartySize] = useState(request.share?.partySize ?? 1)
  const [ratio, setRatio] = useState(() => ratioSeedOf(request.share))
  /** % 칸의 글자. `33.` 처럼 치는 중인 글자는 비율로 못 옮기지만 칸에는 남아야 해서 비율과 따로 든다 */
  const [percentText, setPercentText] = useState(() => sharePercentText(ratioSeedOf(request.share).myShare, ratioSeedOf(request.share).sharesTotal))
  const [usesRatio, setUsesRatio] = useState(request.share?.mode === 'ratio')
  const [saleFee, setSaleFee] = useState<FeeSeed>(request.fees?.sale ?? { auto: false, percent: null })
  const [splitFee, setSplitFee] = useState<FeeSeed>(request.fees?.split ?? { auto: false, percent: null })
  const { ref: feeRef, rect: feeRect, toggle: toggleFees, close: closeFees } = usePopoverAnchor<HTMLButtonElement>()
  const { waiting, press } = useInputCardPress()
  const locked = waiting !== null
  const field = useRef<HTMLInputElement>(null)
  /** 다시 그린 뒤 커서를 둘 자리. 콤마가 끼면 브라우저가 커서를 끝으로 보내서 숫자 개수로 되짚는다 */
  const caretDigits = useRef<number | null>(null)

  const shown = shownUnitText(draft)
  useLayoutEffect(() => {
    if (caretDigits.current === null || field.current === null) return
    const at = caretAfterDigits(shown, caretDigits.current)
    field.current.setSelectionRange(at, at)
    caretDigits.current = null
  }, [shown])

  const autoFee = request.fees?.autoFee ?? null
  const draftMeso = mesoTextOfUnit(draft, unit)
  const share: ShareValue = { mode: usesRatio ? 'ratio' : 'even', partySize, ...ratio }
  const mine = usesRatio ? ratio.myShare : 1
  const total = usesRatio ? ratio.sharesTotal : partySize
  /** 받는 돈이 있나. 내 몫이 0 이면 떼일 것도 보낼 것도 없다 */
  const earns = mine > 0
  /** 내 비율이 합과 같으면 혼자 다 갖는 것이라 보낼 곳이 없다 */
  const splits = total > mine
  const feesValue: FeesValue | undefined =
    request.fees === undefined
      ? undefined
      : {
          saleFeePercent: feePercentNow(saleFee, autoFee),
          saleFeeAuto: saleFee.auto,
          splitFeePercent: feePercentNow(splitFee, autoFee),
          splitFeeAuto: splitFee.auto,
        }
  const payoutMeso = request.payout === undefined || draftMeso === '' ? null : request.payout.of(mesoValueOf(draftMeso), share, feesValue)
  const maxPartySize = request.share?.maxPartySize ?? defaultMaxPartySize()

  function change(raw: string, caret: number): void {
    // 친 자리 앞의 숫자 개수로 커서를 되짚는다. 콤마는 세지 않아 다시 끊어도 같은 숫자 뒤에 선다
    caretDigits.current = digitsBefore(raw, caret)
    setDraft(acceptUnitText(draft, raw, unit))
  }

  /** 칩은 값에 더한다. 단위마다 눈금이 바뀌면 같은 칩이 다른 금액이 되어 메소로 더한다 */
  function add(step: number, set = false): void {
    setDraft(unitTextOf(mesoTextOf(Math.min(MAX_MESO, set ? step : mesoValueOf(draftMeso) + step)), unit))
  }

  function changeUnit(next: MesoUnit): void {
    setUnit(next)
    setDraft(unitTextOf(draftMeso, next))
    if (request.unitKey !== undefined) rememberMesoUnit(request.unitKey, next)
  }

  function changePercent(next: string): void {
    const text = acceptSharePercentText(percentText, next)
    setPercentText(text)
    const parsed = sharesFromPercentText(text)
    if (parsed !== null) setRatio(parsed)
  }

  /** 확인과 이전이 같은 것을 준다. 분배를 안 받는 부탁은 값 하나로 부른다 */
  function give(to: ((next: string, share?: ShareValue, fees?: FeesValue) => void | Promise<void>) | undefined): void | Promise<void> {
    if (to === undefined) return
    if (feesValue !== undefined) return to(draftMeso, share, feesValue)
    if (request.share === undefined) return to(draftMeso)
    return to(draftMeso, share)
  }

  /** 누른 버튼의 처리기를 부른다. 약속을 돌려주면 끝날 때까지 그 버튼이 스피너를 그린다 */
  function pressed(kind: 'confirm' | 'prev' | 'exclude', handler: () => void | Promise<void>): void {
    press(kind, handler, () => undefined)
  }

  function feeRow(label: string, fee: FeeSeed, setFee: (next: FeeSeed) => void, disabled: boolean) {
    return (
      <FeeRow
        label={label}
        disabled={disabled}
        auto={fee.auto}
        // 끄는 순간 방금까지 자동이던 요율을 고른 채 선다
        onAutoChange={(auto) => setFee({ auto, percent: !auto && autoFee !== null ? autoFee.percent : fee.percent })}
        autoFee={autoFee}
        options={FEE_OPTIONS}
        selected={feeOptionOf(fee.percent)}
        onSelect={(option) => setFee({ auto: false, percent: feePercentOf(option) })}
      />
    )
  }

  const icon = iconOf(request.icon)
  const unitWord = request.unit === undefined ? null : unit === 'base' ? request.unit : `${MESO_UNIT_LABELS[unit]} ${request.unit}`

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <div className="flex items-center gap-2">
        {icon === null ? null : <img src={imageSrc(icon)} alt="" className="size-7 shrink-0 object-contain" />}
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <p className="truncate text-sm font-bold text-text">{request.label}</p>
          {request.context === undefined ? null : <p className="truncate text-xs text-text-muted">{request.context}</p>}
        </div>
      </div>

      {/* 낮은 화면에서는 이 상자만 스크롤된다. 스크롤 막대는 창의 오른쪽 여백 22 에 선다 */}
      <div className="-mx-[22px] flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto px-[22px]">
        <div className="flex flex-col gap-1.5 rounded-[14px] bg-field p-4">
          {request.unitKey === undefined ? null : (
            <div className="flex justify-end">
              <Segment label="금액 단위" options={UNIT_OPTIONS} selected={MESO_UNIT_LABELS[unit]} onSelect={(label) => changeUnit(MESO_UNITS.find((each) => MESO_UNIT_LABELS[each] === label) ?? 'base')} />
            </div>
          )}
          {/* 단위 읽기(`1억 2000만`)는 칸 왼쪽이다. 값이 오른쪽에서 자라서 빈 왼쪽에 두면 둘이 겹치지 않는다 */}
          <label className="flex h-[46px] items-center gap-1.5 rounded-xl bg-panel px-[11px] focus-within:shadow-[0_0_0_2px_var(--color-accent)]">
            {request.reading === true ? (
              <span className="shrink-0 text-11 text-text-muted tabular-nums">{draftMeso === '' ? '' : formatMesoUnits(mesoValueOf(draftMeso))}</span>
            ) : null}
            <input
              ref={field}
              aria-label={request.label}
              inputMode={unit === 'base' ? 'numeric' : 'decimal'}
              autoFocus
              placeholder={request.placeholder ?? '0'}
              value={shown}
              onChange={(event) => change(event.target.value, event.target.selectionStart ?? event.target.value.length)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') pressed('confirm', () => give(request.onConfirm))
              }}
              className="min-w-0 flex-1 bg-transparent text-right text-lg font-bold text-text tabular-nums outline-none placeholder:text-text-subtle"
            />
            {unitWord === null ? null : <span className="shrink-0 text-xs text-text-muted">{unitWord}</span>}
          </label>
          {request.chips === undefined || request.chips.length === 0 ? null : (
            <div className="flex flex-wrap justify-end gap-[5px]">
              {request.chips.map((chip) => (
                <button
                  key={chip.label}
                  type="button"
                  onClick={() => add(chip.value, chip.set)}
                  className="h-7 rounded-full bg-panel px-2 text-xs font-semibold text-text-muted tabular-nums hover:text-text"
                >
                  {chip.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {request.share === undefined ? null : (
          <div className="flex flex-col gap-3.5 rounded-[14px] bg-field p-4 phone:px-3">
            <div className="flex items-center gap-2">
              <span className="flex-1 text-xs font-bold text-text">분배 방식</span>
              {/* 어느 쪽 수도 안 옮긴다. 둘이 제 값을 들고 있어 돌아오면 그대로다 */}
              <Segment label="분배 방식" options={SPLIT_OPTIONS} selected={usesRatio ? '비율' : '기본'} onSelect={(option) => setUsesRatio(option === '비율')} />
            </div>
            {/* 값 줄 높이를 못박는다. 방식마다 높이가 다르면 세그먼트를 누를 때마다 아래 줄과 버튼이 뛴다 */}
            {usesRatio ? (
              // 숫자는 줄보다 낮아 줄 전체가 % 칸이다. `기본` 줄은 스테퍼가 서서 누를 값이 하나로 안 정해진다.
              <label className="flex h-[34px] cursor-maple-text items-center gap-2">
                <span className="flex-1 text-xs text-text-muted">{request.share.label}</span>
                <input
                  aria-label={`${request.share.label} 내 몫`}
                  inputMode="decimal"
                  value={percentText}
                  onChange={(event) => changePercent(event.target.value)}
                  onBlur={() => {
                    // `33.` 처럼 비율로 못 옮기는 글자로 끝나면 마지막으로 받은 비율로 되돌려 적는다
                    if (sharesFromPercentText(percentText) === null) setPercentText(sharePercentText(ratio.myShare, ratio.sharesTotal))
                  }}
                  className="w-24 bg-transparent text-right text-lg font-bold text-text tabular-nums outline-none"
                />
                <span className="text-xs text-text-muted">%</span>
              </label>
            ) : (
              <div className="flex h-[34px] items-center gap-2 whitespace-nowrap phone:gap-1.5">
                <span className="text-xs text-text-muted">파티 인원</span>
                {/* 상한은 보스 · 난이도마다 다르다. 스테퍼는 그 수를 못 말해 배지가 옆에서 말한다 */}
                <span className="rounded-full bg-accent-soft px-2 py-0.5 text-xs font-semibold text-accent-ink tabular-nums">{`최대 ${maxPartySize}명`}</span>
                <span className="flex-1 phone:-mr-1.5" />
                <NumberStepper label={`${request.share.label} 파티원 수`} value={partySize} max={maxPartySize} onChange={setPartySize} />
              </div>
            )}
            {request.fees === undefined ? null : (
              <div className="flex items-center gap-2 text-xs">
                <span className="text-text-muted">수수료</span>
                <span className="min-w-0 flex-1 truncate text-right font-bold text-text tabular-nums">
                  {`판매 ${feeSummaryOf(saleFee, autoFee)} · 분배 ${feeSummaryOf(splitFee, autoFee)}`}
                </span>
                {/* 두 줄을 늘 펼쳐 두면 단계가 길어지고, 수수료는 한 번 정하면 잘 바꾸지 않는다. 한 줄로 접고 `변경` 이 편다 */}
                <button ref={feeRef} type="button" aria-label="수수료 변경" onClick={toggleFees} className="font-semibold text-accent-ink hover:brightness-90">
                  변경
                </button>
              </div>
            )}
            {request.payout === undefined ? null : (
              // 금액 칸이 비면 금액만 비우고 줄은 남긴다. 줄이 사라졌다 생기면 단계 높이가 뛴다
              <div className="flex min-h-[25px] items-baseline gap-2">
                <span className="flex-1 text-xs text-text-muted">{request.payout.label}</span>
                {payoutMeso === null ? null : (
                  <>
                    <span className="text-lg font-bold text-text tabular-nums">{payoutMeso.toLocaleString()}</span>
                    <span className="-ml-[5px] text-xs text-text-muted">메소</span>
                  </>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* 왼쪽부터 기록 안함 · 이전 · 확인이고 확인이 가장 넓다. 앞뒤로 오가는 동안 손이 가는 자리가 안 흔들린다 */}
      <div className="flex gap-1.5">
        {request.exclude === undefined ? null : (
          <button
            type="button"
            disabled={locked}
            aria-busy={waiting === 'exclude'}
            onClick={() => pressed('exclude', request.exclude?.onPress ?? (() => undefined))}
            className={`relative h-[43px] shrink-0 rounded-full bg-field px-[19px] text-xs font-semibold text-text-muted hover:text-text ${locked && waiting !== 'exclude' ? 'opacity-50' : ''}`}
          >
            {/* 글자를 지우면 버튼 폭이 바뀐다. 숨기기만 하고 자리를 둔다 */}
            <span className={waiting === 'exclude' ? 'invisible' : undefined}>{request.exclude.label}</span>
            {waiting === 'exclude' ? (
              <span className="absolute inset-0 flex items-center justify-center">
                <Spinner size={16} inButton />
              </span>
            ) : null}
          </button>
        )}
        {request.prev === undefined ? null : (
          <button
            type="button"
            disabled={locked}
            aria-busy={waiting === 'prev'}
            onClick={() => pressed('prev', () => give(request.prev?.onPress))}
            className={`relative h-[43px] flex-1 rounded-full bg-field px-3 text-xs font-semibold text-text-muted tabular-nums hover:text-text ${locked && waiting !== 'prev' ? 'opacity-50' : ''}`}
          >
            <span className={waiting === 'prev' ? 'invisible' : undefined}>{request.prev.label}</span>
            {waiting === 'prev' ? (
              <span className="absolute inset-0 flex items-center justify-center">
                <Spinner size={16} inButton />
              </span>
            ) : null}
          </button>
        )}
        <Button
          variant="primary"
          busy={waiting === 'confirm'}
          disabled={locked}
          onClick={() => pressed('confirm', () => give(request.onConfirm))}
          className="flex-[2] whitespace-nowrap"
        >
          {draft === '' ? (request.confirmEmptyLabel ?? request.confirmLabel ?? '입력') : (request.confirmLabel ?? '입력')}
        </Button>
      </div>

      {feeRect === null || request.fees === undefined ? null : (
        <AnchoredPopover anchor={feeRef} anchorRect={feeRect} align="end" label="수수료" onClose={closeFees} className="flex w-[300px] flex-col gap-3 rounded-[16px] p-3">
          {feeRow('판매 수수료', saleFee, setSaleFee, !earns)}
          {feeRow('분배 수수료', splitFee, setSplitFee, !earns || !splits)}
        </AnchoredPopover>
      )}
    </div>
  )
}
