import { FRAGMENT_PRICE_QUICK_ADDS, MESO_QUICK_ADDS } from '@maple-routine/core/constants/domain/meso-quick-adds'
import { COUNT_QUICK_ADDS } from '@maple-routine/core/constants/domain/quick-adds'
import { mesoBoostIconOf } from '@maple-routine/core/lib/assets/asset-lookup'
import { huntCores, huntingGroundsFor, huntingRegionsForLevel } from '@maple-routine/core/lib/cashbook/hunting-grounds'
import {
  MESO_BOOSTS,
  MISSED_MOB_OPTIONS,
  boostMultiplierOf,
  boostPercentOf,
  huntingMesoOf,
  killedMobsOf,
} from '@maple-routine/core/lib/cashbook/hunting-meso'
import { findHuntLoot, huntLootOn, huntLootTable } from '@maple-routine/core/lib/cashbook/hunt-loot'
import { FRAGMENT_CELL_ID, type HuntLootCell } from '@maple-routine/core/features/cashbook/hunt-fragments'
import type { ReactNode } from 'react'

import { FieldCard } from '../../../src/components/organisms/CashbookFields'
import {
  BoostToggle,
  GroundOption,
  GroundSummary,
  HuntLootCells,
  HuntMesoLine,
  HuntModeToggle,
  LootBlock,
  LootLine,
  NpcLootRow,
} from '../../../src/components/organisms/HuntFields'
import type { Cards } from '../../card'
import { ADELE } from '../../demo'

const noop = () => undefined

const DATE_KEY = '2026-12-08'

/** 대표 캐릭터 레벨로 고른 지역과 그 안의 사냥터. 사냥 폼의 목록과 같은 차례다 */
function demoHunt() {
  const region = huntingRegionsForLevel(ADELE.level, DATE_KEY)[0]
  if (region === undefined) throw new Error('데모 캐릭터 레벨의 지역이 없다')
  return { region, grounds: huntingGroundsFor(region, ADELE.level) }
}

/** 그 날 팔 수 있는 사냥 전리품. 이벤트는 표에 적힌 첫 이벤트의 시작 날로 고른다 */
function demoLoot() {
  const eventDay = huntLootTable.get().huntLootItems.find((row) => row.type === 'event')?.validFrom
  return {
    fragment: huntLootOn(DATE_KEY).find((item) => item.type === 'fragment'),
    consumables: huntLootOn(DATE_KEY).filter((item) => item.type === 'consumable'),
    event: eventDay === undefined ? undefined : huntLootOn(eventDay).find((item) => item.type === 'event'),
  }
}

/** 기록 창 안의 칸 판 폭 */
function Form({ children }: { readonly children: ReactNode }) {
  return (
    <div className="w-[436px]">
      <FieldCard>{children}</FieldCard>
    </div>
  )
}

const EMPTY_CELL = { countText: '', priceText: '', setCount: noop, setPrice: noop, floor: undefined }

/** 안 친 조각 칸과 코어 칸. 코어는 게임 데이터 표의 지역에 붙은 것 전부다 */
function demoCells(): { readonly fragment: HuntLootCell; readonly cores: readonly HuntLootCell[] } {
  const fragment = findHuntLoot('sol_erda_fragment')
  return {
    fragment: { id: FRAGMENT_CELL_ID, name: fragment?.name ?? '', iconAssetId: fragment?.iconAssetId ?? null, ...EMPTY_CELL },
    cores: huntCores().map((core) => ({ id: core.itemId, name: core.name, iconAssetId: core.iconAssetId, ...EMPTY_CELL })),
  }
}

export const cards = {
  GroundSummary: {
    height: 80,
    render: () => {
      const { region, grounds } = demoHunt()
      const ground = grounds[0]
      return (
        <div className="flex items-center gap-3">
          <GroundSummary chosen={null} />
          {ground === undefined ? null : (
            <GroundSummary chosen={{ region, ground, killedMobs: killedMobsOf(ground.mobs, MISSED_MOB_OPTIONS[0]) }} />
          )}
        </div>
      )
    },
  },
  GroundOption: {
    height: 300,
    render: () => {
      const { region, grounds } = demoHunt()
      return (
        <div className="flex w-[320px] flex-col gap-3">
          <GroundOption region={region} ground={null} label="선택 안함" selected={false} />
          {grounds.slice(0, 3).map((ground, index) => (
            <GroundOption key={ground.key} region={region} ground={ground} label={ground.name} selected={index === 0} />
          ))}
          <GroundOption region={null} ground={null} label="지역을 먼저 고르세요" selected={false} />
        </div>
      )
    },
  },
  BoostToggle: {
    height: 80,
    render: () => (
      <div className="flex items-center gap-6">
        {[true, false].map((selected) => (
          <span key={String(selected)} className="flex items-center gap-3.5">
            {MESO_BOOSTS.map((boost) => (
              <BoostToggle key={boost.id} label={boost.label} icon={mesoBoostIconOf(boost.id)} selected={selected} onToggle={noop} />
            ))}
          </span>
        ))}
      </div>
    ),
  },
  HuntLootCells: {
    height: 220,
    render: () => {
      const { fragment, cores } = demoCells()
      return (
        <div className="flex flex-col gap-3">
          <Form>
            <HuntLootCells cells={[fragment]} />
          </Form>
          <Form>
            <HuntLootCells cells={[fragment, ...cores]} />
          </Form>
        </div>
      )
    },
  },
  HuntMesoLine: {
    height: 100,
    render: () => {
      const { grounds } = demoHunt()
      const ground = grounds[0]
      const meso =
        ground === undefined
          ? 0
          : huntingMesoOf({
              ground,
              characterLevel: ADELE.level,
              missedMobs: MISSED_MOB_OPTIONS[0],
              boostPercent: boostPercentOf([], 3),
              boostMultiplier: boostMultiplierOf([]),
              sojae: 1,
              earnedOn: DATE_KEY,
            })
      return (
        <div className="flex w-[436px] flex-col gap-3">
          <HuntMesoLine value={0} />
          <HuntMesoLine value={meso} />
        </div>
      )
    },
  },
  LootBlock: {
    height: 280,
    render: () => {
      const { fragment, event } = demoLoot()
      return (
        <Form>
          {fragment === undefined ? null : (
            <LootBlock
              iconAssetId={fragment.iconAssetId}
              name={fragment.name}
              right={
                <>
                  <span className="text-11 text-text-muted">보유</span>
                  <span className="text-xs font-bold text-text tabular-nums">-</span>
                </>
              }
            >
              <LootLine
                item={fragment.name}
                label="개당 가격"
                unit="메소"
                input={{ value: '', onChange: noop, reading: true, unitWord: '메소', chips: FRAGMENT_PRICE_QUICK_ADDS }}
              />
              <LootLine item={fragment.name} label="개수" unit="개" input={{ value: '', onChange: noop, chips: COUNT_QUICK_ADDS }} />
            </LootBlock>
          )}
          {event === undefined ? null : (
            <LootBlock iconAssetId={event.iconAssetId} name={event.name}>
              <LootLine
                item={event.name}
                label="개당 가격"
                unit="메소"
                input={{ value: '', onChange: noop, reading: true, unitWord: '메소', chips: MESO_QUICK_ADDS }}
              />
              <LootLine item={event.name} label="개수" unit="개" input={{ value: '', onChange: noop, chips: COUNT_QUICK_ADDS }} />
            </LootBlock>
          )}
        </Form>
      )
    },
  },
  LootLine: {
    height: 110,
    render: () => {
      const { fragment } = demoLoot()
      const name = fragment?.name ?? ''
      return (
        <div className="flex w-[400px] flex-col gap-0.5">
          <LootLine
            item={name}
            label="개당 가격"
            unit="메소"
            input={{ value: '', onChange: noop, reading: true, unitWord: '메소', chips: FRAGMENT_PRICE_QUICK_ADDS }}
          />
          <LootLine item={name} label="개수" unit="개" input={{ value: '', onChange: noop, chips: COUNT_QUICK_ADDS }} />
        </div>
      )
    },
  },
  NpcLootRow: {
    height: 170,
    render: () => (
      <Form>
        {demoLoot().consumables.map((item) => (
          <NpcLootRow
            key={item.key}
            iconAssetId={item.iconAssetId}
            name={item.name}
            npcPriceMeso={item.npcPriceMeso ?? 0}
            input={{ value: '', onChange: noop, chips: COUNT_QUICK_ADDS }}
          />
        ))}
      </Form>
    ),
  },
  HuntModeToggle: {
    height: 100,
    render: () => (
      <div className="flex flex-col gap-3">
        <HuntModeToggle manual={false} onToggle={noop} />
        <HuntModeToggle manual onToggle={noop} />
      </div>
    ),
  },
} satisfies Cards
