/**
 * 태블릿 스케줄러 판의 브라우저 판. 컨텐츠 · 보스 스케줄러가 함께 쓴다
 */
import type { SchedulerBoardProps } from '../../../src/app/content-scheduler/SchedulerBoard'
import { Pressable, View } from '../../native'
import { Card } from '../../parts/atoms/Card'
import { Text } from '../../parts/atoms/Text'

/**
 * 캐릭터(공유 탭은 메이플 ID) 하나의 머리와 그 목록을 담은 카드
 * @example <SchedulerBoard face={face} name="낟낟" caption="Lv.285" manageLabel="보스 관리" onManage={noop}>…</SchedulerBoard>
 */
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
          <Pressable role="button" aria-label={props.manageLabel} className="shrink-0" onPress={props.onManage}>
            <Text className="text-xs font-semibold text-text-muted">관리</Text>
          </Pressable>
        )}
      </View>
      <View className="gap-4">{props.children}</View>
    </Card>
  )
}
