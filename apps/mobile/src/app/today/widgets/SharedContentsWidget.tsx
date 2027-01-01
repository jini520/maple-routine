/**
 * 위젯 9. 계정과 메이플 ID 가 공유하는 컨텐츠 진행을 계열별로 그리는 `4×auto` 타일.
 *
 * 지키는 것 셋.
 *
 * ① 계열은 두 열로 서고 두 열의 줄 수가 가장 고른 지점에서 가른다. 오른쪽이 비면 한 열이다.
 * ② 줄을 누를 수 없다. 값이 게임에서 오므로 앱이 못 뒤집는다.
 * ③ 고른 메이플 ID 의 추적 캐릭터만 모은다. 에픽 던전 · 메이플 유니온의 한도는 메이플 ID 마다 따로다. 고를 메이플 ID 가 둘
 *    이상이면 제목 줄 오른쪽 위젯 드롭다운 버튼으로 고른다.
 *
 * 태블릿은 고르지 않고 메이플 ID 를 모두 위아래로 놓는다. 계열은 한 줄에 나란히 선다.
 *
 * @see docs/features/today.md 위젯 정책
 */

import { View } from 'react-native'

import { DoneShade, Text } from '../../../components/atoms'
import { WidgetSelect } from '../../../components/organisms/WidgetSelect/WidgetSelect'
import { contentIconOf } from '@maple-routine/core/features/content-scheduler/content-art'
import { splitSharedColumns } from '@maple-routine/core/features/today/shared-columns'
import { useTodaySharedMapleIdStore } from '@maple-routine/core/features/today/shared-maple-id'
import { TABULAR_NUMS } from '../../../constants/style/text-styles'
import { isTabletLayout, useScreenLayout } from '../../../lib/screen-layout'
import type { SharedContentGroupView, SharedContentItemView, SharedMapleIdContentsView } from '@maple-routine/core/features/today/view-model'
import { ContentIconImage } from './ContentIconImage'
import type { WidgetProps } from './types'

/** 한 줄의 최소 높이이자 아이콘 한 변 */
const ITEM_HEIGHT_PX = 20

/** `n/max`. 줄의 진행과 계열 제목의 주간 한도가 같은 모양을 쓴다. */
function CountValue(props: { count: { now: number; max: number }; testID: string }): React.JSX.Element {
  return (
    <Text testID={props.testID} style={TABULAR_NUMS} className="shrink-0 text-11 text-text-muted">
      <Text style={TABULAR_NUMS} className="text-11 font-bold text-text">
        {String(props.count.now)}
      </Text>
      {`/${String(props.count.max)}`}
    </Text>
  )
}

/** 줄 앞의 컨텐츠 아이콘. 완료한 줄은 덮고 체크를 놓고, 한도로 막힌 줄은 끝낸 것이 아니라서 흐리기만 한다 */
function ItemIcon(props: { item: SharedContentItemView }): React.JSX.Element {
  const { item } = props
  const icon = contentIconOf(item.contentKey)
  const label = item.isComplete ? ({ accessible: true, role: 'img', accessibilityLabel: '완료' } as const) : ({ 'aria-hidden': true } as const)

  return (
    <View
      {...label}
      testID="shared-icon"
      style={{ width: ITEM_HEIGHT_PX, height: ITEM_HEIGHT_PX }}
      className={`shrink-0 overflow-hidden rounded-[5px] ${item.isWeeklyLimitClosed ? 'opacity-45' : ''}`}
    >
      {icon.image !== null && <ContentIconImage testID="shared-icon-image" image={icon.image} crop={icon.crop} />}
      {item.isComplete && <DoneShade testID="shared-done-check" checkClassName="h-[11px] w-[11px]" />}
    </View>
  )
}

function SharedItemRow(props: { item: SharedContentItemView }): React.JSX.Element {
  const { item } = props

  return (
    <View
      testID="shared-item"
      className="flex-row items-center gap-1.5"
      style={{ minHeight: ITEM_HEIGHT_PX }}
    >
      <ItemIcon item={item} />
      <Text
        testID="shared-item-name"
        numberOfLines={1}
        className={`min-w-0 flex-1 text-xs leading-tight ${
          item.isComplete || item.isWeeklyLimitClosed ? 'text-text-disabled' : 'font-semibold text-text'
        }`}
      >
        {item.shortName}
      </Text>
      {item.count !== null && <CountValue count={item.count} testID="shared-count" />}
    </View>
  )
}

const TITLE = '계정 및 메이플 ID 공유 컨텐츠'

/** 계열의 `card-inset` 칸 하나. 칸의 색이 계열 사이 경계라 구분선을 긋지 않는다. */
function GroupCell(props: { group: SharedContentGroupView; className?: string }): React.JSX.Element {
  const { group } = props
  return (
    <View testID="shared-group" className={`rounded-[10px] bg-card-inset px-2.5 py-2 ${props.className ?? ''}`}>
      <View className="flex-row items-center justify-between gap-1.5">
        <Text testID="shared-group-name" className="text-xs font-bold text-text">
          {group.label}
        </Text>
        {group.weeklyLimit !== null && <CountValue count={group.weeklyLimit} testID="shared-group-count" />}
      </View>
      <View className="mt-1.5 gap-1.5">
        {group.items.map((item) => (
          <SharedItemRow key={item.contentKey} item={item} />
        ))}
      </View>
    </View>
  )
}

/** 태블릿에서 메이플 ID 하나의 묶음. 이름을 모르면(소속을 읽기 전) 이름 줄을 두지 않는다 */
function MapleIdGroups(props: { mapleId: SharedMapleIdContentsView }): React.JSX.Element {
  const { name, groups } = props.mapleId
  return (
    <View testID="shared-maple-id" className="gap-1.5">
      {name !== '' && (
        <Text testID="shared-maple-id-name" numberOfLines={1} className="text-11 font-bold text-text-muted">
          {name}
        </Text>
      )}
      <View className="flex-row gap-2">
        {groups.map((group) => (
          <GroupCell key={group.category} group={group} className="min-w-0 flex-1" />
        ))}
      </View>
    </View>
  )
}

export function SharedContentsWidget({ data }: WidgetProps): React.JSX.Element {
  const selectMapleId = useTodaySharedMapleIdStore((state) => state.select)
  // 고를 메이플 ID 가 하나면 버튼을 그리지 않는다. 고를 것이 없다.
  const canSelect = data.sharedMapleIds.length >= 2 && data.selectedSharedMapleId !== null
  const tablet = isTabletLayout(useScreenLayout())

  if (tablet) {
    return (
      <View testID="widget-shared-contents" className="gap-3 p-3.5">
        <Text className="text-11 font-bold text-text-muted">{TITLE}</Text>
        {data.sharedContentsByMapleId
          .filter((mapleId) => mapleId.groups.length > 0)
          .map((mapleId) => (
            <MapleIdGroups key={mapleId.accountId ?? ''} mapleId={mapleId} />
          ))}
      </View>
    )
  }

  return (
    <View testID="widget-shared-contents" className="p-3">
      <View className="flex-row items-center justify-between gap-2">
        <Text className="shrink-0 text-11 font-bold text-text-muted">{TITLE}</Text>
        {canSelect && (
          <WidgetSelect
            label="공유 컨텐츠를 볼 메이플 ID"
            testID="shared-maple-id-select"
            options={data.sharedMapleIds.map((one) => ({ value: one.accountId, label: one.name }))}
            selected={data.selectedSharedMapleId ?? ''}
            onSelect={selectMapleId}
          />
        )}
      </View>

      {data.sharedContents.length > 0 && (
        <View className="flex-row gap-2 pt-2">
          {splitSharedColumns(data.sharedContents)
            // 오른쪽이 비면 한 열이다. 반폭만 쓰면 그 자체가 여백이다.
            .filter((column) => column.length > 0)
            .map((column) => (
              <View key={column[0]?.category} testID="shared-column" className="min-w-0 flex-1 gap-2">
                {column.map((group) => (
                  <GroupCell key={group.category} group={group} />
                ))}
              </View>
            ))}
        </View>
      )}
    </View>
  )
}
