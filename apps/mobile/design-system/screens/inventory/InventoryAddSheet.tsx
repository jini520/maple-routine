/**
 * 아이템 넣기 시트의 브라우저 판. 주인(메이플 ID · 월드) → 아이템 → 수량 차례이고, 아무것도 고르지 않은 처음 모양이다.
 *
 * 앱은 주인 보기를 저장소에서 읽고 아이템 칸을 누르면 입력 카드에 이름이 맞는 아이템 목록을 띄운다. 브라우저 판은 주인 보기를 `owners` 로 받고
 * 아이템 칸을 눌러도 카드를 열지 않는다. 수량 칸은 고른 아이템이 소비 · 기타 · 캐시일 때만 서서 처음 모양에는 없다
 */
import { useState } from 'react'

import { inventoryOwnerKeyOf } from '@maple-routine/core/features/inventory/add-form'
import type { InventoryOwner } from '@maple-routine/core/features/inventory/load'
import { worldEmblemUrl } from '@maple-routine/core/lib/assets/asset-lookup'
import { worldNameOf } from '@maple-routine/core/lib/world/worlds'

import type { InventoryAddSheet as AppInventoryAddSheet } from '../../../src/app/inventory/InventoryAddSheet'
import { imageUri } from '../../image'
import { Pressable, View } from '../../native'
import { Text } from '../../parts/atoms/Text'
import { BottomSheet } from '../../parts/organisms/BottomSheet'
import { SaveRow } from '../cashbook/income/form-shared'
import { FieldCard, FieldRow, SelectRow } from '../cashbook/sheet-fields'

/** 보기 둘째 줄의 월드 엠블럼 높이(px) */
const EMBLEM_HEIGHT_PX = 17

function noop(): void {}

/**
 * 보기 한 줄. 첫 줄은 메이플 ID 이름, 둘째 줄은 월드 아이콘과 그 메이플 ID · 월드의 대표 캐릭터 이름이다
 */
function OwnerOption(props: { owner: InventoryOwner; selected: boolean; testID: string }): React.JSX.Element {
  const emblem = worldEmblemUrl(props.owner.worldKey)
  return (
    <View testID={props.testID} className="gap-0.5">
      <Text numberOfLines={1} className={`text-sm font-semibold ${props.selected ? 'text-primary-ink' : 'text-text'}`}>
        {props.owner.mapleIdName}
      </Text>
      <View className="flex-row items-center gap-1">
        {emblem !== null && (
          <img
            alt={worldNameOf(props.owner.worldKey, props.owner.worldKey)}
            src={imageUri(emblem)}
            style={{ height: EMBLEM_HEIGHT_PX, objectFit: 'contain' }}
          />
        )}
        <Text numberOfLines={1} className={`min-w-0 flex-1 text-xs ${props.selected ? 'text-primary-ink' : 'text-text-muted'}`}>
          {props.owner.characterName}
        </Text>
      </View>
    </View>
  )
}

/**
 * 아이템 넣기 시트
 * @example <InventoryAddSheet owners={owners} onClose={close} />
 */
export function InventoryAddSheet(
  props: Parameters<typeof AppInventoryAddSheet>[0] & {
    /** 메이플 ID · 월드 보기. 앱은 저장소에서 읽는다 */
    readonly owners: readonly InventoryOwner[]
  },
): React.JSX.Element {
  const { owners } = props
  const [ownerKey, setOwnerKey] = useState<string | null>(null)
  return (
    <BottomSheet
      testId="inventory-add-sheet"
      label="아이템 넣기"
      onClose={props.onClose}
      header={<Text className="text-base font-bold text-text">아이템 넣기</Text>}
      footer={<SaveRow editing={false} canSave={false} saving={false} onSave={noop} />}
    >
      <View className="gap-3 px-4">
        <FieldCard>
          <SelectRow
            testID="inventory-add-owner"
            label="메이플 ID · 월드"
            placeholder="메이플 ID · 월드 선택"
            options={owners.map((each) => ({ value: inventoryOwnerKeyOf(each), label: each.label }))}
            selected={ownerKey}
            onSelect={setOwnerKey}
            renderOption={(option, isSelected) => {
              const owner = owners.find((each) => inventoryOwnerKeyOf(each) === option.value)
              return owner === undefined ? null : (
                <OwnerOption owner={owner} selected={isSelected} testID={`inventory-add-owner-row-${option.value ?? ''}`} />
              )
            }}
          />
          <FieldRow label="아이템">
            <Pressable testID="inventory-add-item" role="button" aria-label="아이템" onPress={noop} className="h-5 flex-1">
              <Text numberOfLines={1} className="text-right text-sm text-text-disabled">
                아이템 명
              </Text>
            </Pressable>
          </FieldRow>
        </FieldCard>
      </View>
    </BottomSheet>
  )
}
