/** 데모 화면의 today. 보스와 파티 스케줄은 다른 데모 화면과 같은 값이고, 데모에 없는 기록은 비운다 */
import type { MaspiResponse } from '../../../server/market'
import { DEFAULT_QUICK_LINKS } from '../../quick-links/config'
import { buildTodayViewModel, type TodayViewModel } from '../../today/view-model'
import { demoBossCharacters, demoBossProfit } from './bosses'
import { DEMO_CHARACTERS, KANG_EUNHO } from './characters'
import { demoParties } from './party'
import { bossProfit } from './scenes'

/** @param maspi 받아 둔 시세 지수. 사람마다 다르지 않아 예시를 두지 않는다 */
export function demoToday(now: Date, maspi: MaspiResponse | undefined): TodayViewModel {
  const { groups, dropsByRowKey } = demoBossProfit(bossProfit(), now)
  const { appointments } = demoParties(now)
  return buildTodayViewModel({
    now,
    orderedOcids: DEMO_CHARACTERS.map(({ ocid }) => ocid),
    representativeOcid: KANG_EUNHO.ocid,
    profilesByOcid: Object.fromEntries(
      DEMO_CHARACTERS.map(({ ocid, name, level, imageUrl, worldKey, jobClass }) => [ocid, { name, level, imageUrl, worldKey, jobClass, accessFlag: true }]),
    ),
    contentCharacters: [],
    bossCharacters: demoBossCharacters(now),
    trackingMode: 'auto',
    manualContentByOcid: null,
    manualBossByOcid: null,
    manualCompletedByOcid: {},
    characterIssues: {},
    profitRows: groups.flatMap(({ bossRows }) => bossRows),
    profitDropsByRowKey: dropsByRowKey,
    dropGroups: [],
    statsDays: {},
    partyAppointments: appointments,
    parties: [],
    quickLinks: DEFAULT_QUICK_LINKS,
    figureMotions: {},
    maspi: maspi ?? null,
    mapleIds: null,
    selectedSharedMapleId: null,
    nexonMaintenance: false,
  })
}
