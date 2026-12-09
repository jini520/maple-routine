/**
 * 아이템 구매 · 판매의 아이템 칸의 브라우저 판. 고른 아이템의 그림과 이름을 오른쪽에 세운다. 앱은 누르면 목록이 든 입력 카드를 열고,
 * 브라우저 판은 열지 않는다
 */
import { getAssetImage } from '@maple-routine/core/lib/assets/asset-lookup'

import type { ItemPickField as AppItemPickField } from '../../../src/app/cashbook/item-pick-field'
import { imageUri } from '../../image'
import { Pressable } from '../../native'
import { Text } from '../../parts/atoms/Text'

function noop(): void {}

/**
 * 아이템 칸의 값 자리. 목록에서 고른 아이템이면 이름 앞에 그림이 선다
 * @example <ItemPickField testID="income-sheet-name" label="판매 아이템" placeholder="아이템 명" picked={picked} name={name} onPick={pick} onType={type} />
 */
export function ItemPickField(props: Parameters<typeof AppItemPickField>[0]): React.JSX.Element {
  const icon = props.picked === null ? null : getAssetImage(props.picked.iconAssetId)
  const empty = props.name === ''
  return (
    <Pressable
      testID={props.testID}
      role="button"
      aria-label={props.label}
      onPress={noop}
      className="h-5 flex-1 flex-row items-center justify-end gap-1.5"
    >
      {icon !== null && <img src={imageUri(icon)} alt="" aria-hidden style={{ width: 20, height: 20, objectFit: 'contain' }} />}
      <Text numberOfLines={1} className={`shrink text-right text-sm ${empty ? 'text-text-disabled' : 'font-semibold text-text'}`}>
        {empty ? props.placeholder : props.name}
      </Text>
    </Pressable>
  )
}
