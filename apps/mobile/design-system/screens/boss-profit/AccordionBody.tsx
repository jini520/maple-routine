/**
 * 캐릭터 카드를 펼쳤을 때의 본문의 브라우저 판. 주간은 월간 보스 줄과 주간 보스 줄이고, 월간은 월간 보스 열람 줄과 주차별 합계다. 줄마다 칸 하나에
 * 담아 칸 색이 줄 사이 경계가 된다
 */
import { rowKey } from '@maple-routine/core/features/boss-profit/character-groups'
import { weeklySubtotalFacts } from '@maple-routine/core/features/boss-profit/profit-view'
import { dropRowKey } from '@maple-routine/core/features/boss-profit/rows'
import { WEEKLY_BOSS_CLEAR_LIMIT } from '@maple-routine/core/lib/boss/boss-matching'
import { formatBossProfitPeriodLabel } from '@maple-routine/core/lib/boss/boss-profit-period'
import type { BossProfitRow } from '@maple-routine/core/features/boss-profit/rows'

import type {
  AccordionBody as AppAccordionBody,
  MonthlyAccordionBody as AppMonthlyAccordionBody,
  WeeklyAccordionBody as AppWeeklyAccordionBody,
  WeeklySubtotalRow as AppWeeklySubtotalRow,
} from '../../../src/app/boss-profit/AccordionBody'
import { useBossProfitContext } from '../../../src/app/boss-profit/boss-profit-context'
import { TABULAR_NUMS } from '../../../src/constants/style/text-styles'
import { isTabletLayout } from '../../../src/lib/resolve-screen-layout'
import { useDesignLayout } from '../../device'
import { Pressable, View } from '../../native'
import { AnimatedNumber } from '../../parts/atoms/AnimatedNumber'
import { Badge } from '../../parts/atoms/Badge'
import { BanIcon, RefreshCwIcon } from '../../parts/atoms/Icon'
import { Text } from '../../parts/atoms/Text'
import { TutorialAnchor } from '../../tutorial-anchor'
import { AccordionRows } from './AccordionRows'
import { BossProfitBossRow } from './BossProfitBossRow'
import { InsetCell } from './InsetCell'
import { ItemRevenueTrigger } from './ItemRevenueTrigger'
import { MonthlyBossViewRow } from './MonthlyBossViewRow'

/** 불러오지 못한 주차 줄의 할 일 */
const SUBTOTAL_RETRY_LABEL = '다시 시도'

export const ACCORDION_BODY_CLASS = 'gap-1.5 px-3 pb-3'

function noop(): void {}

/**
 * 무리의 머리. 이름 하나와 오른쪽 값 하나인 작은 라벨 줄이다. 부품 섹션의 `ProfitSectionBand` 칸도 이것으로 그린다
 * @example <SectionBand label="주간" count="7 / 12" />
 */
export function SectionBand(props: { readonly label: string; readonly count?: string }): React.JSX.Element {
  return (
    <View testID="accordion-band" className="flex-row items-center px-1 pt-1">
      <Text className="text-11 font-bold text-text-muted">{props.label}</Text>
      {props.count !== undefined && (
        <Text testID="accordion-band-count" style={TABULAR_NUMS} className="ml-auto text-11 font-bold text-text-disabled">
          {props.count}
        </Text>
      )}
    </View>
  )
}

export function WeeklyAccordionBody(props: Parameters<typeof AppWeeklyAccordionBody>[0]): React.JSX.Element {
  const { dropsByRowKey } = useBossProfitContext()
  const monthlyRows = props.rows.filter((row) => row.cycle === 'monthly')
  const weeklyRows = props.rows.filter((row) => row.cycle !== 'monthly')
  const cleared = weeklyRows.filter((row) => row.isComplete).length

  function bossRow(row: BossProfitRow): React.JSX.Element {
    const anchor = row.isComplete ? 'boss-profit-row' : 'boss-profit-uncleared'
    return (
      <TutorialAnchor key={rowKey(row)} name={anchor} testID={anchor}>
        <BossProfitBossRow row={row} drops={dropsByRowKey[dropRowKey(row.ocid, row.bossKey, row.difficulty, row.periodKey)] ?? []} />
      </TutorialAnchor>
    )
  }

  return (
    <View testID="accordion-body" className={ACCORDION_BODY_CLASS}>
      {monthlyRows.length > 0 && <SectionBand label="월간" />}
      {monthlyRows.length > 0 && <AccordionRows>{monthlyRows.map((row) => bossRow(row))}</AccordionRows>}

      <SectionBand label="주간" count={`${cleared} / ${WEEKLY_BOSS_CLEAR_LIMIT}`} />
      {weeklyRows.length > 0 && <AccordionRows>{weeklyRows.map((row) => bossRow(row))}</AccordionRows>}
    </View>
  )
}

export function WeeklySubtotalRow(props: Parameters<typeof AppWeeklySubtotalRow>[0]): React.JSX.Element {
  const { subtotal } = props
  const { now } = useBossProfitContext()
  const tablet = isTabletLayout(useDesignLayout())
  const label = formatBossProfitPeriodLabel('weekly', subtotal.periodKey, now)
  const { cannotStateWeek, showsMeso, staticLabel, retry, inProgress, itemMeso } = weeklySubtotalFacts(subtotal, props.unavailable === true)

  const name = <Text className="text-sm font-semibold text-text">{label.primary}</Text>
  const progress = inProgress && <Badge variant="primary">진행 중</Badge>
  const amount = (
    <Text className={itemMeso > 0 ? 'text-sm font-bold text-primary-ink' : 'text-sm font-bold text-text'} style={TABULAR_NUMS}>
      <AnimatedNumber identity={`subtotal|${subtotal.ocid}|${subtotal.periodKey}`} value={subtotal.totalMeso} />
      {' 메소'}
    </Text>
  )

  return (
    <InsetCell
      testID="weekly-subtotal-row"
      className={staticLabel !== undefined ? 'flex-row items-center gap-3 px-3 py-2.5 opacity-40' : 'flex-row items-center gap-3 px-3 py-2.5'}
    >
      <View className="flex-1">
        {tablet ? (
          <View className="flex-row items-center gap-1.5">
            {name}
            {progress}
          </View>
        ) : (
          name
        )}
        <Text className="text-xs text-text-muted" style={TABULAR_NUMS}>
          {label.secondary}
        </Text>
      </View>

      {!tablet && progress}

      {cannotStateWeek && (
        <View testID="subtotal-issue" className="flex-row items-center gap-1">
          <BanIcon className="h-3 w-3 text-error-ink" strokeWidth={2.5} aria-hidden />
          <Text className="text-xs font-semibold text-error-ink">조회 불가</Text>
        </View>
      )}

      {staticLabel !== undefined && !cannotStateWeek && <Text className="text-xs text-text-muted">{staticLabel}</Text>}

      {retry && (
        <Pressable role="button" aria-label={`${label.primary} ${SUBTOTAL_RETRY_LABEL}`} className="flex-row items-center gap-1">
          <RefreshCwIcon className="h-3 w-3 text-primary-ink" strokeWidth={2} aria-hidden />
          <Text className="text-xs font-semibold text-primary-ink">{SUBTOTAL_RETRY_LABEL}</Text>
        </Pressable>
      )}

      {showsMeso &&
        (itemMeso === 0 ? (
          amount
        ) : (
          <ItemRevenueTrigger label={`${label.primary} 아이템 수입 확인`} isOpen={false} onPress={noop}>
            {amount}
          </ItemRevenueTrigger>
        ))}
    </InsetCell>
  )
}

export function MonthlyAccordionBody(props: Parameters<typeof AppMonthlyAccordionBody>[0]): React.JSX.Element {
  const { dropsByRowKey } = useBossProfitContext()
  const monthlyRows = props.bossRows.filter((row) => row.cycle === 'monthly')

  return (
    <View testID="accordion-body" className={ACCORDION_BODY_CLASS}>
      {monthlyRows.length > 0 && (
        <>
          <SectionBand label="월간 보스" />
          <AccordionRows>
            {monthlyRows.map((row) => (
              <MonthlyBossViewRow
                key={rowKey(row)}
                row={row}
                drops={dropsByRowKey[dropRowKey(row.ocid, row.bossKey, row.difficulty, row.periodKey)] ?? []}
              />
            ))}
          </AccordionRows>
        </>
      )}

      {props.weeklySubtotals.length > 0 && (
        <>
          <SectionBand label="주차별 합계" />
          <AccordionRows>
            {props.weeklySubtotals.map((subtotal) => (
              <WeeklySubtotalRow key={subtotal.periodKey} subtotal={subtotal} unavailable={props.unavailable} />
            ))}
          </AccordionRows>
        </>
      )}
    </View>
  )
}

export function AccordionBody(props: Parameters<typeof AppAccordionBody>[0]): React.JSX.Element {
  const { tab } = useBossProfitContext()
  return tab === 'weekly' ? (
    <WeeklyAccordionBody rows={props.group.bossRows} />
  ) : (
    <MonthlyAccordionBody
      bossRows={props.group.bossRows}
      weeklySubtotals={props.group.weeklySubtotals}
      unavailable={props.issue === 'unavailable'}
    />
  )
}
