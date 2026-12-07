'use client'

import { FRAGMENT_PRICE_QUICK_ADDS } from '@maple-routine/core/constants/domain/meso-quick-adds'
import { COUNT_QUICK_ADDS } from '@maple-routine/core/constants/domain/quick-adds'
import { HEXA_MODES, useHexaMatrixForm } from '@maple-routine/core/features/cashbook/hexa-matrix-form'
import type { SpendDraft } from '@maple-routine/core/features/cashbook/records'
import { useSpendSubmit } from '@maple-routine/core/features/cashbook/use-spend-submit'
import { getAssetImage, solErdaFragmentIcon } from '@maple-routine/core/lib/assets/asset-lookup'
import { hexaCoreLabel, type HexaCore, type HexaStorages } from '@maple-routine/core/lib/cashbook/hexa-matrix'
import type { HexaStorageChecks } from '@maple-routine/core/storage/hexa-storage-checks'
import type { SpendRecord } from '@maple-routine/core/storage/spend'
import { useRef, type MouseEvent } from 'react'

import { imageSrc } from '../../lib/image-ref'
import { CheckBox } from '../atoms/CheckBox'
import { AmountFigure } from '../molecules/AmountFigure'
import { LevelRangeGrid } from '../molecules/LevelRangeGrid'
import {
  AmountInput,
  AmountRow,
  CheckLine,
  FieldCard,
  INPUT_CLASS,
  INPUT_ROW_CLASS,
  ROW_CLASS,
  RowLabel,
  SaveFooter,
  SegmentRow,
  SelectRow,
  characterSelectOptions,
  type CashbookCharacter,
} from './CashbookFields'

/** 그림이 있으면 그 그림. 없으면 아무것도 안 선다 */
function AssetIcon({ assetId, className }: { readonly assetId: string; readonly className: string }) {
  const icon = getAssetImage(assetId)
  return icon === null ? null : <img src={imageSrc(icon)} alt="" className={`shrink-0 object-contain ${className}`} />
}

/** 코어의 스킬 그림과 첫 스킬 이름. 여러 스킬을 묶은 코어는 `외 n` 을 붙여 한 줄에 둔다 */
function CoreName({ core, ink }: { readonly core: HexaCore; readonly ink: string }) {
  const { first, more } = hexaCoreLabel(core.name)
  return (
    <>
      <AssetIcon assetId={core.iconAssetId} className="size-5" />
      <span className={`truncate text-sm ${ink}`}>{first}</span>
      {more > 0 ? <span className="shrink-0 rounded-full bg-control-track px-1.5 py-px text-10 font-semibold text-text-muted">{`외 ${more}`}</span> : null}
    </>
  )
}

/**
 * 지출 헥사 매트릭스 폼. 앱 시트의 `HexaMatrixForm` 이고, `강화 종류` 줄의 세그먼트로 헥사 스킬 · 헥사 스탯을 오간다. 값과 저장할 기록은
 * 앱과 같은 core `useHexaMatrixForm` 이 낸다.
 *
 * 헥사 강화는 메소 대신 솔 에르다 조각을 쓴다. 필요 조각에서 교환 불가를 먼저 빼고, 보관 중인 조각 사용을 켜면 같은 메이플 ID 캐릭터의
 * 보관에서 최대한 가져온다. 남은 조각에 개당 가격을 곱한 것이 금액이라, 곱할 조각이 없으면 가격 칸이 잠긴다.
 *
 * 코어 줄은 앱이 두 줄(종류 · 스킬 이름)인 것을 한 줄에 둔다. 480 창은 한 줄에 다 들어가고, 고르기 전과 같은 높이라 아래 줄이 안 흔들린다.
 *
 * @example <HexaMatrixForm editing={record} dateKey={dateKey} characters={characters} hexaStorageChecks={checks} loadRememberedLevels={load} loadHexaStorages={loadStorages} onSave={save} onClose={close} />
 */
export function HexaMatrixForm(props: {
  readonly editing?: SpendRecord
  readonly dateKey: string
  readonly characters: readonly CashbookCharacter[]
  /** 새 폼의 두 체크. 직전에 새 헥사 기록을 저장한 때의 상태다 */
  readonly hexaStorageChecks: HexaStorageChecks
  /** 캐릭터의 기억한 코어 레벨 조회. 강화 전이 그 레벨로 선다 */
  readonly loadRememberedLevels: (ocid: string, kind: 'hexa') => Promise<Readonly<Record<string, number>>>
  /** 캐릭터의 조각 보관 조회. 렌더마다 새 함수를 넘기면 조회가 렌더마다 다시 돈다 */
  readonly loadHexaStorages: (ocid: string, dateKey: string, excludeRecordId: string | undefined) => Promise<HexaStorages | null>
  readonly onSave: (draft: SpendDraft) => void | Promise<void>
  readonly onDelete?: () => void | Promise<void>
  readonly onClose: () => void
}) {
  const editing = props.editing !== undefined
  const form = useHexaMatrixForm(props.editing, {
    dateKey: props.dateKey,
    characters: props.characters,
    hexaStorageChecks: props.hexaStorageChecks,
    loadRememberedLevels: props.loadRememberedLevels,
    loadHexaStorages: props.loadHexaStorages,
  })
  const { saving, submit, remove } = useSpendSubmit(props)
  const { core, activationFragments, allocation, useStorage, priceNeeded, left, fragments } = form
  const fragmentIcon = solErdaFragmentIcon()
  const priceRow = useRef<HTMLDivElement>(null)

  /** 가격 줄 어디를 눌러도 칸이 초점을 받는다. 줄 안의 체크는 빼고. 체크가 든 줄이라 `label` 로 감싸면 누름이 체크로 간다 */
  function focusPrice(event: MouseEvent<HTMLDivElement>): void {
    if (event.target instanceof Element && event.target.closest('button') !== null) return
    priceRow.current?.querySelector('input')?.focus()
  }

  return (
    <>
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-[22px] pb-0.5">
        <FieldCard>
          <SelectRow
            label="캐릭터"
            placeholder="캐릭터 선택"
            options={characterSelectOptions(props.characters)}
            selected={form.ocid}
            onSelect={form.selectCharacter}
          />
          {/* 고쳐 열면 기록이 무엇이었는지가 정해져 있어 오가지 못한다 */}
          <SegmentRow label="강화 종류" options={HEXA_MODES} selected={form.mode} disabled={editing} onSelect={form.setMode} />
          {form.mode === '헥사 스킬' ? (
            <>
              <SelectRow
                label="코어"
                placeholder={form.ocid === null ? '캐릭터를 먼저 고르세요' : '코어 선택'}
                options={form.cores.map((each) => ({ value: each.name, label: each.name, group: each.kind.name }))}
                selected={form.coreName}
                onSelect={form.selectCore}
                disabled={form.cores.length === 0}
                value={
                  core === null ? undefined : (
                    <>
                      <AssetIcon assetId={core.kind.iconAssetId} className="size-[18px]" />
                      <span className="shrink-0 text-11 text-text-muted">{core.kind.name}</span>
                      <span className="w-1 shrink-0" />
                      <CoreName core={core} ink="font-bold text-text" />
                    </>
                  )
                }
                renderOption={(option, on) => {
                  const each = form.cores.find((candidate) => candidate.name === option.value)
                  return each === undefined ? null : <CoreName core={each} ink={on ? 'font-bold text-accent-ink' : 'font-bold text-text'} />
                }}
              />
              <div className="rounded-[10px] bg-field px-3 py-2.5">
                <LevelRangeGrid
                  min={0}
                  max={core?.kind.maxLevel ?? 30}
                  range={form.range}
                  editing={form.editingEnd}
                  disabled={core === null}
                  onChange={form.changeRange}
                />
              </div>
            </>
          ) : (
            <>
              <SelectRow
                label="스탯"
                placeholder="스탯 선택"
                options={form.stats.map((each) => ({ value: each.key, label: each.name }))}
                selected={form.statKey}
                onSelect={form.setStatKey}
              />
              {/* 헥사 스탯은 초기화하고 다시 올릴 수 있어 이번 기록에 활성화가 드는지를 고른다. 비용을 모르는 스탯은 막는다 */}
              <button
                type="button"
                role="checkbox"
                aria-checked={form.activation}
                aria-label="이번 기록에 활성화 포함"
                disabled={activationFragments === undefined}
                onClick={form.toggleActivation}
                className={`${ROW_CLASS} min-h-9 py-2 text-left enabled:hover:bg-hover disabled:opacity-40`}
              >
                <CheckBox checked={form.activation && activationFragments !== undefined} />
                <span className="flex-1 text-sm font-semibold text-text">이번 기록에 활성화 포함</span>
                <span className={`shrink-0 text-sm tabular-nums ${form.activation ? 'font-bold text-accent-ink' : 'text-text-subtle'}`}>
                  {activationFragments === undefined ? '' : `+${activationFragments.toLocaleString()}개`}
                </span>
              </button>
              <AmountRow
                label="강화에 쓴 조각"
                value={form.enhanceText}
                onChange={form.setEnhanceText}
                unitWord="개"
                chips={COUNT_QUICK_ADDS}
                note="솔 에르다 조각"
              />
            </>
          )}
        </FieldCard>

        <FieldCard>
          <div className={`${ROW_CLASS} min-h-9 py-2`}>
            {fragmentIcon === null ? null : <img src={imageSrc(fragmentIcon)} alt="" className="size-6 shrink-0 object-contain" />}
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="text-xs text-text-muted">필요 조각</span>
              {form.fragmentDetail === null ? null : <span className="text-11 text-text-muted">{form.fragmentDetail}</span>}
            </span>
            {/* 교환 불가와 보관 몫을 뺀 수다. 줄인 수와 원래 수 사이(4)가 줄의 다른 칸 사이(12)보다 좁아야 한 값으로 읽힌다 */}
            <span className="ml-auto flex items-baseline gap-1">
              <span className="text-lg font-bold text-text tabular-nums">{left === null ? '-' : left.toLocaleString()}</span>
              {fragments !== null && left !== fragments ? (
                <span className="text-sm text-text-subtle tabular-nums line-through">{fragments.toLocaleString()}</span>
              ) : null}
              <span className="text-xs text-text-muted">개</span>
            </span>
          </div>
          <AmountRow
            label="교환 불가"
            value={form.untradableText}
            onChange={form.setUntradableText}
            unitWord="개"
            chips={COUNT_QUICK_ADDS}
            note="이벤트로 얻은 교환 불가 솔 에르다 조각"
          />
          {/* 교환 불가처럼 필요 조각을 줄이는 칸이라 바로 아래에 둔다. 꺼져 있어도 켜면 가져올 개수를 흐리게 보인다 */}
          <button
            type="button"
            role="checkbox"
            aria-checked={useStorage}
            aria-label="보관 중인 조각 사용"
            onClick={form.toggleUseStorage}
            className={`${ROW_CLASS} min-h-9 py-2 text-left hover:bg-hover`}
          >
            <CheckBox checked={useStorage} />
            <span className="flex-1 text-xs text-text-muted">보관 중인 조각 사용</span>
            <span className={`shrink-0 text-sm tabular-nums ${useStorage ? 'font-bold text-accent-ink' : 'text-text-subtle'}`}>
              {allocation === null ? '-' : `${allocation.taken.toLocaleString()}개`}
            </span>
          </button>
          <div ref={priceRow} onClick={focusPrice} className={`${INPUT_ROW_CLASS} min-h-9 py-2 ${priceNeeded ? 'cursor-(--text-cursor)' : ''}`}>
            <RowLabel label="개당 가격" />
            {useStorage ? (
              <CheckLine label={'보관 중인 조각도\n지출로 기록하기'} small checked={form.storageAsSpend} onToggle={form.toggleStorageAsSpend} />
            ) : null}
            <AmountInput
              anchor={priceRow}
              label="개당 가격"
              value={form.priceText}
              onChange={form.setPriceText}
              disabled={!priceNeeded}
              reading
              unitWord="메소"
              chips={FRAGMENT_PRICE_QUICK_ADDS}
              note="솔 에르다 조각 · 개당"
              className={`${INPUT_CLASS} disabled:opacity-40`}
            />
            <span className={`-ml-1.5 shrink-0 text-xs text-text-muted ${priceNeeded ? '' : 'opacity-40'}`}>메소</span>
          </div>
        </FieldCard>
      </div>
      <SaveFooter
        editing={editing}
        canSave={form.canSave}
        saving={saving}
        onSave={() => {
          if (form.draft !== null) void submit(form.draft)
        }}
        onDelete={props.onDelete === undefined ? undefined : () => void remove()}
      >
        <AmountFigure value={form.amount} unit="메소" />
      </SaveFooter>
    </>
  )
}
