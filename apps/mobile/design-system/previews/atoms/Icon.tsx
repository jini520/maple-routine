import type { Cards } from '../../card'
import { DRAWN_ICONS, LUCIDE_ICONS, type AppIcon } from '../../icons'

/** `fill` 을 주면 면을 채우는 아이콘. 톱니는 가운데를 구멍으로 남기고, 수익은 동전 둘만 채운다 */
const FILLABLE = new Set(['GearIcon', 'ProfitIcon'])

function IconGrid({ title, icons, filled = false }: { title: string; icons: readonly AppIcon[]; filled?: boolean }) {
  return (
    <section className="mb-6">
      <p className="mb-3 text-sm font-semibold text-text-muted">
        {title} {icons.length}
      </p>
      <div className="flex flex-row flex-wrap gap-y-4">
        {icons.map(({ name, Icon }) => (
          <div key={name} className="flex w-[120px] flex-col items-center gap-2">
            {/* 카카오톡은 상표라 `className` 을 받지 않고 `size` 만 받는다. `fill` 을 undefined 로 넘기면 lucide 의 `fill="none"` 을 덮어 선 아이콘이 면으로 칠해진다 */}
            <Icon className="h-6 w-6 text-text" size={24} {...(filled ? { fill: 'currentColor' } : {})} aria-hidden />
            <span className="text-10 text-text-muted">{name}</span>
          </div>
        ))}
      </div>
    </section>
  )
}

export const cards: Cards = {
  Icon: {
    height: 1320,
    width: 720,
    render: () => (
      <>
        <IconGrid title="lucide" icons={LUCIDE_ICONS} />
        <IconGrid title="직접 그린 아이콘" icons={DRAWN_ICONS} />
        <IconGrid title="fill 을 준 모양" icons={DRAWN_ICONS.filter(({ name }) => FILLABLE.has(name))} filled />
      </>
    ),
  },
}
