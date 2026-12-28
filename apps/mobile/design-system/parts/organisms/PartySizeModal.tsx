/**
 * 보스 카드를 탭하면 열리는 파티 인원 · 난이도 모달 organism 의 브라우저 판. 분배 방식 세그먼트 · 인원 · 비율 · 수수료 · 받는 금액의 짜임과 셈은
 * 앱과 같다. 브라우저 판의 % 칸은 치는 사건을 내지 않아서, % 를 치는 동안 모달을 위로 올리는 장면은 그리지 않는다
 */
import { useState, type CSSProperties } from 'react'

import { DIFFICULTY_NAME } from '@maple-routine/core/constants/domain/boss-difficulty'
import {
  acceptSharePercentText,
  crystalPayoutMeso,
  sharePercentText,
  sharesFromPercentText,
} from '@maple-routine/core/lib/boss/party-shares'
import { auctionFeePercentOf } from '@maple-routine/core/lib/mvp/grades'

import { TABULAR_NUMS } from '../../../src/constants/style/text-styles'
import type { PartySizeModal as AppPartySizeModal } from '../../../src/components/organisms/PartySizeModal/PartySizeModal'
import {
  FEE_OPTIONS,
  NO_SHARES,
  SEED_SHARES,
  SPLIT_OPTIONS,
  percentTextOf,
} from '../../../src/components/organisms/PartySizeModal/party-size-options'
import { buildSheetScopeVariables } from '../../../src/theme/theme-vars'
import { Pressable, View } from '../../native'
import { useThemeAppearance } from '../../theme'
import { Badge } from '../atoms/Badge'
import { Button } from '../atoms/Button'
import { XIcon } from '../atoms/Icon'
import { Text } from '../atoms/Text'
import { TextInput } from '../atoms/TextInput'
import { BossPortrait } from '../molecules/BossPortrait'
import { DifficultyExpander } from '../molecules/DifficultyExpander'
import { Segment } from '../molecules/Segment'
import { Stepper } from '../molecules/Stepper'
import { FeeRow } from './FeeRow'
import { Modal } from './Modal'

/** 앱의 props 에 처음 장면을 고르는 값을 더한 것. 카드가 `적용` 의 저장을 기다리는 장면을 그릴 때 쓴다 */
type PartySizeModalProps = Parameters<typeof AppPartySizeModal>[0] & {
  /** `적용` 이 서버 답을 기다리는 채로 그릴지 */
  readonly initialApplying?: boolean
}

export function PartySizeModal(props: PartySizeModalProps): React.JSX.Element {
  /** `onApply` 가 돌려준 약속을 기다리는 중 */
  const [applying, setApplying] = useState(props.initialApplying === true)
  const close = applying ? () => undefined : props.onClose
  /** 고치는 중인 값. 적용을 누를 때까지 밖으로 안 나간다 */
  const [draft, setDraft] = useState({ partySize: props.partySize, shares: props.shares })
  /** % 칸의 글자. 비율과 따로 든다 */
  const [percentText, setPercentText] = useState(() => percentTextOf(props.shares))
  /** 초안을 뜬 난이도. 난이도를 바꾸면 그 난이도의 저장값으로 다시 뜬다 */
  const [seededAt, setSeededAt] = useState(props.difficulty)
  if (seededAt !== props.difficulty) {
    setSeededAt(props.difficulty)
    setDraft({ partySize: props.partySize, shares: props.shares })
    setPercentText(percentTextOf(props.shares))
  }

  function setShares(next: PartySizeModalProps['shares']): void {
    setDraft((prev) => ({ ...prev, shares: next }))
  }

  const usesShares = draft.shares.crystalSharesTotal !== null
  const excluded = draft.shares.crystalExcluded === true
  const autoFee = props.autoFee ?? null
  const splitFeePercent = draft.shares.splitFeePercent ?? autoFee?.percent ?? auctionFeePercentOf(null)
  const splitFeeAuto = draft.shares.splitFeeAuto === true
  /** 금액을 셀 송금 수수료. 자동이면 그 등급 요율 */
  const effectiveFeePercent = splitFeeAuto ? (autoFee?.percent ?? draft.shares.splitFeePercent) : draft.shares.splitFeePercent
  const priceMeso = props.crystalPriceMeso ?? null
  const payoutMeso =
    priceMeso === null || excluded
      ? null
      : crystalPayoutMeso(priceMeso, draft.partySize, {
          myShare: draft.shares.crystalMyShare,
          sharesTotal: draft.shares.crystalSharesTotal,
          splitFeePercent: effectiveFeePercent,
        })

  // 판이 다른 가운데 모달과 같은 표면이다. 다크에서는 표면을 한 칸 올린 값이다
  const { definition } = useThemeAppearance()
  const panelScope = buildSheetScopeVariables(definition) as CSSProperties

  function changePercent(next: string): void {
    const text = acceptSharePercentText(percentText, next)
    setPercentText(text)
    const parsed = sharesFromPercentText(text)
    if (parsed === null) return
    setShares({ ...draft.shares, crystalMyShare: parsed.myShare, crystalSharesTotal: parsed.sharesTotal })
  }

  async function apply(): Promise<void> {
    if (applying) return
    setApplying(true)
    try {
      await props.onApply(splitFeeAuto ? { ...draft, shares: { ...draft.shares, splitFeePercent: effectiveFeePercent } } : draft)
    } catch {
      // 실패 문구는 호출부가 띄운다. 창은 고친 값을 든 채 남는다.
    }
    setApplying(false)
  }

  return (
    <Modal onClose={close} align="center" testId="party-size-modal">
      <Modal.Panel maxWidth="max-w-xs">
        <View style={panelScope}>
          <View testID="party-size-panel" className="overflow-hidden rounded-[14px] bg-surface">
            <View className="flex-row items-start gap-3 pl-4 pr-1.5 pt-4">
              <BossPortrait portraitAssetId={props.portraitAssetId} label={props.bossName} size={40} />
              <View className="min-w-0 flex-1 gap-1">
                <Text className="text-base font-bold tracking-[-.02em] text-text">{props.bossName}</Text>
                {props.onSelectDifficulty === undefined ? (
                  <View className="self-start">
                    <Badge variant={props.difficulty}>{DIFFICULTY_NAME[props.difficulty]}</Badge>
                  </View>
                ) : (
                  <DifficultyExpander
                    label={props.bossName}
                    difficulties={props.difficulties}
                    value={props.difficulty}
                    onChange={props.onSelectDifficulty}
                  />
                )}
              </View>
              <Pressable
                testID="party-size-modal-close"
                role="button"
                disabled={applying}
                onPress={close}
                aria-label="닫기"
                className="-mt-2.5 h-11 w-11 items-center justify-center"
              >
                <XIcon className="h-5 w-5 text-text-muted" aria-hidden />
              </Pressable>
            </View>

            <View className="gap-3.5 p-4">
              <View className="flex-row items-center justify-between gap-2.5">
                <Text className="text-xs font-bold text-text">분배 방식</Text>
                <Segment
                  options={SPLIT_OPTIONS}
                  selected={excluded ? '제외' : usesShares ? '비율' : '기본'}
                  size="md"
                  onSelect={(option) => {
                    if (option === '제외') {
                      setDraft({ partySize: 1, shares: { ...NO_SHARES, crystalExcluded: true } })
                      return
                    }
                    if (option === '기본') {
                      setShares(NO_SHARES)
                      return
                    }
                    if (usesShares) return
                    setPercentText(sharePercentText(SEED_SHARES.myShare, SEED_SHARES.sharesTotal))
                    setShares({
                      crystalMyShare: SEED_SHARES.myShare,
                      crystalSharesTotal: SEED_SHARES.sharesTotal,
                      splitFeePercent: null,
                      splitFeeAuto: true,
                    })
                  }}
                />
              </View>

              {excluded ? null : usesShares ? (
                <>
                  <View className="flex-row items-center gap-1">
                    <Text className="flex-1 text-xs tracking-[.04em] text-text-muted">결정석</Text>
                    <TextInput
                      testID="party-share-percent"
                      aria-label="결정석 내 몫"
                      value={percentText}
                      onChangeText={changePercent}
                      keyboardType="decimal-pad"
                      className="h-[25px] min-w-[44px] text-right text-lg font-semibold text-text"
                      style={TABULAR_NUMS}
                    />
                    <Text className="text-xs text-text-muted">%</Text>
                  </View>

                  <FeeRow
                    variant="compact"
                    label="수수료"
                    auto={splitFeeAuto}
                    onAutoChange={(auto) =>
                      setShares({
                        ...draft.shares,
                        splitFeeAuto: auto,
                        splitFeePercent: !auto && autoFee !== null ? autoFee.percent : draft.shares.splitFeePercent,
                      })
                    }
                    autoFee={autoFee}
                    options={FEE_OPTIONS}
                    selected={`${splitFeePercent}%` as (typeof FEE_OPTIONS)[number]}
                    onSelect={(option) => setShares({ ...draft.shares, splitFeeAuto: false, splitFeePercent: Number.parseInt(option, 10) })}
                  />
                </>
              ) : (
                <View className="flex-row items-center justify-between gap-2.5">
                  <View className="flex-row items-center gap-2">
                    <Text className="text-xs leading-[14px] tracking-[.04em] text-text-muted">파티 인원</Text>
                    <Badge variant="primary" size="xs" style={TABULAR_NUMS}>
                      최대 {props.maxPartySize}명
                    </Badge>
                  </View>
                  <Stepper
                    label={`${props.bossName} 파티원 수`}
                    value={draft.partySize}
                    max={props.maxPartySize}
                    onChange={(next) => setDraft((prev) => ({ ...prev, partySize: next }))}
                  />
                </View>
              )}

              {payoutMeso !== null && (
                <View className="mt-0.5 flex-row items-baseline justify-between px-0.5">
                  <Text className="text-xs text-text-muted">받는 금액</Text>
                  <Text testID="party-payout" className="text-lg font-bold text-text" style={TABULAR_NUMS}>
                    {payoutMeso.toLocaleString()}
                    <Text className="text-xs font-normal text-text-muted"> 메소</Text>
                  </Text>
                </View>
              )}

              <Button
                variant="primary"
                testID="party-size-modal-apply"
                busy={applying}
                disabled={applying}
                onPress={() => void apply()}
                className="mt-1 w-full items-center"
              >
                적용
              </Button>
            </View>
          </View>
        </View>
      </Modal.Panel>
    </Modal>
  )
}
