/**
 * 금액 자체가 아이템 수입 내역을 여는 버튼의 브라우저 판. 금액 왼쪽에 작은 아래 화살표를 단다. 연 트리거는 장면이 그 자리를 재서 팝오버를
 * 띄우도록 `data-popover-anchor` 를 단다
 */
import type { ItemRevenueTriggerProps } from '../../../src/app/boss-profit/ItemRevenueTrigger'
import { View } from '../../native'
import { ChevronDownIcon } from '../../parts/atoms/Icon'

/** 장면이 팝오버를 띄울 때 재는 표식. 한 장면에 연 트리거는 하나다 */
export const POPOVER_ANCHOR_ATTRIBUTE = 'data-popover-anchor'

/**
 * 연 트리거에 다는 표식 속성
 * @example <div {...anchorMark(isOpen)} />
 */
export function anchorMark(isOpen: boolean): Record<string, string> {
  return isOpen ? { [POPOVER_ANCHOR_ATTRIBUTE]: '' } : {}
}

export function ItemRevenueTrigger(props: Omit<ItemRevenueTriggerProps, 'ref'>): React.JSX.Element {
  return (
    <div
      className="rn-view shrink-0 flex-row items-center gap-1"
      data-testid="item-revenue-trigger"
      role="button"
      aria-label={props.label}
      aria-expanded={props.isOpen}
      onClick={props.onPress}
      {...anchorMark(props.isOpen)}
    >
      <View testID="item-revenue-mark">
        {props.markColor === undefined ? (
          <ChevronDownIcon className="h-2.5 w-2.5 text-primary-ink" strokeWidth={2.5} aria-hidden />
        ) : (
          <ChevronDownIcon className="h-2.5 w-2.5" color={props.markColor} strokeWidth={2.5} aria-hidden />
        )}
      </View>
      {props.children}
    </div>
  )
}
