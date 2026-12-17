/**
 * 목록을 좁히는 입력 칸 molecule 의 브라우저 판. 돋보기와 한 줄 입력이 선 `card-inset` 칸
 */
import type { SearchFieldProps } from '../../../src/components/molecules/SearchField/SearchField'
import { View } from '../../native'
import { SearchIcon } from '../atoms/Icon'
import { TextInput } from '../atoms/TextInput'

export function SearchField(props: SearchFieldProps): React.JSX.Element {
  return (
    <View className="min-h-11 flex-row items-center gap-2 rounded-[10px] bg-card-inset px-3 py-2">
      <SearchIcon className="h-4 w-4 text-text-muted" strokeWidth={2} aria-hidden />
      <TextInput
        testID={props.testID}
        value={props.value}
        onChangeText={props.onChange}
        placeholder={props.placeholder}
        aria-label={props.placeholder}
        className="h-5 flex-1 py-0 text-sm text-text"
      />
    </View>
  )
}
