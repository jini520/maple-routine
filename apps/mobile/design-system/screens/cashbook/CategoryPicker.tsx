/**
 * 분류를 고르는 1차 시트 내용의 브라우저 판. 한 줄에 둘씩 누운 분류 칸을 테두리 없는 카드 하나에 담는다. 분류 그림은 `<img>` 로 그린다
 */
import { getAssetImage } from '@maple-routine/core/lib/assets/asset-lookup'

import type { CategoryPicker as AppCategoryPicker } from '../../../src/app/cashbook/CategoryPicker'
import { imageUri } from '../../image'
import { Pressable, View } from '../../native'
import { Text } from '../../parts/atoms/Text'

/** 카드 그림의 한 변 */
const CARD_ICON_SIZE = 28

/**
 * 분류 칸 격자. 앱이 폼을 모르는 분류는 흐리게 서고 못 누른다
 * @example <CategoryPicker categories={incomePickerCategories()} knownKeys={INCOME_CATEGORY_KEYS} testIdPrefix="income-sheet" onSelect={select} />
 */
export function CategoryPicker<T extends string>(props: Parameters<typeof AppCategoryPicker<T>>[0]): React.JSX.Element {
  return (
    <View className="px-4">
      <View className="flex-row flex-wrap rounded-[14px] bg-surface p-1">
        {props.categories.map((category) => {
          const icon = getAssetImage(category.iconAssetId)
          return (
            <Pressable
              key={category.key}
              role="button"
              aria-label={category.name}
              testID={`${props.testIdPrefix}-category-${category.key}`}
              disabled={!category.known}
              aria-disabled={!category.known}
              onPress={() => {
                const key = props.knownKeys.find((each) => each === category.key)
                if (key !== undefined) props.onSelect(key)
              }}
              className={`w-1/2 p-0.5${category.known ? '' : ' opacity-40'}`}
            >
              <View
                testID={`${props.testIdPrefix}-category-box-${category.key}`}
                className="h-[52px] flex-row items-center gap-2 rounded-[10px] bg-card-inset px-2.5"
              >
                {icon === null ? (
                  <View style={{ width: CARD_ICON_SIZE, height: CARD_ICON_SIZE }} />
                ) : (
                  <img
                    data-testid={`${props.testIdPrefix}-category-icon-${category.key}`}
                    src={imageUri(icon)}
                    alt=""
                    aria-hidden
                    style={{ width: CARD_ICON_SIZE, height: CARD_ICON_SIZE, objectFit: 'contain' }}
                  />
                )}
                <View className="min-w-0 flex-1">
                  <Text numberOfLines={1} className="text-xs font-semibold leading-tight text-text">
                    {category.name}
                  </Text>
                  <Text
                    numberOfLines={1}
                    testID={`${props.testIdPrefix}-category-desc-${category.key}`}
                    className="mt-0.5 text-10 leading-tight text-text-muted"
                  >
                    {category.description}
                  </Text>
                </View>
              </View>
            </Pressable>
          )
        })}
      </View>
    </View>
  )
}
