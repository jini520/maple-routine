/**
 * 빈 상태 molecule 의 브라우저 판. 원 배지 · 제목 · 설명 · 목적지가 있을 때만 서는 버튼. 화면 크기(`page`)는 카드 없이, 칸 크기(`inline`)는
 * 카드 안에 선다
 */
import type { ComponentProps } from 'react'

import type { EmptyState as AppEmptyState } from '../../../src/components/molecules/EmptyState/EmptyState'
import { Pressable, View } from '../../native'
import { Card } from '../atoms/Card'
import { IconBadge } from '../atoms/IconBadge'
import { Text } from '../atoms/Text'

export function EmptyState(props: ComponentProps<typeof AppEmptyState>): React.JSX.Element {
  const { icon, title, description, action, size = 'inline' } = props
  const isPage = size === 'page'

  const body = (
    <>
      <IconBadge testID="empty-state-badge" icon={icon} size={isPage ? 64 : 48} />
      <View className="gap-1">
        <Text testID="empty-state-title" className="text-center text-sm font-bold text-text">
          {title}
        </Text>
        {description !== undefined && (
          <Text
            testID="empty-state-description"
            className={isPage ? 'max-w-[220px] text-center text-xs text-text-muted' : 'mx-auto max-w-[240px] text-center text-xs text-text-muted'}
          >
            {description}
          </Text>
        )}
      </View>
      {action !== undefined && (
        <Pressable role="button" onPress={action.onClick} className={`rounded-full bg-primary ${isPage ? 'px-5 py-2.5' : 'px-4 py-2'}`}>
          <Text className={`font-semibold text-on-primary ${isPage ? 'text-sm' : 'text-xs'}`}>{action.label}</Text>
        </Pressable>
      )}
    </>
  )

  return isPage ? (
    <View testID="empty-state" className="items-center gap-4">
      {body}
    </View>
  ) : (
    <Card testID="empty-state" className="items-center gap-3 px-4 py-8">
      {body}
    </Card>
  )
}
