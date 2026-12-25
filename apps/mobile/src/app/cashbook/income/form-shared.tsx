/**
 * 수입 시트의 분류별 폼이 함께 쓰는 것.
 *
 * 분류마다 폼이 따로 서지만 캐릭터를 고르는 줄과 저장·삭제 줄은 전부 똑같다. 여러 벌로 갈리면
 * 한쪽만 고쳐지는 자리가 생기므로 한 벌만 둔다.
 */
import { SheetActionButton } from '../../../components/organisms/BottomSheet/SheetActionButton'
import { Pressable } from 'react-native'

import { Text } from '../../../components/atoms'
import type { SheetAccount } from '@maple-routine/core/features/cashbook/account-names'
import type { IncomeDraft, IncomeSheetState } from '@maple-routine/core/features/cashbook/records'
import type { IncomeRecord } from '@maple-routine/core/storage/income'

export type { IncomeDraft }

/** 고를 수 있는 캐릭터. `level` 은 사냥 계산기와 사냥 캐릭터 드롭다운이, `worldKey` 는 드롭다운의 월드 엠블럼이 쓴다. */
export interface SheetCharacter {
  ocid: string
  name: string
  level: number | null
  worldKey: string | null
}

/** 저장 줄이 그리는 값과 누를 때 부를 것. 시트가 이것을 받아 바닥에 세운다. */
export interface SaveSlot {
  editing: boolean
  canSave: boolean
  saving: boolean
  onSave: () => void
  onDelete?: () => void
}

/** 분류별 폼이 **전부 받는 것**. 한 분류에만 필요한 것은 각 폼이 따로 받는다. */
export interface IncomeFormProps {
  /** 저장 줄을 시트 바닥으로 올리는 손잡이. 폼이 값을 정하고 자리는 시트가 준다. */
  setSave: (slot: SaveSlot) => void
  dateKey: string
  characters: readonly SheetCharacter[]
  /** 캐릭터 뒤에 서는 메이플 ID 보기. 메이플 ID 를 고를 수 없는 분류는 시트가 빈 배열을 준다. */
  accounts: readonly SheetAccount[]
  /** 있으면 **수정 모드**다. */
  editing?: IncomeRecord
  /** 데모 화면이 적어 두고 여는 새 기록의 값 */
  seed?: IncomeRecord
  onDelete?: () => void | Promise<void>
  /** 던지면 **안 닫는다**. 친 것을 잃지 않는다. 사냥 계산기 · 핸즈는 친 메소 획득량에 할 일을 둘째로 넘긴다. */
  onSave: (draft: IncomeDraft, sheet?: IncomeSheetState) => void | Promise<void>
  onClose: () => void
}

/**
 * 저장 · 삭제 줄. 큰 숫자 **바로 아래**다.
 *
 * 삭제는 **버튼처럼 안 생겼다**. 이미 두 번 눌러야 여기까지 온다.
 */
export function SaveRow(props: {
  editing: boolean
  canSave: boolean
  saving: boolean
  onSave: () => void
  onDelete?: () => void
}): React.JSX.Element {
  return (
    <>
      <SheetActionButton
        label={props.editing ? '수정' : '저장'}
        disabled={!props.canSave || props.saving}
        onPress={props.onSave}
      />

      {props.editing && props.onDelete !== undefined && (
        // (`&& ( … )` 안은 JS 표현식 자리라 `{/* */}` 이 아니라 `//` 다.)
        <Pressable
          role="button"
          aria-label="삭제"
          testID="income-sheet-delete"
          disabled={props.saving}
          onPress={props.onDelete}
          className="items-center py-2"
        >
          <Text className="text-xs font-semibold text-error-ink">삭제</Text>
        </Pressable>
      )}
    </>
  )
}
