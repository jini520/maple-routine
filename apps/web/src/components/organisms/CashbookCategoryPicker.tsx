import { getAssetImage } from '@maple-routine/core/lib/assets/asset-lookup'
import type { CashbookCategory } from '@maple-routine/core/lib/cashbook/categories'

import { imageSrc } from '../../lib/image-ref'

/**
 * 가계부 창의 첫 단계. 분류를 고른다. 앱의 `CategoryPicker` 와 같이 한 줄에 둘이고, 칸마다 게임 그림 · 이름 · 한 줄 설명이다. 고르면 같은
 * 창 안에서 그 분류의 폼으로 바뀐다. 좁은 폭의 창에서는 긴 이름을 두 줄까지 적고, 같은 줄의 두 칸이 함께 높아진다.
 *
 * 웹에 폼이 아직 없는 분류(`openKeys` 밖)는 흐리게 잠근다. 숨기면 그 분류가 있다는 것이 안 보이고, 눌러도 아무 일이 없으면 고장으로 읽힌다.
 * 앱이 폼을 모르는 분류(`known` 거짓)도 같다.
 *
 * @example <CashbookCategoryPicker categories={incomePickerCategories()} openKeys={WEB_INCOME_KEYS} onSelect={setCategory} />
 */
export function CashbookCategoryPicker<K extends string>({
  categories,
  openKeys,
  onSelect,
}: {
  readonly categories: readonly CashbookCategory[]
  /** 웹이 폼을 여는 분류 */
  readonly openKeys: readonly K[]
  readonly onSelect: (key: K) => void
}) {
  return (
    <div className="flex flex-wrap rounded-[14px] bg-panel p-1">
      {categories.map((category) => {
        const key = openKeys.find((each) => each === category.key)
        const open = category.known && key !== undefined
        const icon = getAssetImage(category.iconAssetId)
        return (
          <button
            key={category.key}
            type="button"
            data-cashbook-category={category.key}
            aria-label={category.name}
            disabled={!open}
            onClick={() => {
              if (key !== undefined) onSelect(key)
            }}
            className={`w-1/2 p-0.5 text-left ${open ? 'group' : 'opacity-40'}`}
          >
            <span className="flex h-[52px] items-center gap-2 rounded-[10px] bg-field px-2.5 group-hover:bg-hover phone:h-full phone:min-h-[52px] phone:py-1.5">
              {/* 그림을 못 찾아도 자리는 지킨다. 칸 높이와 글자 자리가 분류마다 갈리지 않게 한다 */}
              {icon === null ? (
                <span aria-hidden="true" className="size-7 shrink-0" />
              ) : (
                <img src={imageSrc(icon)} alt="" className="size-7 shrink-0 object-contain" />
              )}
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="truncate text-xs font-bold text-text phone:line-clamp-2 phone:break-keep phone:whitespace-normal">{category.name}</span>
                <span className="truncate text-10 text-text-muted">{category.description}</span>
              </span>
            </span>
          </button>
        )
      })}
    </div>
  )
}
