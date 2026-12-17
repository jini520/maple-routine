/**
 * 데이터 삭제 확인 모달의 브라우저 판. 지울 묶음마다 체크 칸이고, 처음에는 아무것도 고르지 않는다. 큰 버튼이 취소이고 삭제는 아래 위험 색 글자
 * 버튼이다
 */
import { useState } from 'react'

import {
  CACHE_DATA_CLEAR_WARNING,
  cacheDataGroupsOf,
  NO_CACHE_DATA_SELECTED,
} from '@maple-routine/core/features/settings/cache-data-groups'
import type { CacheDataSelection } from '@maple-routine/core/storage/cache-data'

import type { CacheClearConfirmProps } from '../../../src/app/settings/CacheClearConfirm'
import { TABULAR_NUMS } from '../../../src/constants/style/text-styles'
import { Pressable, View } from '../../native'
import { CheckBox } from '../../parts/atoms/CheckBox'
import { TrashIcon } from '../../parts/atoms/Icon'
import { Text } from '../../parts/atoms/Text'
import { INSET_ROW_CLASS } from '../../parts/molecules/InsetRow'
import { NoticeModal } from '../../parts/organisms/NoticeModal'

/**
 * 데이터 삭제 확인 모달. 닫혀 있으면 아무것도 그리지 않는다
 * @example <CacheClearConfirm isOpen isClearing={false} counts={counts} onConfirm={noop} onCancel={noop} />
 */
export function CacheClearConfirm(props: CacheClearConfirmProps): React.JSX.Element | null {
  const [selection, setSelection] = useState<CacheDataSelection>(NO_CACHE_DATA_SELECTED)
  const [wasOpen, setWasOpen] = useState(props.isOpen)
  if (props.isOpen !== wasOpen) {
    setWasOpen(props.isOpen)
    if (props.isOpen) setSelection(NO_CACHE_DATA_SELECTED)
  }

  if (!props.isOpen) return null

  const hasSelection = Object.values(selection).some(Boolean)

  return (
    <NoticeModal
      icon={TrashIcon}
      tone="error"
      title="데이터를 삭제할까요?"
      content={
        <View className="gap-1.5">
          {cacheDataGroupsOf(props.counts).map((group) => {
            const isSelected = selection[group.id]
            return (
              <Pressable
                key={group.id}
                role="checkbox"
                aria-checked={isSelected}
                aria-label={group.label}
                disabled={props.isClearing}
                onPress={() => {
                  setSelection((prev) => ({ ...prev, [group.id]: !prev[group.id] }))
                }}
                className={`flex-row items-start gap-2.5 ${INSET_ROW_CLASS}${props.isClearing ? ' opacity-50' : ''}`}
              >
                <View className="mt-px">
                  <CheckBox checked={isSelected} />
                </View>
                <View className="min-w-0 flex-1 gap-0.5">
                  <View className="flex-row items-center justify-between gap-2">
                    <Text className="text-sm font-semibold text-text">{group.label}</Text>
                    {group.count !== undefined && (
                      <Text style={TABULAR_NUMS} className="shrink-0 text-xs font-bold text-text">
                        {group.count}
                      </Text>
                    )}
                  </View>
                  <Text className="text-xs text-text-muted">{group.detail}</Text>
                </View>
              </Pressable>
            )
          })}
        </View>
      }
      option={<Text className="text-xs text-error-ink">{CACHE_DATA_CLEAR_WARNING}</Text>}
      action={{ label: '취소', onPress: props.onCancel, disabled: props.isClearing }}
      secondaryAction={{
        label: '삭제',
        onPress: () => props.onConfirm(selection),
        danger: true,
        busy: props.isClearing,
        disabled: props.isClearing || !hasSelection,
      }}
      onClose={props.onCancel}
      closeDisabled={props.isClearing}
      testId="cache-clear-confirm-overlay"
    />
  )
}
