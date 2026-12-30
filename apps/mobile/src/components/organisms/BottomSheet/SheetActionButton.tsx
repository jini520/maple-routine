/**
 * 바텀시트 바닥 줄의 주 버튼. 시트 아래 곡률에 맞춘 알약이다.
 *
 * 시트 가장자리에서 떨어지는 간격은 바텀시트가 화면 반경으로 정해 `SheetFooterInset` 으로 내려 준다. 바닥 줄은 좌우 여백 16 을
 * 이미 갖고 있어서, 버튼은 그 나머지만 더 들여쓴다.
 *
 * `busy` 는 서버 답을 기다리는 동안이다. 글자를 가리고 그 자리에 스피너를 그리며 누름을 넘기지 않는다. 흐리게 하지 않는다. 앱에는
 * 누르는 동안 흐려지는 표시가 없어 스피너가 눌렸다는 표시다.
 *
 * @example
 * <BottomSheet footer={<SheetActionButton label="저장" disabled={!canSave} busy={saving} onPress={save} />} …>
 */
import { useContext } from 'react'
import { Pressable, View } from 'react-native'

import { TutorialAnchor } from '../../../lib/tutorial-anchor'
import { Spinner, Text } from '../../atoms'
import { FOOTER_INSET, SheetFooterInset } from './sheet-footer-inset'

export function SheetActionButton(props: {
  label: string
  onPress: () => void
  disabled?: boolean
  busy?: boolean
  testID?: string
}): React.JSX.Element {
  const gap = useContext(SheetFooterInset)
  const busy = props.busy === true
  /** 색을 고르는 값. 기다리는 버튼은 누를 수 없어도 누를 수 있을 때의 색이다 */
  const enabled = busy || props.disabled !== true
  const pressable = enabled && !busy
  return (
    <TutorialAnchor name="sheet-save" style={{ marginHorizontal: gap - FOOTER_INSET }}>
      <Pressable
        role="button"
        aria-label={props.label}
        aria-disabled={!pressable}
        aria-busy={busy}
        disabled={!pressable}
        testID={props.testID}
        onPress={props.onPress}
        // 반경 26 은 높이의 절반이다. 연속 곡률은 아이폰 화면 모서리와 같은 곡선이다.
        style={{ height: 52, borderRadius: 26, borderCurve: 'continuous' }}
        className={`items-center justify-center ${enabled ? 'bg-primary' : 'bg-surface-2'}`}
      >
        {/* 글자를 지우면 버튼 폭이 바뀐다. 숨기기만 하고 자리를 둔다 */}
        <Text className={`text-base font-bold ${enabled ? 'text-on-primary' : 'text-text-disabled'} ${busy ? 'opacity-0' : ''}`}>
          {props.label}
        </Text>
        {busy && (
          <View testID="sheet-action-busy" className="absolute inset-0 items-center justify-center">
            <Spinner size={16} className="text-on-primary" inButton />
          </View>
        )}
      </Pressable>
    </TutorialAnchor>
  )
}
