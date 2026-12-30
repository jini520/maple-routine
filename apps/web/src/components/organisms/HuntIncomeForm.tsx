'use client'

import { MESO_QUICK_ADDS } from '@maple-routine/core/constants/domain/meso-quick-adds'
import { COUNT_QUICK_ADDS, SOJAE_QUICK_ADDS } from '@maple-routine/core/constants/domain/quick-adds'
import type { HuntFloorLoaders } from '@maple-routine/core/features/cashbook/hunt-fragments'
import { useHuntCalculatorForm } from '@maple-routine/core/features/cashbook/hunt-calculator-form'
import { useHuntHandsForm } from '@maple-routine/core/features/cashbook/hunt-hands-form'
import { useHuntManualForm } from '@maple-routine/core/features/cashbook/hunt-manual-form'
import type { MesoRateLoad } from '@maple-routine/core/features/cashbook/meso-rate'
import type { IncomeDraft, IncomeSheetState } from '@maple-routine/core/features/cashbook/records'
import { useSheetSubmit } from '@maple-routine/core/features/cashbook/use-sheet-submit'
import { getHuntingRegionIconUrl, mesoBoostIconOf } from '@maple-routine/core/lib/assets/asset-lookup'
import { MESO_BOOSTS, MISSED_MOB_OPTIONS, UNION_TIERS, efficiencyPercentOf } from '@maple-routine/core/lib/cashbook/hunting-meso'
import type { HuntInputMode, IncomeRecord } from '@maple-routine/core/storage/income'
import type { LastHunts } from '@maple-routine/core/storage/last-hunts'
import type { TypedMesoRates } from '@maple-routine/core/storage/typed-meso-rates'
import { useRef, useState, type ReactNode } from 'react'

import { imageSrc } from '../../lib/image-ref'
import { AmountFigure } from '../molecules/AmountFigure'
import { Segment } from '../molecules/Segment'
import {
  AmountInput,
  AmountRow,
  CharacterSelectRow,
  CountStepper,
  FeeFieldRow,
  FieldCard,
  FieldRow,
  INPUT_ROW_CLASS,
  RowLabel,
  SaveFooter,
  SelectRow,
  characterSelectOptions,
  focusRowInput,
  type CashbookCharacter,
} from './CashbookFields'
import { BoostToggle, GroundOption, GroundSummary, HuntLootCells, HuntMesoLine } from './HuntFields'

/** 사냥 폼 셋이 받는 것. 앱 시트의 `IncomeSheet` 가 사냥 폼에 넘기는 값이다 */
export interface HuntFormProps extends HuntFloorLoaders {
  /** 저장을 기다리는 동안. `입력 방식` 을 막는다. 바꾸면 폼이 새로 서서 실패했을 때 친 값이 사라진다 */
  readonly locked?: boolean
  readonly editing?: IncomeRecord
  /** 새 기록 폼에 미리 적어 둘 값. 튜토리얼의 데모 화면이 준다 */
  readonly seed?: IncomeRecord
  readonly dateKey: string
  readonly characters: readonly CashbookCharacter[]
  /** 캐릭터별 마지막 사냥. 캐릭터를 고르면 그 몫이 선다 */
  readonly lastHunts: LastHunts
  /** 캐릭터의 메소 획득량 조회. 창은 넥슨도 저장소도 모른다 */
  readonly loadMesoRate: (ocid: string) => Promise<MesoRateLoad>
  /** 캐릭터별 친 메소 획득량. 계산기 · 핸즈가 캐릭터를 고르면 넥슨 값과 견준다 */
  readonly typedMesoRates: TypedMesoRates
  /** 저장. 계산기 · 핸즈는 친 메소 획득량에 할 일을 `sheet` 로 넘긴다 */
  readonly onSave: (draft: IncomeDraft, sheet?: IncomeSheetState) => void | Promise<void>
  readonly onDelete?: () => void | Promise<void>
  readonly onClose: () => void
}

/**
 * 이 기록을 어느 폼으로 여나. 기록에 박힌 값이 정한다. `hunt` 가 없는 행은 계산기 도입 전에 적힌 것이라 직접 입력으로 연다. 조각이 없어
 * 합계가 곧 획득 메소라 되짚을 수 있다. 새로 적을 때는 계산기로 시작한다.
 */
function huntModeOf(editing: IncomeRecord | undefined): HuntInputMode {
  if (editing === undefined) return 'calculator'
  return editing.hunt?.mode ?? 'manual'
}

/** 폼 몸통. 칸 판 첫 줄에 `입력 방식` 이 서고 칸이 넘치면 창 안에서 굴린다 */
function FormBody({ toggle, children }: { readonly toggle: ReactNode; readonly children: ReactNode }) {
  return (
    <div className="min-h-0 flex-1 overflow-y-auto px-[22px]">
      <FieldCard>
        {toggle}
        {children}
      </FieldCard>
    </div>
  )
}

/** 메소 획득량 줄. 값과 스테퍼가 각각 `ml-auto` 라, 폭 320 의 창처럼 스테퍼가 아랫줄로 내려가도 오른쪽에 선다 */
const RATE_ROW_CLASS = 'min-h-9 py-2 phone:flex-wrap phone:gap-y-1.5'

/** `입력 방식` 줄의 칸. 새로 적을 때는 앞의 간편 입력으로 시작한다 */
const HUNT_INPUT_MODES: readonly HuntInputMode[] = ['calculator', 'hands', 'manual']

const HUNT_INPUT_MODE_LABELS: Record<HuntInputMode, string> = { calculator: '간편 입력', hands: '핸즈', manual: '직접 입력' }

/**
 * 수입 사냥 폼. 계산기 · 핸즈 · 직접 입력 세 모양이고 칸 판 첫 줄의 `입력 방식` 이 고른다. 앱 시트의 사냥과 같은 줄 차례이고, 값과 저장할
 * 기록은 core `useHuntCalculatorForm` · `useHuntHandsForm` · `useHuntManualForm` 이 낸다.
 *
 * 고치기에는 `입력 방식` 줄이 없다. 어느 모양인지는 기록이 정하고 바꾸면 다른 기록이 된다. 모양을 바꾸면 폼을 새로 세운다. 세 모양은 받는
 * 값이 달라 한 모양에서 친 것을 다른 모양으로 옮기면 지어낸 값이 된다.
 *
 * @example <HuntIncomeForm editing={record} dateKey={dateKey} characters={characters} lastHunts={lastHunts} … onClose={close} />
 */
export function HuntIncomeForm(props: HuntFormProps) {
  const [mode, setMode] = useState<HuntInputMode>(huntModeOf(props.editing))
  const toggle =
    props.editing === undefined ? (
      <FieldRow label="입력 방식">
        <Segment
          label="입력 방식"
          size="xs"
          options={HUNT_INPUT_MODES}
          selected={mode}
          labelOf={(each) => HUNT_INPUT_MODE_LABELS[each]}
          onSelect={(next) => {
            if (props.locked !== true) setMode(next)
          }}
        />
      </FieldRow>
    ) : null
  if (mode === 'manual') return <HuntManualForm key={mode} {...props} toggle={toggle} />
  if (mode === 'hands') return <HuntHandsForm key={mode} {...props} toggle={toggle} />
  return <HuntCalculatorForm key={mode} {...props} toggle={toggle} />
}

/**
 * 사냥 계산기. 적는 것이 아니라 계산되는 것이다. 사냥터가 정해지면 메소를 셀 수 있어 앱이 내고, 큰 숫자는 못 치는 합계에 `약` 이 붙는다.
 * 캐릭터 · 지역 · 사냥터는 앞을 골라야 뒤의 목록이 선다.
 */
function HuntCalculatorForm(props: HuntFormProps & { readonly toggle: ReactNode }) {
  const form = useHuntCalculatorForm(props.editing ?? props.seed, {
    dateKey: props.dateKey,
    characters: props.characters,
    lastHunts: props.lastHunts,
    loadMesoRate: props.loadMesoRate,
    typedMesoRates: props.typedMesoRates,
    loadHuntFragmentFloor: props.loadHuntFragmentFloor,
    loadHuntCoreFloors: props.loadHuntCoreFloors,
  })
  const { ocid, region, ground, efficiencyMobs, missedMobs, mesoRate, fragment } = form
  const { saving, removing, submit, remove } = useSheetSubmit(props)
  const mesoLine = useRef<HTMLDivElement>(null)

  return (
    <>
      <FormBody toggle={props.toggle}>
        <CharacterSelectRow
          optionCount={props.characters.length}
          options={characterSelectOptions(props.characters, { level: true })}
          selected={ocid}
          onSelect={(next) => void form.selectCharacter(next)}
        />
        <div role="group" aria-label="지역과 사냥터" className="flex flex-col gap-1">
          <SelectRow<string | null>
            label="지역"
            placeholder="지역 선택"
            // 캐릭터가 없으면 고를 지역을 안 준다. 캐릭터 없이 적힌 옛 기록의 지역만 값으로 남긴다.
            options={
              ocid === null
                ? [
                    { value: null, label: '캐릭터를 먼저 고르세요' },
                    ...(region === null ? [] : [{ value: region.key, label: region.name, icon: getHuntingRegionIconUrl(region.iconAssetId) }]),
                  ]
                : [
                    { value: null, label: '선택 안함' },
                    ...form.regions.map((each) => ({ value: each.key, label: each.name, icon: getHuntingRegionIconUrl(each.iconAssetId) })),
                  ]
            }
            selected={form.regionKey}
            onSelect={form.selectRegion}
          />
          <SelectRow<string | null>
            label="사냥터"
            placeholder="사냥터 선택"
            options={
              region === null
                ? [{ value: null, label: '지역을 먼저 고르세요' }]
                : [{ value: null, label: '선택 안함' }, ...form.grounds.map((each) => ({ value: each.key, label: each.name }))]
            }
            selected={form.groundKey}
            onSelect={form.setGroundKey}
            renderOption={(option, on) => (
              <GroundOption
                region={region}
                ground={option.value === null ? null : (region?.grounds.find((each) => each.key === option.value) ?? null)}
                label={option.label}
                selected={on}
              />
            )}
            below={<GroundSummary chosen={region === null || ground === null || form.killedMobs === null ? null : { region, ground, killedMobs: form.killedMobs }} />}
          />
        </div>
        {/* 효율 조각은 맵이 정한다. 줄은 늘 서고, 사냥터 전에는 40마리 기준 글자를 흐리게 적고 못 누른다 */}
        <FieldRow label="사냥 효율">
          <Segment
            label="사냥 효율"
            size="xs"
            options={MISSED_MOB_OPTIONS.map((missed) => `${efficiencyPercentOf(efficiencyMobs, missed)}%`)}
            selected={`${efficiencyPercentOf(efficiencyMobs, missedMobs)}%`}
            disabled={ground === null}
            onSelect={(option) => {
              const picked = MISSED_MOB_OPTIONS.find((missed) => `${efficiencyPercentOf(efficiencyMobs, missed)}%` === option)
              if (picked !== undefined) form.setMissedMobs(picked)
            }}
          />
        </FieldRow>
        <div className="flex min-h-9 items-center gap-3 rounded-[10px] bg-field px-3 py-2">
          <RowLabel label="소비" />
          {/* 좁은 폭의 창에는 한 줄에 다 들지 않아 단계가 두 켜기 버튼 아래로 내려간다 */}
          <span className="flex min-w-0 flex-1 items-center justify-end gap-3.5 phone:flex-wrap phone:gap-x-2 phone:gap-y-1.5">
            {MESO_BOOSTS.map((boost) => (
              <BoostToggle
                key={boost.id}
                label={boost.label}
                icon={mesoBoostIconOf(boost.id)}
                selected={form.boosts.includes(boost.id)}
                onToggle={() => form.toggleBoost(boost.id)}
              />
            ))}
            {/* 유니온의 부가 배열 끝이라 이 자리가 그 체크 상자 옆이다. 안 켜면 흐리고 못 누른다 */}
            <Segment
              label="유니온의 부 단계"
              size="xs"
              options={UNION_TIERS.map((tier) => `${tier}단계`)}
              selected={`${form.unionTier}단계`}
              disabled={!form.boosts.includes('union')}
              onSelect={(option) => {
                const picked = UNION_TIERS.find((tier) => `${tier}단계` === option)
                if (picked !== undefined) form.setUnionTier(picked)
              }}
            />
          </span>
        </div>
        {/* 메소 획득량과 소재가 한 줄이다. 값 자리의 폭을 못박아 `0%` 와 `258%` 의 글자 폭 차이가 스테퍼를 밀지 않는다 */}
        <div
          ref={mesoLine}
          onClick={focusRowInput}
          className={`${INPUT_ROW_CLASS} ${RATE_ROW_CLASS} ${ocid !== null && !mesoRate.loading ? 'cursor-maple-text' : ''}`}
        >
          <RowLabel label="메소 획득량" />
          <span className="ml-auto flex h-5 w-14 shrink-0 items-center justify-end">
            {ocid !== null && !mesoRate.loading ? (
              // 치는 것은 캐릭터 메획이고 떠나 있으면 아이템까지 더한 결과를 보인다. 결과를 고치게 두면 친 수에 아이템이 한 번 더 붙는다.
              <span className="flex min-w-0 items-baseline gap-1">
                <AmountInput
                  anchor={mesoLine}
                  label="메소 획득량"
                  value={mesoRate.text}
                  onChange={mesoRate.set}
                  chips={COUNT_QUICK_ADDS}
                  action={{ label: '인게임 데이터와 동기화', onPress: mesoRate.sync }}
                  idleText={String(form.appliedRate)}
                  className="w-full min-w-0 bg-transparent text-right text-sm font-bold text-text tabular-nums outline-none"
                />
                <span className="shrink-0 text-xs text-text-muted">%</span>
              </span>
            ) : (
              <span className="text-sm font-bold text-text tabular-nums">{mesoRate.loading ? '…' : `${form.appliedRate}%`}</span>
            )}
          </span>
          <span className="ml-auto">
            <CountStepper anchor={mesoLine} label="소재" unitWord="소재" field={form.sojae} chips={SOJAE_QUICK_ADDS} />
          </span>
        </div>
        <HuntLootCells cells={fragment.cells} />
        {/* 조각 · 코어 가격을 안 적어도 선다. 비면 판 것이 없어 떼는 돈이 0 이다 */}
        <FeeFieldRow {...fragment.fee.row} />
      </FormBody>
      <SaveFooter
        editing={props.editing !== undefined}
        canSave={form.canSave}
        saving={saving}
        removing={removing}
        onSave={() => void submit(form.draft, form.sheet)}
        onDelete={props.onDelete === undefined ? undefined : () => void remove()}
      >
        <div className="flex flex-col gap-3">
          <HuntMesoLine value={form.huntMeso} />
          {/* 합계도 어림이다. 조각 · 코어 값만 실제로 받은 값이고 메소 쪽은 센 값이다 */}
          <AmountFigure value={form.total} unit="메소" approximate />
        </div>
      </SaveFooter>
    </>
  )
}

/**
 * 몬스터파크 핸즈. 필드 레벨이 캐릭터 레벨을 따라 사냥터를 고르지 않고, 쓴 시간 · 캐릭터 레벨 · 메획으로 센다. 지역 · 사냥터 · 사냥 효율 ·
 * 소비 줄이 없다. 소형 재물 획득의 비약과 유니온의 부는 핸즈에 걸리지 않는다. 메획 줄은 캐릭터 메획에 핸즈 혜택을 더한 값이고, 계산기의 소재
 * 자리에 시간 스테퍼가 선다. 미리 센 값이라 `약` 이 붙는다.
 */
function HuntHandsForm(props: HuntFormProps & { readonly toggle: ReactNode }) {
  const form = useHuntHandsForm(props.editing, props)
  const { ocid, mesoRate, fragment } = form
  const { saving, removing, submit, remove } = useSheetSubmit(props)
  const mesoLine = useRef<HTMLDivElement>(null)

  return (
    <>
      <FormBody toggle={props.toggle}>
        <CharacterSelectRow
          optionCount={props.characters.length}
          options={characterSelectOptions(props.characters, { level: true })}
          selected={ocid}
          onSelect={form.selectCharacter}
        />
        {/* 계산기의 메소 획득량 · 소재 줄과 같은 자리 · 같은 모양이다. 치는 것은 캐릭터 메획이고 떠나 있으면 혜택까지 더한 결과를 보인다 */}
        <div
          ref={mesoLine}
          onClick={focusRowInput}
          className={`${INPUT_ROW_CLASS} ${RATE_ROW_CLASS} ${ocid !== null && !mesoRate.loading ? 'cursor-maple-text' : ''}`}
        >
          <RowLabel label="메소 획득량" />
          <span className="ml-auto flex h-5 w-14 shrink-0 items-center justify-end">
            {ocid !== null && !mesoRate.loading ? (
              <span className="flex min-w-0 items-baseline gap-1">
                <AmountInput
                  anchor={mesoLine}
                  label="메소 획득량"
                  value={mesoRate.text}
                  onChange={mesoRate.set}
                  chips={COUNT_QUICK_ADDS}
                  action={{ label: '인게임 데이터와 동기화', onPress: mesoRate.sync }}
                  idleText={String(form.appliedRate)}
                  className="w-full min-w-0 bg-transparent text-right text-sm font-bold text-text tabular-nums outline-none"
                />
                <span className="shrink-0 text-xs text-text-muted">%</span>
              </span>
            ) : (
              <span className="text-sm font-bold text-text tabular-nums">{mesoRate.loading ? '…' : `${form.appliedRate}%`}</span>
            )}
          </span>
          <span className="ml-auto">
            <CountStepper anchor={mesoLine} label="시간" unitWord="시간" field={form.hours} />
          </span>
        </div>
        {/* 지역을 고르지 않으므로 캐릭터가 들어갈 수 있는 지역의 코어가 모두 선다 */}
        <HuntLootCells cells={fragment.cells} />
        <FeeFieldRow {...fragment.fee.row} />
      </FormBody>
      <SaveFooter
        editing={props.editing !== undefined}
        canSave={form.canSave}
        saving={saving}
        removing={removing}
        onSave={() => void submit(form.draft, form.sheet)}
        onDelete={props.onDelete === undefined ? undefined : () => void remove()}
      >
        <div className="flex flex-col gap-3">
          <HuntMesoLine value={form.huntMeso} />
          <AmountFigure value={form.total} unit="메소" approximate />
        </div>
      </SaveFooter>
    </>
  )
}

/**
 * 사냥 직접 입력. 계산기가 못 세는 사냥이라 획득 메소를 사람이 친다. 지역 · 사냥터 · 사냥 효율 · 메소 획득량 네 줄이 없고 소재는 캐릭터 바로
 * 아래에서 계산기와 같은 스테퍼로 받는다. 큰 숫자는 사람이 본 값이라 `약` 이 없다.
 */
function HuntManualForm(props: HuntFormProps & { readonly toggle: ReactNode }) {
  const form = useHuntManualForm(props.editing, props)
  const { saving, removing, submit, remove } = useSheetSubmit(props)
  const sojaeLine = useRef<HTMLDivElement>(null)
  const potion = mesoBoostIconOf('potion')

  return (
    <>
      <FormBody toggle={props.toggle}>
        <CharacterSelectRow
          optionCount={props.characters.length}
          options={characterSelectOptions(props.characters, { level: true })}
          selected={form.ocid}
          onSelect={form.selectCharacter}
        />
        {/* 이름은 그림이 진다. 1소재가 이 비약 하나를 쓴다 */}
        <div ref={sojaeLine} className={`${INPUT_ROW_CLASS} min-h-9 py-2`}>
          {potion === null ? null : <img src={imageSrc(potion)} alt="" className="size-6 shrink-0 object-contain" />}
          <span className="flex-1" />
          <CountStepper anchor={sojaeLine} label="소재" unitWord="소재" field={form.sojae} chips={SOJAE_QUICK_ADDS} />
        </div>
        {/* 계산기에서 앱이 세는 줄이 여기서는 치는 칸이다. 같은 이름이라 두 모양을 오가도 눈이 안 미끄러진다 */}
        <AmountRow label="획득 메소" value={form.typedMesoText} onChange={form.setTypedMesoText} unitWord="메소" reading chips={MESO_QUICK_ADDS} />
        {/* 지역을 고르지 않으므로 캐릭터가 들어갈 수 있는 지역의 코어가 모두 선다 */}
        <HuntLootCells cells={form.fragment.cells} />
        <FeeFieldRow {...form.fragment.fee.row} />
      </FormBody>
      <SaveFooter
        editing={props.editing !== undefined}
        canSave={form.canSave}
        saving={saving}
        removing={removing}
        onSave={() => void submit(form.draft)}
        onDelete={props.onDelete === undefined ? undefined : () => void remove()}
      >
        <AmountFigure value={form.total} unit="메소" />
      </SaveFooter>
    </>
  )
}
