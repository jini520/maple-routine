/**
 * 온보딩 마지막 단계의 기록 시작일 화면. MVP 등급 고르기 화면과 같은 틀(제목 · 설명 · 아래 `시작하기`)이다.
 *
 * @see docs/features/settings.md `기록 시작일`
 */
import { useState } from 'react'
import { View } from 'react-native'

import { useAppEntryStore } from '@maple-routine/core/features/app-entry/store'
import { useDataStartChoice } from '@maple-routine/core/features/data-start-date/choice'
import { DATA_START_DESCRIPTION, DATA_START_TITLE } from '@maple-routine/core/features/data-start-date/copy'
import { useToastStore } from '@maple-routine/core/features/toast/store'
import { Button, Card, Text } from '../../components/atoms'
import { EntryScroll } from '../../components/templates/EntryScroll/EntryScroll'
import { useScreenNavigation } from '../../hooks/useScreenNavigation'
import { DataStartDateRow } from './DataStartDateRow'

export function DataStartDateScreen(): React.JSX.Element {
  const navigation = useScreenNavigation()
  const choice = useDataStartChoice(null)
  const [busy, setBusy] = useState(false)
  const ready = choice.range !== null || choice.failed

  async function start(): Promise<void> {
    setBusy(true)
    try {
      await useAppEntryStore.getState().finishDataStartOnboarding(choice.selected)
    } catch {
      useToastStore.getState().showError('저장하지 못했습니다')
    } finally {
      setBusy(false)
    }
  }

  return (
    <View testID="screen-DataStartDate" className="flex-1">
      <EntryScroll
        onBack={() => navigation.goBack()}
        footer={
          <Button
            variant="primary"
            busy={busy}
            disabled={!ready}
            onPress={() => void start()}
            className={`w-full flex-row items-center justify-center${ready ? '' : ' opacity-50'}`}
          >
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
            <DataStartDateRow dateKey={choice.selected} range={choice.range} onAskRange={choice.askRange} onChange={choice.setSelected} tone="bg-surface" />
          </Card>
        </View>
      </EntryScroll>
    </View>
  )
}
