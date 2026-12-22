/**
 * 온보딩 마지막 단계인 기록 시작일 화면의 브라우저 판. MVP 등급 고르기 화면과 같은 틀(제목 · 설명 · 아래 `시작하기`)이다.
 *
 * 앱은 처음 값과 고를 수 있는 날을 기록 시작일 고르기 훅에서 읽는다. 브라우저 판은 그 값을 장면 값으로 받는다
 */
import type { DataStartChoiceRange } from '@maple-routine/core/features/cashbook/range'
import { DATA_START_DESCRIPTION, DATA_START_TITLE } from '@maple-routine/core/features/data-start-date/copy'

import { View } from '../../native'
import { Button } from '../../parts/atoms/Button'
import { Card } from '../../parts/atoms/Card'
import { Text } from '../../parts/atoms/Text'
import { EntryScroll } from '../../parts/templates/EntryScroll'
import { DataStartDateRow } from './DataStartDateRow'

/** 기록 시작일 고르기 장면 하나의 값. 온보딩 단계 · 업데이트 뒤 창 · 설정 창이 함께 받는다 */
export interface DataStartDateScene {
  /** 고른 날(`YYYY-MM-DD`). 앱은 처음에 18개월 하한이다 */
  readonly selected: string
  /** 고를 수 있는 날 */
  readonly range: DataStartChoiceRange
}

function noop(): void {}

/**
 * 기록 시작일 화면
 * @example <DataStartDateScreen scene={{ selected: '2025-05-29', range: { min: '2025-05-29', max: '2026-11-26' } }} />
 */
export function DataStartDateScreen(props: { readonly scene: DataStartDateScene }): React.JSX.Element {
  const { scene } = props
  return (
    <View testID="screen-DataStartDate" className="flex-1">
      <EntryScroll
        onBack={noop}
        footer={
          <Button variant="primary" onPress={noop} className="w-full flex-row items-center justify-center">
            시작하기
          </Button>
        }
      >
        <View className="w-full gap-4">
          <View className="gap-1">
            <Text className="text-lg font-bold text-text">{DATA_START_TITLE}</Text>
            <Text className="text-sm text-text-muted">{DATA_START_DESCRIPTION}</Text>
          </View>
          <Card className="rounded-[14px] bg-surface p-1.5">
            <DataStartDateRow dateKey={scene.selected} range={scene.range} onChange={noop} tone="bg-surface" />
          </Card>
        </View>
      </EntryScroll>
    </View>
  )
}
