/**
 * 시트의 칸 하나를 받는 입력 카드 organism 의 브라우저 판. 앱의 키보드 위 층 자리에, 장면 상자를 덮는 층을 깔고 그 위에 스크림과 카드를 그린다.
 *
 * 앱은 카드를 재서 판으로 받을지 정하고, 값 칸을 눌러야 판이 올라온다. 브라우저 판은 재지 않고 `initialPadOpen` 으로 판이 받는 카드를 판을 연
 * 채로 그린다. 주지 않으면 OS 키보드가 받는 카드이고, 키보드는 그리지 않아 카드가 장면 바닥에 선다. 값은 끝에서만 자라고 커서는 그리지 않는다.
 *
 * 판은 스크림을 눌러야 내려간다. 브라우저는 안쪽 버튼을 누른 것이 바깥 상자까지 올라가서, 앱처럼 카드의 빈 자리에 내리는 처리를 두면 판의 키를
 * 누를 때마다 판이 내려가기 때문이다
 */
import { useEffect, useRef, useState } from 'react'

import { useInputCardStore } from '@maple-routine/core/features/input-card/store'
import { useInputCardPress } from '@maple-routine/core/features/input-card/use-card-press'
import { mesoUnitOf } from '@maple-routine/core/features/input-card/meso-unit'
import { defaultMaxPartySize } from '@maple-routine/core/lib/boss/bosses'
import { acceptSharePercentText, sharesFromPercentText } from '@maple-routine/core/lib/boss/party-shares'
import { formatMesoUnits } from '@maple-routine/core/lib/drop/drop-price'
import { MAX_MESO, mesoTextOf, mesoValueOf } from '@maple-routine/core/lib/meso-input/meso-pad'
import { MESO_UNIT_LABELS, acceptUnitText, mesoTextOfUnit, shownUnitText, unitTextOf } from '@maple-routine/core/lib/meso-input/meso-unit'
import { boxShadowOf } from '@maple-routine/core/lib/shadow'
import type { FeeSeed, FeesValue, ShareValue } from '@maple-routine/core/types/input-card'
import type { MesoUnit } from '@maple-routine/core/types/meso-unit'

import { TABULAR_NUMS } from '../../../src/constants/style/text-styles'
import type { InputCard as AppInputCard } from '../../../src/components/organisms/InputCard/InputCard'
import {
  CHIP_HIT_SLOP,
  FEE_OPTIONS,
  FOCUS_SHADOW,
  MULTILINE_LINE_HEIGHT,
  SPLIT_OPTIONS,
  SUGGESTION_LIST_HEIGHT,
  SUGGESTION_ROW_HEIGHT,
  UNIT_BY_LABEL,
  UNIT_OPTIONS,
  feeOptionOf,
  feePercentNow,
  feePercentOf,
  feeSummaryOf,
  iconSourceOf,
  percentTextOf,
  ratioSeedOf,
} from '../../../src/components/organisms/InputCard/input-card-values'
import type { PopoverAnchorRect } from '../../../src/hooks/useAnchoredPopover'
import { imageUri } from '../../image'
import { Pressable, View } from '../../native'
import { useThemeAppearance } from '../../theme'
import { Badge } from '../atoms/Badge'
import { Button } from '../atoms/Button'
import { XIcon } from '../atoms/Icon'
import { Spinner } from '../atoms/Spinner'
import { Text } from '../atoms/Text'
import { TextInput } from '../atoms/TextInput'
import { NumberPad } from '../molecules/NumberPad'
import { AnchoredPopover } from '../molecules/Popover'
import { Segment } from '../molecules/Segment'
import { Stepper } from '../molecules/Stepper'
import { FeeRow } from './FeeRow'
import { ModalSurface } from './Modal'

/**
 * 앱의 props 에 처음 장면을 고르는 값을 더한 것. 카드가 판을 연 장면과 수수료 팝오버를 연 장면을 그릴 때 쓴다
 */
type InputCardProps = Parameters<typeof AppInputCard>[0] & {
  /** 판을 연 채로 그릴지. 판이 받는 카드에만 뜻이 있다 */
  readonly initialPadOpen?: boolean
  /** 수수료 팝오버를 연 채로 그릴지 */
  readonly initialFeesOpen?: boolean
}

/** 카드 안 상자의 자리. 앵커가 그 안에서 몇째 자리인지 잰다 */
function offsetWithin(node: HTMLElement, root: HTMLElement): { left: number; top: number } {
  let left = 0
  let top = 0
  let at: HTMLElement | null = node
  while (at !== null && at !== root) {
    left += at.offsetLeft
    top += at.offsetTop
    at = at.offsetParent as HTMLElement | null
  }
  return { left, top }
}

/**
 * 열린 동안 `변경` 버튼의 자리를 카드 층 기준으로 재는 훅. 앱의 `useAnchoredPopover` 자리이고, 카드가 줄어 보여도 어긋나지 않게 배치 좌표로 잰다
 */
function useLayerAnchor(open: boolean): {
  root: React.RefObject<HTMLDivElement | null>
  target: React.RefObject<HTMLDivElement | null>
  anchor: PopoverAnchorRect | null
} {
  const root = useRef<HTMLDivElement>(null)
  const target = useRef<HTMLDivElement>(null)
  const [anchor, setAnchor] = useState<PopoverAnchorRect | null>(null)
  useEffect(() => {
    const rootNode = root.current
    const targetNode = target.current
    if (!open || rootNode === null || targetNode === null) return
    const observer = new ResizeObserver(() => {
      const at = offsetWithin(targetNode, rootNode)
      setAnchor({ ...at, width: targetNode.offsetWidth, height: targetNode.offsetHeight })
    })
    observer.observe(rootNode)
    return () => observer.disconnect()
  }, [open])
  return { root, target, anchor }
}

export function InputCard(props: InputCardProps): React.JSX.Element {
  /** 저장의 답을 기다리는 중. 버튼 셋과 닫기를 받지 않는다 */
  const locked = props.waiting !== undefined && props.waiting !== null
  /** 칸이 치는 단위. 세그먼트가 없는 카드는 늘 기본이다 */
  const [unit, setUnit] = useState<MesoUnit>(() => (props.unitKey === undefined ? 'base' : mesoUnitOf(props.unitKey)))
  /** 든 글자는 고른 단위의 글자다 */
  const [draft, setDraft] = useState(() => unitTextOf(props.value, unit))
  /** 파티 인원. 비율 합과 칸이 달라 따로 든다 */
  const [partySize, setPartySize] = useState(props.share?.partySize ?? 1)
  const [ratio, setRatio] = useState(() => ratioSeedOf(props.share))
  const [percentText, setPercentText] = useState(() => percentTextOf(ratioSeedOf(props.share)))
  /** 판이 지금 치는 칸 */
  const [target, setTarget] = useState<'value' | 'share'>('value')
  const [usesRatio, setUsesRatio] = useState(props.share?.mode === 'ratio')
  const [saleFee, setSaleFee] = useState<FeeSeed>(props.fees?.sale ?? { auto: false, percent: null })
  const [splitFee, setSplitFee] = useState<FeeSeed>(props.fees?.split ?? { auto: false, percent: null })
  const [feesOpen, setFeesOpen] = useState(props.initialFeesOpen === true)
  const [seed, setSeed] = useState(props.seed)
  if (props.seed !== seed) {
    setSeed(props.seed)
    setDraft(unitTextOf(props.value, unit))
    setPartySize(props.share?.partySize ?? 1)
    setRatio(ratioSeedOf(props.share))
    setPercentText(percentTextOf(ratioSeedOf(props.share)))
    setTarget('value')
    setUsesRatio(props.share?.mode === 'ratio')
    setSaleFee(props.fees?.sale ?? { auto: false, percent: null })
    setSplitFee(props.fees?.split ?? { auto: false, percent: null })
  }
  const autoFee = props.fees?.autoFee ?? null
  const share: ShareValue = { mode: usesRatio ? 'ratio' : 'even', partySize, ...ratio }
  const mine = usesRatio ? ratio.myShare : 1
  const total = usesRatio ? ratio.sharesTotal : partySize
  /** 받는 돈이 있나 */
  const earns = mine > 0
  /** 보낼 곳이 있나 */
  const splits = total > mine

  const isText = props.text === true
  const isMultiline = isText && props.multiline === true
  const { definition } = useThemeAppearance()
  // 펼쳐 받는다. 객체째 들면 렌더 중의 ref 접근으로 읽힌다
  const { root: layerRoot, target: feeTarget, anchor: feeAnchor } = useLayerAnchor(feesOpen)

  /** 판이 받는 카드인가. 글자 칸은 늘 OS 키보드다 */
  const usesPadPath = !isText && props.initialPadOpen === true
  const [padOpen, setPadOpen] = useState(usesPadPath)
  const padVisible = usesPadPath && padOpen
  /** 초점 표시를 둘까. 판을 내린 뒤에는 칠 수 없어 걷는다 */
  const showsCaret = !usesPadPath || padOpen

  /** 칸을 눌러 그 칸으로 판을 올린다. 앱은 칸의 `onPressIn` 이 하고, 브라우저 판의 칸은 그 사건을 내지 않아 칸을 두른 상자가 한다 */
  function openPad(next: 'value' | 'share'): void {
    if (!usesPadPath) return
    setTarget(next)
    setPadOpen(true)
  }

  function dismissInput(): void {
    if (padVisible) setPadOpen(false)
  }

  const chips = isText ? [] : (props.chips ?? [])
  const iconSource = iconSourceOf(props.icon)
  const shown = isText ? draft : shownUnitText(draft)
  /** 메소로 옮긴 지금 값 */
  const draftMeso = isText ? draft : mesoTextOfUnit(draft, unit)
  /** 숫자 칸의 자리표시자. 커서 왼쪽에 덧그린다 */
  const ownHint = !isText && draft === '' ? (props.placeholder ?? '0') : null

  function add(step: number, set = false): void {
    setDraft(unitTextOf(mesoTextOf(Math.min(MAX_MESO, set ? step : mesoValueOf(draftMeso) + step)), unit))
  }

  function changePercent(next: string): void {
    const text = acceptSharePercentText(percentText, next)
    setPercentText(text)
    const parsed = sharesFromPercentText(text)
    if (parsed !== null) setRatio(parsed)
  }

  /** 단위를 바꾼다. 값은 그대로이고 칸의 숫자만 그 단위로 다시 적힌다. 브라우저 판은 고른 단위를 기억하지 않는다 */
  function changeUnit(nextUnit: MesoUnit): void {
    if (props.unitKey === undefined) return
    setUnit(nextUnit)
    setDraft(unitTextOf(draftMeso, nextUnit))
  }

  const suggestionItems = props.suggestions?.itemsOf(draft) ?? []
  const exactPick = suggestionItems.find((item) => item.name === draft.trim())
  const offersTyped =
    props.suggestions !== undefined && props.suggestions.pickOnly !== true && draft.trim() !== '' && suggestionItems.length === 0
  const belowMin = props.min !== undefined && !isText && mesoValueOf(draftMeso) < props.min
  const confirmable = (props.suggestions?.pickOnly !== true || exactPick !== undefined) && !belowMin

  const feesValue: FeesValue | undefined =
    props.fees === undefined
      ? undefined
      : {
          saleFeePercent: feePercentNow(saleFee, autoFee),
          saleFeeAuto: saleFee.auto,
          splitFeePercent: feePercentNow(splitFee, autoFee),
          splitFeeAuto: splitFee.auto,
        }
  const payoutMeso = props.payout === undefined || draftMeso === '' ? null : props.payout.of(mesoValueOf(draftMeso), share, feesValue)

  function give(to: ((next: string, share?: ShareValue, fees?: FeesValue) => void) | undefined): void {
    if (to === undefined || locked) return
    if (feesValue !== undefined) to(draftMeso, share, feesValue)
    else if (props.share === undefined) to(draftMeso)
    else to(draftMeso, share)
  }

  function feeRow(label: string, testID: string, value: FeeSeed, setFee: (next: FeeSeed) => void, disabled: boolean): React.JSX.Element {
    return (
      <FeeRow
        testID={testID}
        variant="compact"
        disabled={disabled}
        label={label}
        auto={value.auto}
        onAutoChange={(auto) => setFee({ auto, percent: !auto && autoFee !== null ? autoFee.percent : value.percent })}
        autoFee={autoFee}
        options={FEE_OPTIONS}
        selected={feeOptionOf(value.percent)}
        onSelect={(option) => setFee({ auto: false, percent: feePercentOf(option) })}
      />
    )
  }

  return (
    <div ref={layerRoot} data-testid="input-card" className={`rn-view flex-1 ${usesPadPath ? 'justify-center' : 'justify-end'}`}>
      <Pressable testID="input-card-scrim" onPress={dismissInput} className="absolute inset-0 bg-scrim" />

      <View testID="input-card-panel" className="mx-3 mb-3">
        <ModalSurface testID="input-card-surface" maxWidth="max-w-full" padding="p-4" claimsTouch>
          <View className="flex-row items-center gap-2.5">
            {iconSource !== null && <img src={imageUri(iconSource)} alt="" aria-hidden className="h-7 w-7 shrink-0 object-contain" />}
            <View className="min-w-0 flex-1">
              <Text testID="input-card-label" numberOfLines={1} className="text-sm font-bold text-text">
                {props.label}
                {props.required === true && (
                  <Text testID="input-card-required" className="text-error-ink">
                    {' *'}
                  </Text>
                )}
              </Text>
              {props.context !== undefined && (
                <Text testID="input-card-context" numberOfLines={1} className="text-11 text-text-muted">
                  {props.context}
                </Text>
              )}
            </View>
            {props.headAction !== undefined && (
              <Button testID="input-card-head-action" variant="soft" size="sm" disabled={locked} onPress={props.headAction.onPress}>
                {props.headAction.label}
              </Button>
            )}
            <Pressable
              testID="input-card-close"
              role="button"
              aria-label="닫기"
              disabled={locked}
              onPress={props.onCancel}
              className="-mr-2.5 h-11 w-11 items-center justify-center"
            >
              <XIcon className="h-5 w-5 text-text-muted" aria-hidden />
            </Pressable>
          </View>

          {props.unitKey !== undefined && (
            <View testID="input-card-unit" className="mt-2 flex-row justify-end">
              <Segment
                options={UNIT_OPTIONS}
                selected={MESO_UNIT_LABELS[unit]}
                size="sm"
                onSelect={(label) => changeUnit(UNIT_BY_LABEL[label] ?? 'base')}
              />
            </View>
          )}

          <Pressable
            testID="input-card-field"
            onPress={() => openPad('value')}
            className={`${props.unitKey === undefined ? 'mt-3' : 'mt-1.5'} relative min-h-14 flex-row gap-2 rounded-xl bg-card-inset px-3.5 ${
              isMultiline ? 'items-start py-3' : 'items-center'
            } ${props.reading === true ? 'pb-1 pt-[18px]' : isMultiline ? '' : 'py-2.5'}`}
            style={showsCaret && target === 'value' ? { boxShadow: boxShadowOf(definition.primary, FOCUS_SHADOW) } : undefined}
          >
            {props.reading === true && (
              <Text
                testID="input-card-reading"
                numberOfLines={1}
                className="absolute right-3.5 top-1.5 text-11 text-text-muted"
                style={TABULAR_NUMS}
              >
                {draftMeso === '' ? '' : formatMesoUnits(mesoValueOf(draftMeso))}
              </Text>
            )}
            <View className="relative flex-1">
              {ownHint !== null && (
                <View pointerEvents="none" className="absolute inset-0 items-end justify-center pr-[3px]">
                  <Text testID="input-card-hint" numberOfLines={1} className="font-semibold text-text-disabled" style={[TABULAR_NUMS, { fontSize: 18 }]}>
                    {ownHint}
                  </Text>
                </View>
              )}
              <TextInput
                // 브라우저 판의 칸은 처음 값만 심는다. 값이 바뀌면 칸을 다시 세워 새 값을 심는다
                key={isText ? String(props.seed) : shown}
                testID="input-card-value"
                aria-label={props.label}
                value={shown}
                placeholder={isText ? props.placeholder : undefined}
                multiline={isMultiline}
                // 여러 줄 칸은 처음 세 줄 높이다. 브라우저 판의 칸은 내용을 재지 않아 넷째 줄로 자라지 않는다
                className={`${isMultiline ? 'h-[66px]' : 'h-9'} w-full text-text ${isText ? 'text-left' : 'text-right font-semibold'}`}
                style={[isText ? null : TABULAR_NUMS, { fontSize: isText ? 16 : 18 }, isMultiline ? { lineHeight: MULTILINE_LINE_HEIGHT } : null]}
              />
            </View>
            {props.unit !== undefined && (
              <Text className="shrink-0 text-xs text-text-muted">{unit === 'base' ? props.unit : `${MESO_UNIT_LABELS[unit]} ${props.unit}`}</Text>
            )}
          </Pressable>

          {props.suggestions !== undefined && (
            <View testID="input-card-suggestions" style={{ height: SUGGESTION_LIST_HEIGHT, overflowY: 'auto' }} className="mt-2">
              {suggestionItems.map((item) => (
                <Pressable
                  key={item.key}
                  testID={`input-card-suggestion-${item.key}`}
                  role="button"
                  aria-label={item.name}
                  onPress={() => {
                    if (locked) return
                    props.suggestions?.onPick(item.key)
                    props.onConfirm(item.name)
                  }}
                  style={{ height: SUGGESTION_ROW_HEIGHT }}
                  className="flex-row items-center gap-2.5 rounded-[10px] px-3 active:bg-card-inset"
                >
                  {item.icon === null ? (
                    <View style={{ width: 24, height: 24 }} />
                  ) : (
                    <img src={imageUri(item.icon)} alt="" aria-hidden style={{ width: 24, height: 24, objectFit: 'contain' }} />
                  )}
                  <Text numberOfLines={1} className="shrink text-sm text-text">
                    {item.name}
                  </Text>
                </Pressable>
              ))}
              {offersTyped && (
                <Pressable
                  testID="input-card-suggestion-typed"
                  role="button"
                  aria-label={`‘${draft.trim()}’ 직접 입력`}
                  onPress={() => give(props.onConfirm)}
                  style={{ height: SUGGESTION_ROW_HEIGHT }}
                  className="flex-row items-center rounded-[10px] px-3 active:bg-card-inset"
                >
                  <Text numberOfLines={1} className="shrink text-sm text-text">
                    {`‘${draft.trim()}’ 직접 입력`}
                  </Text>
                </Pressable>
              )}
            </View>
          )}

          {/* 값 칸 아래 전부. 판이 이 위에 덮인다 */}
          <View className="relative">
            {chips.length > 0 && (
              <View className="mt-2 flex-row flex-wrap justify-end gap-1.5">
                {chips.map((chip) => (
                  <Pressable
                    key={chip.label}
                    role="button"
                    onPress={() => add(chip.value, chip.set)}
                    hitSlop={CHIP_HIT_SLOP}
                    className="h-6 justify-center rounded-full bg-card-inset px-2 active:bg-surface-2"
                  >
                    <Text className="text-11 font-semibold text-text-muted" style={TABULAR_NUMS}>
                      {chip.label}
                    </Text>
                  </Pressable>
                ))}
              </View>
            )}

            {props.share !== undefined && (
              <View className="mt-4 gap-3.5">
                <View className="flex-row items-center justify-between gap-2.5">
                  <Text className="text-xs font-bold text-text">분배 방식</Text>
                  <Segment
                    size="sm"
                    options={SPLIT_OPTIONS}
                    selected={usesRatio ? '비율' : '기본'}
                    onSelect={(option) => {
                      setUsesRatio(option === '비율')
                      if (option === '기본') setTarget('value')
                    }}
                  />
                </View>

                <View testID="input-card-split-value" className="h-9 flex-row items-center gap-2">
                  {usesRatio ? (
                    <>
                      <Text className="flex-1 text-xs tracking-[.04em] text-text-muted">{props.share.label}</Text>
                      <Pressable onPress={() => openPad('share')}>
                        <TextInput
                          key={percentText}
                          testID="input-card-share-percent"
                          aria-label={`${props.share.label} 내 몫`}
                          value={percentText}
                          keyboardType="decimal-pad"
                          className="h-[25px] min-w-[44px] text-right text-lg font-semibold text-text"
                          style={TABULAR_NUMS}
                        />
                      </Pressable>
                      <Text className="text-xs text-text-muted">%</Text>
                    </>
                  ) : (
                    <>
                      <Text className="text-xs leading-[14px] tracking-[.04em] text-text-muted">파티 인원</Text>
                      <Badge variant="primary" size="xs" style={TABULAR_NUMS}>
                        최대 {props.share.maxPartySize ?? defaultMaxPartySize()}명
                      </Badge>
                      <View className="flex-1" />
                      <Stepper
                        size="sm"
                        label={`${props.share.label} 파티원 수`}
                        value={partySize}
                        max={props.share.maxPartySize ?? defaultMaxPartySize()}
                        onChange={setPartySize}
                      />
                    </>
                  )}
                </View>

                <View className="relative gap-3.5">
                  {props.fees !== undefined && (
                    <View className="flex-row items-center gap-2.5">
                      <Text className="text-xs text-text-muted">수수료</Text>
                      <Text testID="input-card-fee-summary" numberOfLines={1} className="flex-1 text-right text-xs font-semibold text-text" style={TABULAR_NUMS}>
                        {`판매 ${feeSummaryOf(saleFee, autoFee)} · 분배 ${feeSummaryOf(splitFee, autoFee)}`}
                      </Text>
                      <div ref={feeTarget} className="rn-view">
                        <Pressable role="button" aria-label="수수료 변경" onPress={() => setFeesOpen((open) => !open)}>
                          <Text className="text-xs font-semibold text-primary-ink">변경</Text>
                        </Pressable>
                      </div>
                    </View>
                  )}

                  {props.payout !== undefined && (
                    <View className="mt-0.5 min-h-[25px] flex-row items-baseline justify-between px-0.5">
                      <Text className="text-xs text-text-muted">{props.payout.label}</Text>
                      <Text testID="input-card-payout" className="text-lg font-bold text-text" style={TABULAR_NUMS}>
                        {payoutMeso === null ? '' : payoutMeso.toLocaleString()}
                        {payoutMeso !== null && <Text className="text-xs font-normal text-text-muted"> 메소</Text>}
                      </Text>
                    </View>
                  )}

                  {padVisible && target === 'share' && (
                    <View testID="input-card-share-pad" className="absolute inset-x-0 -top-1.5 z-10">
                      <NumberPad
                        onDigit={(digit) => changePercent(`${percentText}${digit}`)}
                        onDecimal={() => changePercent(`${percentText}.`)}
                        onBackspace={() => changePercent(percentText.slice(0, -1))}
                        onConfirm={() => setPadOpen(false)}
                      />
                    </View>
                  )}
                </View>
              </View>
            )}

            <View className="mt-3 h-11 flex-row items-center gap-2">
              {props.exclude !== undefined && (
                <Pressable
                  testID="input-card-exclude"
                  role="button"
                  aria-busy={props.waiting === 'exclude'}
                  disabled={locked}
                  onPress={props.exclude.onPress}
                  className="h-11 shrink-0 justify-center rounded-xl bg-card-inset px-3 active:bg-surface-2"
                >
                  <Text className={`text-xs font-semibold text-text-muted ${props.waiting === 'exclude' ? 'opacity-0' : ''}`}>{props.exclude.label}</Text>
                  {props.waiting === 'exclude' && (
                    <View testID="input-card-exclude-busy" className="absolute inset-0 items-center justify-center">
                      <Spinner size={16} className="text-text-muted" inButton />
                    </View>
                  )}
                </Pressable>
              )}
              {props.prev !== undefined && (
                <Pressable
                  testID="input-card-prev"
                  role="button"
                  aria-busy={props.waiting === 'prev'}
                  disabled={locked}
                  onPress={() => give(props.prev?.onPress)}
                  className="h-11 flex-1 items-center justify-center rounded-xl bg-card-inset active:bg-surface-2"
                >
                  <Text className={`text-xs font-semibold text-text-muted ${props.waiting === 'prev' ? 'opacity-0' : ''}`} style={TABULAR_NUMS}>
                    {props.prev.label}
                  </Text>
                  {props.waiting === 'prev' && (
                    <View testID="input-card-prev-busy" className="absolute inset-0 items-center justify-center">
                      <Spinner size={16} className="text-text-muted" inButton />
                    </View>
                  )}
                </Pressable>
              )}
              <Pressable
                testID="input-card-confirm"
                role="button"
                aria-disabled={!confirmable || locked}
                aria-busy={props.waiting === 'confirm'}
                onPress={() => {
                  if (!confirmable || locked) return
                  if (exactPick !== undefined) props.suggestions?.onPick(exactPick.key)
                  give(props.onConfirm)
                }}
                className={`h-11 flex-[2] items-center justify-center rounded-xl ${confirmable ? 'bg-primary' : 'bg-card-inset'}`}
              >
                <Text
                  numberOfLines={1}
                  className={`text-sm font-bold ${confirmable ? 'text-on-primary' : 'text-text-disabled'} ${props.waiting === 'confirm' ? 'opacity-0' : ''}`}
                  style={TABULAR_NUMS}
                >
                  {draft === '' ? (props.confirmEmptyLabel ?? props.confirmLabel ?? '입력') : (props.confirmLabel ?? '입력')}
                </Text>
                {props.waiting === 'confirm' && (
                  <View testID="input-card-confirm-busy" className="absolute inset-0 items-center justify-center">
                    <Spinner size={16} className="text-on-primary" inButton />
                  </View>
                )}
              </Pressable>
            </View>

            {padVisible && target === 'value' && (
              <View testID="input-card-pad" className="absolute inset-x-0 top-2">
                <NumberPad
                  onDigit={(digit) => setDraft(acceptUnitText(draft, `${draft}${digit}`, unit))}
                  onDecimal={props.unitKey === undefined ? undefined : () => setDraft(acceptUnitText(draft, `${draft}.`, unit))}
                  decimalDisabled={unit === 'base'}
                  onBackspace={() => setDraft(draft.slice(0, -1))}
                  onConfirm={() => setPadOpen(false)}
                />
              </View>
            )}
          </View>
        </ModalSurface>
      </View>

      {/* 팝오버 층이 카드 층 전체를 덮도록 카드 층 바로 아래에 둔다. 앱은 RN `Modal` 이라 어디서 그려도 창 전체를 덮는다 */}
      {feesOpen && props.fees !== undefined && (
        <AnchoredPopover
          testID="input-card-fee-popover"
          ariaLabel="수수료"
          closeLabel="수수료 닫기"
          anchor={feeAnchor}
          width={284}
          onClose={() => setFeesOpen(false)}
          className="gap-3 p-3"
        >
          {feeRow('판매 수수료', 'input-card-sale-fee', saleFee, setSaleFee, !earns)}
          {feeRow('분배 수수료', 'input-card-split-fee', splitFee, setSplitFee, !earns || !splits)}
        </AnchoredPopover>
      )}
    </div>
  )
}

/**
 * 카드를 장면 상자 전체에 까는 층. 앱은 카드를 키보드 바로 위에 앉히지만, 브라우저에는 키보드가 없어 장면 바닥에 앉힌다
 * @example <InputCardLayer {...card} onConfirm={confirm} onCancel={close} />
 */
export function InputCardLayer(card: InputCardProps): React.JSX.Element {
  return (
    <View testID="input-card-layer" className="absolute inset-0">
      <InputCard {...card} />
    </View>
  )
}

/**
 * 입력 카드가 서는 자리. core 스토어가 연 카드를 하나 그린다. 브라우저에는 뒤로 가기가 없다.
 *
 * 버튼의 처리기가 약속을 돌려주면 끝날 때까지 카드를 연 채 누른 버튼에 스피너를 그린다. 닫는 때는 앱과 같다
 */
export function InputCardHost(): React.JSX.Element | null {
  const request = useInputCardStore((state) => state.request)
  const seq = useInputCardStore((state) => state.seq)
  const close = useInputCardStore((state) => state.close)
  const { waiting, press } = useInputCardPress()
  if (request === null) return null

  /** 누른 때의 카드가 아직 서 있으면 닫는다 */
  function closeIfStill(): void {
    if (useInputCardStore.getState().seq === seq) close()
  }

  const { onConfirm, exclude, prev, ...card } = request
  return (
    <InputCardLayer
      seed={seq}
      {...card}
      waiting={waiting}
      exclude={
        exclude && {
          label: exclude.label,
          onPress: () => press('exclude', exclude.onPress, (outcome) => outcome === 'rejected' && closeIfStill()),
        }
      }
      prev={
        prev && {
          label: prev.label,
          onPress: (...given) => press('prev', () => prev.onPress(...given), (outcome) => outcome === 'rejected' && closeIfStill()),
        }
      }
      onConfirm={(...given) => press('confirm', () => onConfirm(...given), (outcome) => outcome !== 'failed' && closeIfStill())}
      onCancel={close}
    />
  )
}
