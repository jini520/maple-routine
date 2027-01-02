// 탭 화면의 상태는 페이지를 떠나면 처음 값으로 돌아가야 한다.
//
// 탭 화면은 떠나도 마운트돼 있다. `useState` 로 든 상태는 다음에 들어올 때까지 남으므로, 탭 화면이 가져오는 파일은 `usePageState` 를
// 쓰거나 남겨도 되는 까닭을 아래 목록에 적는다.
import { existsSync, readFileSync, statSync } from 'node:fs'
import { basename, dirname, join, relative, resolve } from 'node:path'

const SRC = join(__dirname, '../..')
const CORE = join(SRC, '../../../packages/core')

const TAB_SCREENS = [
  'app/today/TodayScreen.tsx',
  'app/utility/UtilityScreen.tsx',
  'app/settings/SettingsScreen.tsx',
  'app/party-appointments/AppointmentsScreen.tsx',
  'app/content-scheduler/ContentScreen.tsx',
  'app/boss-scheduler/BossScreen.tsx',
  'app/boss-profit/BossProfitScreen.tsx',
  'app/cashbook/CashbookScreen.tsx',
  'app/stats/StatsScreen.tsx',
  'app/inventory/InventoryScreen.tsx',
]

/** 여는 값이 참일 때만 마운트되는 시트 · 창. 여는 값이 처음으로 돌아가면 안의 상태도 함께 사라져서 안쪽은 보지 않는다. */
const OPENED_ON_DEMAND: readonly string[] = [
  'app/auth/NexonLinkSheet.tsx',
  'app/today/FigureMotionSheet.tsx',
  'app/today/QuickLinksSheet.tsx',
  'app/boss-profit/BossDropSheet.tsx',
  'app/boss-profit/ManualCompletionSheet.tsx',
  'app/cashbook/EnhancementCorrectionSheet.tsx',
  'app/cashbook/IncomeSheet.tsx',
  'app/cashbook/SpendSheet.tsx',
  'app/inventory/HuntSaleSheet.tsx',
  'app/inventory/InventoryAddSheet.tsx',
  'app/inventory/InventoryEditSheet.tsx',
  'app/inventory/InventorySaleSheet.tsx',
  'app/party-appointments/AppointmentSheet.tsx',
  'app/settings/ContactModal.tsx',
  'app/settings/TutorialListModal.tsx',
  'components/molecules/Popover/Popover.tsx',
  'components/organisms/CalendarPopover/CalendarPopover.tsx',
  'components/organisms/FaqSheet/FaqSheet.tsx',
  'components/organisms/PartySizeModal/PartySizeModal.tsx',
]

/** `useState` 로 남겨 두는 상태를 까닭마다 모은 것. */
const KEPT: Readonly<Record<string, readonly string[]>> = {
  '잰 크기나 뷰. 떠나도 그 자리에 그대로 있고, 비우면 레이아웃을 다시 알리지 않아 빈 채로 남는다': [
    'app/cashbook/CashbookScreen.tsx#width',
    'app/inventory/InventoryGrid.tsx#node',
    'app/inventory/InventoryGrid.tsx#measuredWidth',
    'app/inventory/InventoryGrid.tsx#top',
    'app/settings/NoticeBannerRail.tsx#width',
    'app/stats/CategorySection.tsx#width',
    'app/stats/CharacterSection.tsx#amountWidths',
    'app/stats/CharacterSection.tsx#amountRoom',
    'app/stats/CharacterSection.tsx#blockHeights',
    'app/stats/CumulativeSection.tsx#width',
    'app/stats/CumulativeSection.tsx#bubbleSize',
    'app/stats/StatsSkeleton.tsx#width',
    'app/stats/TrendSection.tsx#width',
    'app/stats/TrendSection.tsx#bubbleSize',
    'components/molecules/CharacterName/use-name-lines.tsx#setMeasuredCount',
    'components/organisms/Modal/Modal.tsx#overflows',
    'components/organisms/Modal/Modal.tsx#hiddenAbove',
    'components/organisms/Modal/Modal.tsx#hiddenBelow',
    'components/organisms/SelectField/SelectField.tsx#contentWidth',
    'components/organisms/SpeedDial/SpeedDial.tsx#labelWidths',
    'hooks/useSlidingThumb.ts#placement',
  ],
  '시계가 적는 지금 시각': [
    'app/party-appointments/AppointmentsScreen.tsx#nowMs',
    'app/today/widgets/NextPartyScheduleWidget.tsx#clockMs',
    'app/today/widgets/ResetCountdownWidget.tsx#nowMs',
  ],
  '저장소에서 읽은 값. 비우면 다시 읽을 때까지 빈 화면이 보여서, 둔 채로 떠날 때나 원천이 바뀔 때 다시 읽는다': [
    'app/cashbook/CashbookScreen.tsx#lastPointRate',
    'app/cashbook/CashbookScreen.tsx#lastHunts',
    'app/cashbook/CashbookScreen.tsx#typedMesoRates',
    'app/cashbook/CashbookScreen.tsx#hexaStorageChecks',
    'app/cashbook/CashbookScreen.tsx#lastBossIncomeTransfers',
    'app/cashbook/CashbookScreen.tsx#lastEpicDungeonRewards',
    'app/cashbook/CashbookScreen.tsx#accounts',
    'app/stats/StatsScreen.tsx#images',
    'app/stats/StatsScreen.tsx#cumulativeStart',
    'app/today/NexonLinkButton.tsx#visible',
    'core/features/boss-profit/monthly-crystals.ts#counted',
    'core/features/cashbook/use-tracked-characters.ts#characters',
    'core/features/maple-id/use-maple-id-owners.ts#owners',
  ],
  '사용자가 고른 것이 아니라 지금 하는 일에서 나오는 값. 그 일이 끝나면 스스로 바뀐다': [
    'app/today/TodayLoadingModal.tsx#slow',
    'app/today/widgets/useFigureStep.ts#readyKey',
    'app/today/widgets/useFigureStep.ts#state',
    'components/organisms/Toast/Toast.tsx#isEntered',
    'components/organisms/Toast/Toast.tsx#dragX',
    'core/features/boss-profit/period-query.ts#loaded',
    'core/features/manual-save/use-save-wait.ts#waiting',
    'hooks/useCountUp.ts#display',
    'hooks/useCountUp.ts#renderedIdentity',
    'hooks/useRetryAfterFailure.ts#attempt',
    'hooks/useScreenSettled.ts#transitioning',
  ],
  '한 번 만들고 바꾸지 않는 이름표나 객체': ['lib/native-modal-gate.ts#token', 'lib/open-overlays.ts#token', 'lib/screen-layout.ts#tab'],
  '떠남을 알리는 훅 자신': [
    'core/features/page-visit/page-state.ts#leaves',
    'core/features/page-visit/page-state.ts#left',
    'core/features/page-visit/page-state.ts#resets',
    'core/features/page-visit/page-state.ts#source',
    'core/features/page-visit/page-state.ts#value',
    'core/features/page-visit/page-state.ts#visit',
  ],
}
/** 스토어를 통째로 구독해도 되는 자리. 토스트 스토어는 값이 토스트 목록 하나라 고를 것이 없다. */
const WHOLE_STORE_OK = ['components/organisms/Toast/ToastStack.tsx']
const KEPT_STATES = Object.values(KEPT).flat()

const COMMENT_LINE = /^\s*(?:\/\/|\*|\/\*)/
/** 그 부품을 그리는 자리의 바로 앞. 여는 값이 참일 때만 그리면 `&&` 나 `?` 로 끝난다. */
const OPENS_ON_CONDITION = /(?:&&|\?)\s*\(?\s*$/

const nameOf = (file: string): string => (file.startsWith(CORE) ? `core/${relative(CORE, file)}` : relative(SRC, file))

function resolveImport(from: string, spec: string): string | null {
  const base = spec.startsWith('@maple-routine/core/')
    ? join(CORE, spec.slice('@maple-routine/core/'.length))
    : spec.startsWith('.')
      ? resolve(dirname(from), spec)
      : null
  if (base === null) return null
  for (const end of ['', '.tsx', '.ts', '.ios.tsx', '.ios.ts', '/index.ts', '/index.tsx']) {
    if (existsSync(base + end) && statSync(base + end).isFile()) return base + end
  }
  return null
}

/** 탭 화면들이 가져오는 파일 모두. 타입만 가져오는 줄과 열 때만 마운트되는 시트는 따라가지 않는다. */
function filesOfTabScreens(): string[] {
  const seen = new Set<string>()
  const queue = TAB_SCREENS.map((screen) => join(SRC, screen))
  for (let file = queue.pop(); file !== undefined; file = queue.pop()) {
    if (seen.has(file)) continue
    seen.add(file)
    if (OPENED_ON_DEMAND.includes(nameOf(file))) continue
    for (const [line, spec] of readFileSync(file, 'utf8').matchAll(/^(?:import|export)\s[^'"]*?from '([^']+)'/gm)) {
      if (/^(?:import|export)\s+type\s/.test(line)) continue
      const next = resolveImport(file, spec!)
      if (next !== null) queue.push(next)
    }
  }
  return [...seen]
}

const files = filesOfTabScreens()
const pageFiles = files.filter((file) => !OPENED_ON_DEMAND.includes(nameOf(file)))

function plainStatesOf(file: string): string[] {
  const source = readFileSync(file, 'utf8')
  const calls = [...source.matchAll(/\buse(?:State|Reducer)\s*(?:<|\()/g)].filter(({ index }) => !COMMENT_LINE.test(lineAt(source, index)))
  // 값을 안 읽고 바꾸는 함수만 받은 자리(`[, setCount]`)는 그 함수 이름으로 부른다.
  const named = [...source.matchAll(/const \[(?:, )?(\w+)[^\]]*\] = use(?:State|Reducer)\b/g)]
  // 이름을 못 읽은 상태가 조용히 빠지지 않게 수를 맞춘다.
  if (calls.length !== named.length) return [`${nameOf(file)} 의 상태 ${calls.length}개 가운데 ${named.length}개만 읽었다`]
  return named.map(([, name]) => `${nameOf(file)}#${name}`)
}

function lineAt(source: string, index: number): string {
  return source.slice(source.lastIndexOf('\n', index) + 1, source.indexOf('\n', index))
}

describe('탭 화면의 상태', () => {
  const plain = pageFiles.flatMap(plainStatesOf)

  it('화면 열 개에서 파일을 실제로 따라갔다', () => {
    expect(TAB_SCREENS.every((screen) => files.includes(join(SRC, screen)))).toBe(true)
    expect(pageFiles.length).toBeGreaterThan(200)
  })

  it('`usePageState` 를 쓰거나, 남겨도 되는 까닭이 적혀 있다', () => {
    expect(plain.filter((state) => !KEPT_STATES.includes(state))).toEqual([])
  })

  it('목록에 없어진 상태나 시트가 남아 있지 않다', () => {
    expect(KEPT_STATES.filter((state) => !plain.includes(state))).toEqual([])
    expect(OPENED_ON_DEMAND.filter((sheet) => !files.some((file) => nameOf(file) === sheet))).toEqual([])
  })

  it('열 때만 마운트된다고 적은 시트를 여는 값 없이 그리는 자리가 없다', () => {
    const always = OPENED_ON_DEMAND.flatMap((sheet) => {
      const name = basename(sheet, '.tsx')
      return pageFiles.flatMap((file) => {
        const source = readFileSync(file, 'utf8')
        return [...source.matchAll(new RegExp(`<${name}\\b`, 'g'))]
          .filter(({ index }) => !COMMENT_LINE.test(lineAt(source, index)))
          .filter(({ index }) => !OPENS_ON_CONDITION.test(source.slice(0, index).replace(/^\s*\/\/.*$/gm, '')))
          .map(({ index }) => `${nameOf(file)} 의 ${lineAt(source, index).trim()}`)
      })
    })
    expect(always).toEqual([])
  })

  it('스토어를 통째로 구독하지 않는다', () => {
    const whole = pageFiles.filter((file) => /\buse\w+Store\(\)/.test(readFileSync(file, 'utf8')))
    expect(whole.map(nameOf)).toEqual(WHOLE_STORE_OK)
  })
})
