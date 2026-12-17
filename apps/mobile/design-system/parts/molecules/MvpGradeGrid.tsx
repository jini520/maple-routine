/**
 * MVP 등급 일곱을 고르는 7칸 격자 molecule 의 브라우저 판. 칸마다 명패 높이를 문양 한 변에 맞추고 왼쪽에 붙여 왼쪽 정사각의 문양만 보인다
 */
import type { ComponentProps } from 'react'

import { mvpPlateAsset } from '@maple-routine/core/lib/assets/asset-lookup'
import { mvpGrades } from '@maple-routine/core/lib/mvp/grades'

import { MVP_GRADE_TILE } from '../../../src/components/molecules/MvpGradeGrid/grade-tile'
import type { MvpGradeGrid as AppMvpGradeGrid } from '../../../src/components/molecules/MvpGradeGrid/MvpGradeGrid'
import { imageUri } from '../../image'
import { Pressable, View } from '../../native'
import { Text } from '../atoms/Text'

export function MvpGradeGrid(props: ComponentProps<typeof AppMvpGradeGrid>): React.JSX.Element {
  return (
    <View className="flex-row gap-1">
      {mvpGrades().map((grade) => {
        const on = grade.key === props.selected
        const source = mvpPlateAsset(grade.key)
        return (
          <Pressable
            key={grade.key}
            role="button"
            aria-label={grade.name}
            onPress={() => props.onSelect(grade.key)}
            className={`flex-1 items-center gap-[5px] rounded-[10px] pb-1.5 pt-[7px] ${on ? 'bg-primary-tint' : 'bg-control-track'}`}
          >
            <View style={{ width: MVP_GRADE_TILE, height: MVP_GRADE_TILE }} className="items-center justify-center overflow-hidden rounded-[7px]">
              {source === null ? (
                <Text className="text-10 text-text-muted">일반</Text>
              ) : (
                <img
                  src={imageUri(source)}
                  alt=""
                  style={{ position: 'absolute', left: 0, top: 0, height: MVP_GRADE_TILE, width: 'auto', maxWidth: 'none' }}
                />
              )}
            </View>
            <Text className={`text-11 ${on ? 'font-bold text-primary-ink' : 'text-text-muted'}`}>{grade.name}</Text>
          </Pressable>
        )
      })}
    </View>
  )
}
