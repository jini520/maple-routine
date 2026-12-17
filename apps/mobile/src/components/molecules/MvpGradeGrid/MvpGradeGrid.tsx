import { Image, Pressable, View } from 'react-native'

import { Text } from '../../atoms'
import { mvpPlateAsset } from '@maple-routine/core/lib/assets/asset-lookup'
import { naturalAspectStyle } from '../../../lib/image-aspect'
import { mvpGrades, type MvpGradeKey } from '@maple-routine/core/lib/mvp/grades'
import { MVP_GRADE_TILE } from './grade-tile'

/**
 * MVP 등급 일곱을 한 줄에서 고르는 7칸 격자. 칸마다 테두리 없는 타일이고, 고른 타일은 `primary-tint` 바탕과 굵은 이름이다.
 * 고르지 않은 타일은 스테퍼 트랙과 같은 반투명 바탕이라 카드 · 칸 · 시트 어디에 놓여도 보인다.
 *
 * @example <MvpGradeGrid selected={grade} onSelect={setGrade} />
 */
export function MvpGradeGrid(props: { selected: MvpGradeKey | null; onSelect: (grade: MvpGradeKey) => void }): React.JSX.Element {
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
            aria-selected={on}
            onPress={() => props.onSelect(grade.key)}
            className={`flex-1 items-center gap-[5px] rounded-[10px] pb-1.5 pt-[7px] ${on ? 'bg-primary-tint' : 'bg-control-track'}`}
          >
            <View style={{ width: MVP_GRADE_TILE, height: MVP_GRADE_TILE }} className="items-center justify-center overflow-hidden rounded-[7px]">
              {source === null ? (
                <Text className="text-10 text-text-muted">일반</Text>
              ) : (
                // 높이를 타일에 맞추고 왼쪽에 붙이면 명패의 왼쪽 정사각(문양)이 보인다.
                <Image
                  source={source}
                  style={[naturalAspectStyle(source, { height: MVP_GRADE_TILE }), { position: 'absolute', left: 0, top: 0 }]}
                  resizeMode="cover"
                />
              )}
            </View>
            <Text className={`text-11 ${on ? 'font-bold text-primary-ink' : 'text-text-muted'}`}>
              {grade.name}
            </Text>
          </Pressable>
        )
      })}
    </View>
  )
}
