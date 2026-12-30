/**
 * 태블릿 스케줄러의 판. 캐릭터(공유 탭은 메이플 ID) 하나의 머리와 그 목록을 카드 하나에 담는다. 컨텐츠 · 보스 스케줄러가 함께 쓴다.
 *
 * @example
 * <SchedulerBoard face={<CharacterPortrait variant="compact" mirrored … />} name="낟낟" caption="Lv.285" manageLabel="보스 관리" onManage={open}>…</SchedulerBoard>
 */
import type { ReactNode } from 'react'
import { Pressable, View } from 'react-native'

import { Card, Text } from '../../components/atoms'

export interface SchedulerBoardProps {
  face: ReactNode
  name: string
  /** 이름 아래 작은 글자. 캐릭터는 레벨, 메이플 ID 는 속한 캐릭터 이름이다. 모르면 `null` */
  caption: string | null
  /** `관리` 를 스크린 리더가 읽는 이름. 무엇의 관리인지 글자에는 없다 */
  manageLabel: string
  /** 없으면 `관리` 가 서지 않는다 */
  onManage?: () => void
  children: ReactNode
}

export function SchedulerBoard(props: SchedulerBoardProps): React.JSX.Element {
  return (
    <Card testID="scheduler-board" className="gap-3 p-4">
      <View testID="scheduler-board-head" className="flex-row items-center gap-3">
        <View className="min-w-0 flex-1 flex-row items-center gap-2.5">
          {props.face}
          <View className="min-w-0 shrink">
            <Text className="text-sm font-bold text-text">{props.name}</Text>
            {props.caption !== null && <Text className="text-11 text-text-muted">{props.caption}</Text>}
          </View>
        </View>
        {props.onManage !== undefined && (
          <Pressable role="button" aria-label={props.manageLabel} hitSlop={8} className="shrink-0" onPress={props.onManage}>
            <Text className="text-xs font-semibold text-text-muted">관리</Text>
          </Pressable>
        )}
      </View>
      <View className="gap-4">{props.children}</View>
    </Card>
  )
}
