/**
 * 시트 드롭다운 값 한 줄과 목록 줄 오른쪽 끝 보유 개수의 브라우저 판. 앱과 같은 크기 · 간격으로 세우고, 아이콘은 `<img>` 로 그린다
 */
import { getAssetImage } from '@maple-routine/core/lib/assets/asset-lookup'

import type { HeldNotes as AppHeldNotes, SelectValue as AppSelectValue } from '../../../src/app/cashbook/select-value'
import { TABULAR_NUMS } from '../../../src/constants/style/text-styles'
import { imageUri } from '../../image'
import { View } from '../../native'
import { Text } from '../../parts/atoms/Text'

export type { SelectDecor } from '../../../src/app/cashbook/select-value'

/**
 * 아이콘 · 레벨 · 이름 한 줄. 닫힌 줄은 오른쪽, 목록 줄은 왼쪽에 놓인다
 * @example <SelectValue label="강은호" decor={decor} tone="value" />
 */
export function SelectValue(props: Parameters<typeof AppSelectValue>[0]): React.JSX.Element {
  const { decor } = props
  const ink =
    props.tone === 'selected'
      ? 'font-semibold text-primary-ink'
      : props.tone === 'muted'
        ? 'text-text-disabled'
        : props.tone === 'option'
          ? 'text-text'
          : 'font-semibold text-text'
  const sub = props.tone === 'selected' ? 'text-primary-ink' : 'text-text-muted'
  return (
    <View className="min-w-0 shrink flex-row items-center justify-end gap-1.5">
      {decor?.icon != null && (
        <img
          data-testid={props.testID === undefined ? undefined : `${props.testID}-icon`}
          src={imageUri(decor.icon)}
          alt=""
          style={{ width: decor.iconSize, height: decor.iconSize, objectFit: 'contain' }}
        />
      )}
      {decor?.level != null && (
        <Text
          testID={props.testID === undefined ? undefined : `${props.testID}-level`}
          className={`text-11 ${sub}`}
          style={TABULAR_NUMS}
        >
          {`Lv.${decor.level}`}
        </Text>
      )}
      <Text testID={props.nameTestID} numberOfLines={1} className={`shrink text-sm ${ink}`}>
        {props.label}
      </Text>
    </View>
  )
}

/** 보유 개수 앞 아이템 그림의 한 변 */
const HELD_ICON_SIZE = 16

/**
 * 목록 줄 오른쪽 끝의 `[아이템 그림] n개`. 아이템마다 하나씩 옆으로 서고, 그 아이템의 가장 긴 개수가 개수 칸의 폭을 정한다
 * @example <HeldNotes notes={decor.listNotes} selected={isSelected} testID="income-sheet-chain-option-ocid-1-note" />
 */
export function HeldNotes(props: Parameters<typeof AppHeldNotes>[0]): React.JSX.Element {
  const ink = props.selected ? 'text-primary-ink' : 'text-text-muted'
  return (
    <View testID={props.testID} className="ml-auto shrink-0 flex-row items-center gap-2.5">
      {props.notes.map((note) => {
        const icon = getAssetImage(note.iconAssetId)
        const size = { width: HELD_ICON_SIZE, height: HELD_ICON_SIZE }
        return (
          <View key={note.id} aria-label={`${note.name} ${note.text}`} className="flex-row items-center gap-1">
            {icon === null ? <View style={size} /> : <img src={imageUri(icon)} alt="" style={{ ...size, objectFit: 'contain' }} />}
            <View>
              <Text className="text-11 opacity-0" style={TABULAR_NUMS}>
                {note.widest}
              </Text>
              <Text className={`absolute right-0 text-11 ${ink}`} style={TABULAR_NUMS}>
                {note.text}
              </Text>
            </View>
          </View>
        )
      })}
    </View>
  )
}
