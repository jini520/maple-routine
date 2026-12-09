/**
 * 시트 드롭다운 값 한 줄의 브라우저 판. 아이콘 · 레벨 · 이름을 앱과 같은 크기 · 간격으로 한 줄에 세우고, 아이콘은 `<img>` 로 그린다
 */
import type { SelectValue as AppSelectValue } from '../../../src/app/cashbook/select-value'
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
