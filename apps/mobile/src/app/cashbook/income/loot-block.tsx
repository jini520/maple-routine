/**
 * 전리품 아이템의 블록과 줄. 사냥 전리품 판매의 네 칸과 사냥 폼의 조각 · 코어 칸이 같이 쓴다.
 *
 * 경매장에 파는 아이템(조각 · 코어 · 이벤트)은 블록 하나에 개당 가격 · 개수 두 줄이 서고, NPC 가격이 정해진 소비 아이템은
 * 개수만 치므로 한 줄이다. 둘 다 그림 · 이름이 앞에 서서 무엇을 팔았는지가 줄마다 보인다.
 */
import { Image, View } from 'react-native'

import { PressableCell, Text } from '../../../components/atoms'
import { getAssetImage } from '@maple-routine/core/lib/assets/asset-lookup'
import { TABULAR_NUMS } from '../../../constants/style/text-styles'

/** 블록 머리의 그림 한 변. */
const BLOCK_ICON_SIZE = 26

/**
 * 아이템 그림. 그림을 못 찾으면 자리만 지킨다. 이름의 시작점이 줄마다 갈리지 않게.
 *
 * @param props.label 옆에 이름 글자가 없을 때 그림이 대신 읽어 주는 이름
 */
export function LootIcon(props: { iconAssetId?: string | null; label?: string }): React.JSX.Element {
  const icon = getAssetImage(props.iconAssetId)
  const size = { width: BLOCK_ICON_SIZE, height: BLOCK_ICON_SIZE }
  // 아이템 아이콘은 원본 비율 그대로 둔다. 상자에 맞춰 늘리면 도트가 뭉갠다.
  if (icon === null) return <View style={size} />
  return <Image source={icon} style={size} resizeMode="contain" {...(props.label === undefined ? { 'aria-hidden': true } : { 'aria-label': props.label })} />
}

/**
 * 경매장 아이템 블록. 머리는 그림 · 이름이고 오른쪽에 `right`(조각 · 코어의 보유 개수, 사냥 폼의 개수 칸)가 선다.
 * 머리와 값 줄은 줄 전체가 누르는 자리라, 이름을 눌러도 그 줄의 `CellButton` 이 받는다.
 *
 * @example
 * <LootBlock iconAssetId={fragment.iconAssetId} name="솔 에르다 조각" right={held}>
 *   <LootLine label="개당 가격" unit="메소">…</LootLine>
 * </LootBlock>
 */
export function LootBlock(props: {
  iconAssetId?: string | null
  name: string
  right?: React.ReactNode
  children: React.ReactNode
  testID?: string
}): React.JSX.Element {
  return (
    <View testID={props.testID} className="gap-0.5 rounded-[10px] bg-card-inset px-3 py-2">
      <PressableCell className="min-h-[30px] flex-row items-center gap-2.5">
        <LootIcon iconAssetId={props.iconAssetId} />
        <Text className="shrink text-sm font-semibold text-text">{props.name}</Text>
        {props.right !== undefined && (
          <View className="ml-auto shrink-0 flex-row items-baseline gap-1">{props.right}</View>
        )}
      </PressableCell>
      {props.children}
    </View>
  )
}

/** 블록 안의 값 한 줄. 이름 · 치는 칸 · 단위. */
export function LootLine(props: { label: string; unit: string; children: React.ReactNode }): React.JSX.Element {
  return (
    <PressableCell className="min-h-7 flex-row items-center gap-3">
      <Text className="shrink-0 text-xs text-text-muted">{props.label}</Text>
      {props.children}
      <Text className="-ml-1.5 shrink-0 text-xs text-text-muted">{props.unit}</Text>
    </PressableCell>
  )
}

/** 소비 아이템 한 줄. 이름 아래에 NPC 개당 가격이 작게 서고, 오른쪽이 개수 칸이다. */
export function NpcLootRow(props: {
  iconAssetId?: string
  name: string
  npcPriceMeso: number
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <PressableCell className="min-h-[52px] flex-row items-center gap-2.5 rounded-[10px] bg-card-inset px-3 py-2">
      <LootIcon iconAssetId={props.iconAssetId} />
      <View className="shrink gap-0.5">
        <Text className="text-sm font-semibold text-text">{props.name}</Text>
        <Text className="text-11 text-text-muted" style={TABULAR_NUMS}>
          개당 {props.npcPriceMeso.toLocaleString()} 메소
        </Text>
      </View>
      {props.children}
      <Text className="-ml-1.5 shrink-0 text-xs text-text-muted">개</Text>
    </PressableCell>
  )
}
