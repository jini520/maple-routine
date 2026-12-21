/**
 * 통계의 사냥 수입 카드의 브라우저 판. 메소 합계와 그 아래 `사냥 메소 · 조각 판매 · 전리품 판매` 설명 줄, 그 아래 카드 폭을 다 쓰는 소재 ·
 * 조각 줄 둘이다.
 *
 * 기간을 옮겨도 높이가 같다. 0 인 줄은 글자만 숨기고, 기록이 없는 기간도 본문을 보이지 않게 그려 높이를 잡는다. 앱은 넘치는 글자를 줄이고
 * 브라우저 판은 한 줄에서 자른다
 */
import { sojaeNoteOf, type HuntTotals } from '@maple-routine/core/features/stats/aggregate'
import { mesoBoostIconOf, solErdaFragmentIcon } from '@maple-routine/core/lib/assets/asset-lookup'
import { formatMesoCompact } from '@maple-routine/core/lib/cashbook/meso-compact'
import type { ImageAssetRef } from '@maple-routine/core/types/image-asset'

import type { HuntSection as AppHuntSection } from '../../../src/app/stats/HuntSection'
import { TABULAR_NUMS } from '../../../src/constants/style/text-styles'
import { imageUri } from '../../image'
import { View } from '../../native'
import { Text } from '../../parts/atoms/Text'
import { StatsSection } from './StatsSection'

/** 가계부 사냥 전리품 블록의 아이템 그림과 같은 크기 */
const ICON_SIZE = 26
const HIDDEN = { opacity: 0 }

/** 아이템 그림. 그림을 못 찾으면 자리만 지킨다. 숫자가 서는 가로 자리가 그림 유무로 바뀌지 않게 */
export function ItemIcon(props: { testID: string; icon: ImageAssetRef | null }): React.JSX.Element {
  const size = { width: ICON_SIZE, height: ICON_SIZE }
  return props.icon === null ? (
    <View testID={props.testID} style={size} />
  ) : (
    <img data-testid={props.testID} src={imageUri(props.icon)} alt="" aria-hidden style={{ ...size, objectFit: 'contain' }} />
  )
}

/**
 * 한 줄 글자. 같은 클래스의 빈 글자로 줄 높이를 잡고 그 위에 글자를 얹는다. 앱이 넘친 글자를 줄여도 줄 높이가 그대로이게 하는 틀이다
 */
function FitLine(props: { testID: string; className: string; hidden?: boolean; children: React.ReactNode }): React.JSX.Element {
  return (
    <View>
      <Text aria-hidden className={props.className} style={HIDDEN}>
        {' '}
      </Text>
      <View className="absolute inset-0 justify-center">
        <Text
          testID={props.testID}
          numberOfLines={1}
          aria-hidden={props.hidden}
          className={props.className}
          style={[TABULAR_NUMS, props.hidden === true ? HIDDEN : undefined]}
        >
          {props.children}
        </Text>
      </View>
    </View>
  )
}

/**
 * 왼쪽에 그림과 큰 값, 오른쪽 끝에 작은 글자를 두는 줄. 오른쪽 글자는 0 이면 숨긴다
 * @example <HuntRow icon={icon} valueTestID="stats-hunt-fragments" value={value} noteTestID="stats-hunt-held" note="보유 조각 845개" noteHidden={false} />
 */
export function HuntRow(props: {
  icon: React.ReactNode
  valueTestID: string
  value: React.ReactNode
  noteTestID: string
  note: string
  noteHidden: boolean
}): React.JSX.Element {
  return (
    <View className="flex-row items-center gap-2 rounded-xl bg-card-inset px-3 py-2">
      {props.icon}
      <View className="min-w-0 flex-1">
        <FitLine testID={props.valueTestID} className="text-base font-bold text-text">
          {props.value}
        </FitLine>
      </View>
      <View className="min-w-0 flex-1">
        <FitLine testID={props.noteTestID} className="text-right text-11 text-text-muted" hidden={props.noteHidden}>
          {props.note}
        </FitLine>
      </View>
    </View>
  )
}

/** 설명 줄. 판매 대금이 0 인 항목은 빼고, 사냥 메소는 늘 적는다. 합계만으로는 판매 대금이 섞였는지 모른다 */
function breakdownOf(totals: HuntTotals): string {
  const parts = [`사냥 메소 ${formatMesoCompact(totals.huntMeso)}`]
  if (totals.fragmentSaleMeso !== 0) parts.push(`조각 판매 ${formatMesoCompact(totals.fragmentSaleMeso)}`)
  if (totals.lootSaleMeso !== 0) parts.push(`전리품 판매 ${formatMesoCompact(totals.lootSaleMeso)}`)
  return parts.join(' · ')
}

export function HuntSection(props: Parameters<typeof AppHuntSection>[0]): React.JSX.Element {
  const { totals } = props
  const unit = 'text-xs font-normal text-text-muted'
  return (
    <StatsSection title="사냥 수입" testID="stats-hunt">
      <View>
        <View testID="stats-hunt-body" className="gap-3" style={totals.recorded ? undefined : HIDDEN} aria-hidden={!totals.recorded}>
          <View className="gap-0.5">
            <Text testID="stats-hunt-total" className="text-lg font-bold text-rise-ink" style={TABULAR_NUMS}>
              {formatMesoCompact(totals.totalMeso)}
              <Text className={unit}> 메소</Text>
            </Text>
            <Text testID="stats-hunt-breakdown" className="text-11 text-text-muted" style={TABULAR_NUMS}>
              {breakdownOf(totals)}
            </Text>
          </View>
          <View className="gap-2">
            <HuntRow
              icon={<ItemIcon testID="stats-hunt-icon-potion" icon={mesoBoostIconOf('potion')} />}
              valueTestID="stats-hunt-sojae"
              value={
                // 큰 값과 단위 사이를 큰 글자의 띄어쓰기만큼 뗀다. 작은 글자의 띄어쓰기는 좁아 붙어 보인다.
                <>
                  {`${totals.sojae.toLocaleString()} `}
                  <Text className={unit}>소재</Text>
                </>
              }
              noteTestID="stats-hunt-manual"
              note={sojaeNoteOf(totals)}
              noteHidden={totals.manualCount === 0 && totals.handsHours === 0}
            />
            <HuntRow
              icon={<ItemIcon testID="stats-hunt-icon-fragment" icon={solErdaFragmentIcon()} />}
              valueTestID="stats-hunt-fragments"
              value={
                // 앞말과 큰 값 사이도 같다. 단위 `개` 는 붙인다.
                <>
                  <Text className={unit}>조각</Text>
                  {` ${totals.fragments.toLocaleString()}`}
                  <Text className={unit}>개</Text>
                </>
              }
              noteTestID="stats-hunt-held"
              note={`보유 조각 ${totals.heldFragments.toLocaleString()}개`}
              noteHidden={totals.heldFragments === 0}
            />
          </View>
        </View>
        {!totals.recorded && (
          <View className="absolute inset-0 items-center justify-center">
            <Text className="text-xs text-text-muted">이 기간에 사냥 기록이 없어요</Text>
          </View>
        )}
      </View>
    </StatsSection>
  )
}
