/**
 * 캐릭터 한 줄 organism 과 그 좌우 슬롯(끌기 핸들 · 대표 별 · 빼기 · 추가 표시)의 브라우저 판. 상자 클래스 · 2줄 글자는 앱의
 * `row-content` 를 읽고, 월드 엠블럼은 높이만 정해 폭을 그림이 정하게 한다
 */
import { worldEmblemUrl } from '@maple-routine/core/lib/assets/asset-lookup'
import { FACE_AVATAR_SIZE } from '@maple-routine/core/lib/face-crop'
import { worldNameOf } from '@maple-routine/core/lib/world/worlds'

import type { CharacterRowProps } from '../../../src/components/organisms/CharacterRow/CharacterRow'
import type { RemoveButtonProps } from '../../../src/components/organisms/CharacterRow/RemoveButton'
import type { RepresentativeStarProps } from '../../../src/components/organisms/CharacterRow/RepresentativeStar'
import { ROW_CLASS, captionText } from '../../../src/components/organisms/CharacterRow/row-content'
import { imageUri } from '../../image'
import { Pressable, View } from '../../native'
import { useThemeAppearance } from '../../theme'
import { GripVerticalIcon, PlusIcon, StarIcon, XIcon } from '../atoms/Icon'
import { Text } from '../atoms/Text'
import { CharacterAvatar, UnknownCharacterFace } from '../molecules/CharacterAvatar'

export function CharacterRow(props: CharacterRowProps): React.JSX.Element {
  const emblem = worldEmblemUrl(props.worldKey)
  const caption = captionText(props.level, props.jobClass)

  const body = (
    <>
      {props.leading}
      <CharacterAvatar
        overFrame
        imageTestID="character-row-face"
        mirrored
        imageUrl={props.imageUrl}
        name={props.name}
        size={FACE_AVATAR_SIZE}
        unavailable={props.unavailable}
        className="shrink-0"
        fallback={<UnknownCharacterFace testID="character-row-face-fallback" size={FACE_AVATAR_SIZE} mirrored />}
      />
      <View className="min-w-0 flex-1 gap-0.5">
        <View className="flex-row items-center gap-1">
          {emblem !== null && (
            <View testID="character-row-emblem" className="shrink-0">
              <img src={imageUri(emblem)} alt={worldNameOf(props.worldKey, '')} style={{ height: 17, width: 'auto' }} />
            </View>
          )}
          <Text numberOfLines={1} className="min-w-0 flex-1 text-sm font-semibold text-text">
            {props.name}
          </Text>
        </View>
        {props.unavailable === true ? (
          <Text testID="character-row-caption" numberOfLines={1} className="text-xs text-error-ink">
            조회할 수 없는 캐릭터
          </Text>
        ) : (
          caption !== null && (
            <Text testID="character-row-caption" numberOfLines={1} className="text-xs text-text-muted">
              {caption}
            </Text>
          )
        )}
      </View>
      {props.trailing}
    </>
  )

  return props.onPress === undefined ? (
    <View testID={props.testID ?? 'character-row'} className={ROW_CLASS}>
      {body}
    </View>
  ) : (
    <Pressable testID={props.testID ?? 'character-row'} role="button" onPress={props.onPress} className={ROW_CLASS}>
      {body}
    </Pressable>
  )
}

/** 후보 줄 오른쪽의 추가 표시. 누르는 것은 줄 전체다 */
export function AddMark(): React.JSX.Element {
  return (
    <View testID="add-mark" className="shrink-0 px-1">
      <PlusIcon className="h-5 w-5 text-text-muted" strokeWidth={2} aria-hidden />
    </View>
  )
}

/** 선택된 줄 왼쪽의 끌기 핸들. 점의 채움 색은 테마 값을 프롭으로 준다 */
export function DragHandle(): React.JSX.Element {
  const { definition } = useThemeAppearance()
  return (
    <View testID="drag-handle" aria-label="순서 변경" className="shrink-0 px-0.5 py-2">
      <GripVerticalIcon className="h-[18px] w-[18px] text-text-muted" fill={definition.textMuted} strokeWidth={1.5} aria-hidden />
    </View>
  )
}

/** 선택된 줄의 빼기 버튼 */
export function RemoveButton(props: RemoveButtonProps): React.JSX.Element {
  return (
    <Pressable role="button" aria-label={`${props.label} 선택 해제`} onPress={props.onPress} className="h-11 w-10 shrink-0 items-center justify-center">
      <XIcon className="h-5 w-5 text-text-muted" strokeWidth={2} aria-hidden />
    </Pressable>
  )
}

/** 대표 캐릭터 별. 대표가 다른 줄에 정해졌으면 톤만 낮춘다 */
export function RepresentativeStar(props: RepresentativeStarProps): React.JSX.Element {
  const { definition } = useThemeAppearance()
  return (
    <Pressable
      role="button"
      aria-label={`${props.label} 대표 캐릭터`}
      onPress={props.onPress}
      className={`h-11 w-10 shrink-0 items-center justify-center${props.dimmed === true ? ' opacity-40' : ''}`}
    >
      <StarIcon
        className={props.filled ? 'h-5 w-5 text-primary-ink' : 'h-5 w-5 text-text-muted'}
        fill={props.filled ? definition.primaryInk : 'none'}
        strokeWidth={1.5}
      />
    </Pressable>
  )
}
