/**
 * MVP 등급 명패 molecule 의 브라우저 판. 높이만 정해 명패 그림의 비율이 폭을 정하고, 그림이 없는 일반은 같은 높이 · 모서리의 글자 판이다
 */
import type { ComponentProps } from 'react'

import { mvpPlateAsset } from '@maple-routine/core/lib/assets/asset-lookup'
import { findMvpGrade } from '@maple-routine/core/lib/mvp/grades'

import type { MvpPlate as AppMvpPlate } from '../../../src/components/molecules/MvpPlate/MvpPlate'
import { imageUri } from '../../image'
import { View } from '../../native'
import { Text } from '../atoms/Text'

export function MvpPlate(props: ComponentProps<typeof AppMvpPlate>): React.JSX.Element {
  const name = findMvpGrade(props.grade)?.name ?? ''
  const source = mvpPlateAsset(props.grade)
  if (source === null) {
    return (
      <View
        testID={props.testID}
        aria-label={`MVP ${name}`}
        style={{ height: props.height, borderRadius: 4 }}
        className="items-center justify-center bg-surface-2 px-1.5"
      >
        <Text className={`${props.height >= 16 ? 'text-11' : 'text-10'} text-text-muted`}>{name}</Text>
      </View>
    )
  }
  return (
    <img
      data-testid={props.testID}
      alt={`MVP ${name}`}
      src={imageUri(source)}
      style={{ display: 'block', flexShrink: 0, height: props.height, width: 'auto', maxWidth: 'none', borderRadius: 4 }}
    />
  )
}
