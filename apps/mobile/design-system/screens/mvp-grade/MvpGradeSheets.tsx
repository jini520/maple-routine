/**
 * 설정 ID 이력 상세의 바텀시트 둘(등급 변경 · 기록 고치기)의 브라우저 판. 머리가 제목과 시작일 고르개이고, 본문이 7칸 격자 · 혜택 한 줄 ·
 * 고른 날의 뜻 한 줄, 바닥이 `저장` 이다. 시작일 고르개는 눌러도 달력을 열지 않는다
 */
import { useState } from 'react'

import { MVP_GRADE_EDIT_COPY, MVP_GRADE_REMOVE_LINE } from '@maple-routine/core/features/mvp-grade/settings-copy'
import { mvpBenefitText, type MvpGradeKey } from '@maple-routine/core/lib/mvp/grades'
import type { MvpGradeEntry } from '@maple-routine/core/lib/mvp/history'

import type {
  GradeChangeSheet as AppGradeChangeSheet,
  GradeEditSheet as AppGradeEditSheet,
} from '../../../src/app/mvp-grade/MvpGradeSheets'
import { Pressable, View } from '../../native'
import { Text } from '../../parts/atoms/Text'
import { DateSelect } from '../../parts/molecules/DateSelect'
import { MvpGradeGrid } from '../../parts/molecules/MvpGradeGrid'
import { BottomSheet, SheetActionButton } from '../../parts/organisms/BottomSheet'

function noop(): void {}

/** 시트 하나의 틀. 머리 오른쪽에 시작일 고르개가 선다 */
function GradeSheet(props: {
  title: string
  dateSelect: React.ReactNode
  grade: MvpGradeKey
  onGrade: (grade: MvpGradeKey) => void
  description: string
  canSave: boolean
  onDelete?: () => void
  onClose: () => void
}): React.JSX.Element {
  return (
    <BottomSheet
      testId="mvp-grade-sheet"
      label={props.title}
      onClose={props.onClose}
      header={
        <View className="min-h-[26px] flex-row items-center justify-between gap-2">
          <Text className="shrink text-base font-bold text-text">{props.title}</Text>
          {props.dateSelect}
        </View>
      }
      footer={
        <>
          <SheetActionButton label="저장" disabled={!props.canSave} onPress={noop} />
          {props.onDelete !== undefined && (
            <Pressable role="button" aria-label={MVP_GRADE_REMOVE_LINE} onPress={props.onDelete} className="items-center py-2">
              <Text className="text-xs font-semibold text-error-ink">{MVP_GRADE_REMOVE_LINE}</Text>
            </Pressable>
          )}
        </>
      }
    >
      <View className="gap-3 px-4">
        <MvpGradeGrid selected={props.grade} onSelect={props.onGrade} />
        <Text className="text-xs text-text-muted">{mvpBenefitText(props.grade)}</Text>
        <Text className="text-xs text-text-muted">{props.description}</Text>
      </View>
    </BottomSheet>
  )
}

/** 시작일 알약 */
function StartDateField(props: { dateKey: string }): React.JSX.Element {
  return <DateSelect dateKey={props.dateKey} label="시작일" onPress={noop} testID="mvp-grade-sheet-date" />
}

function currentGradeOf(history: readonly MvpGradeEntry[]): MvpGradeKey | null {
  return history[history.length - 1]?.grade ?? null
}

/**
 * 등급을 바꾸는 시트. 시작일은 오늘이고 등급은 지금 등급에서 시작한다
 * @example <GradeChangeSheet history={history} todayDateKey="2026-11-26" onSave={save} onClose={noop} />
 */
export function GradeChangeSheet(props: Parameters<typeof AppGradeChangeSheet>[0]): React.JSX.Element {
  const [grade, setGrade] = useState<MvpGradeKey>(currentGradeOf(props.history) ?? 'normal')

  return (
    <GradeSheet
      title={MVP_GRADE_EDIT_COPY.change.title}
      dateSelect={<StartDateField dateKey={props.todayDateKey} />}
      grade={grade}
      onGrade={setGrade}
      description={MVP_GRADE_EDIT_COPY.change.description}
      canSave
      onClose={props.onClose}
    />
  )
}

/**
 * 이력 한 줄을 고치는 시트. 시작일과 등급은 고칠 줄의 것에서 시작한다
 * @example <GradeEditSheet history={history} startDate="2026-07-30" todayDateKey="2026-11-26" onSave={save} onDelete={noop} onClose={noop} />
 */
export function GradeEditSheet(props: Parameters<typeof AppGradeEditSheet>[0]): React.JSX.Element {
  const [grade, setGrade] = useState<MvpGradeKey>(props.history.find((entry) => entry.startDate === props.startDate)?.grade ?? 'normal')

  return (
    <GradeSheet
      title={MVP_GRADE_EDIT_COPY.edit.title}
      dateSelect={<StartDateField dateKey={props.startDate} />}
      grade={grade}
      onGrade={setGrade}
      description={MVP_GRADE_EDIT_COPY.edit.description}
      canSave
      onDelete={props.onDelete}
      onClose={props.onClose}
    />
  )
}
