/** 데모 화면 가운데 파티 스케줄과 파티 시간 정하기 */
import { demoBossCharacters } from '@maple-routine/core/features/tutorial/demo/bosses'
import { DEMO_CHARACTERS } from '@maple-routine/core/features/tutorial/demo/characters'
import { DEMO_PARTY, demoParties, demoSheetSeed } from '@maple-routine/core/features/tutorial/demo/party'
import type { AppointmentsScene, PartyTimeScene } from '@maple-routine/core/features/tutorial/demo/scenes'

import { AppointmentSheet } from '../../party-appointments/AppointmentSheet'
import { AppointmentsView } from '../../party-appointments/AppointmentsScreen'
import { PartyTimeFabView } from '../../party-appointments/PartyTimeFab'
import { PartyTimeView } from '../../party-appointments/PartyTimeScreen'
import { DemoPage } from './DemoPage'
import { noop } from './demo-props'

const NAMES: ReadonlyMap<string, string> = new Map(DEMO_CHARACTERS.map(({ ocid, name }) => [ocid, name]))
const FACES: ReadonlyMap<string, string> = new Map(DEMO_CHARACTERS.map(({ ocid, imageUrl }) => [ocid, imageUrl]))
const SHEET = { names: NAMES, faces: FACES, onClose: noop } as const

export function AppointmentsDemo({ scene, now }: { scene: AppointmentsScene; now: Date }): React.JSX.Element {
  const { appointments, repeated, decided, once, weekStart } = demoParties(now)
  return (
    <>
      <DemoPage page="Appointments" root={scene.barRoot}>
        <AppointmentsView
          appointments={[...appointments, ...(scene.repeated ? [repeated] : []), ...(scene.decided ? [decided] : []), ...(scene.once ? [once] : [])]}
          characters={demoBossCharacters(now)}
          view="list"
          nowMs={now.getTime()}
          weekStart={weekStart}
          partyFab={<PartyTimeFabView undecided={scene.saved && !scene.decided ? 1 : 0} onPress={noop} />}
          dialOpen={scene.dial}
          onSelectView={noop}
          onMoveWeek={noop}
          onPressOccurrence={noop}
          onAdd={noop}
        />
      </DemoPage>
      {/* 시트는 적어 둔 값을 처음에만 읽는다. */}
      {scene.sheet !== null && <AppointmentSheet key={JSON.stringify(scene.sheet)} {...SHEET} repeats={scene.sheet.kind !== 'once'} seed={demoSheetSeed(scene.sheet, now)} />}
    </>
  )
}

export function PartyTimeDemo({ scene, now }: { scene: PartyTimeScene; now: Date }): React.JSX.Element {
  const { weekStart, occurrence } = demoParties(now)
  return (
    <>
      <PartyTimeView
        rows={[{ party: DEMO_PARTY, occurrence: scene.decided ? occurrence : null }]}
        nameOf={(ocid) => NAMES.get(ocid) ?? ''}
        weekStart={weekStart}
        now={now}
        onBack={noop}
        onMoveWeek={noop}
        onPressRow={noop}
      />
      {scene.sheet !== null && (
        <AppointmentSheet
          key={scene.sheet}
          {...SHEET}
          party={{ party: DEMO_PARTY, occurrence: scene.sheet === 'filled' ? occurrence : null, weekStart }}
          seed={demoSheetSeed(null, now)}
        />
      )}
    </>
  )
}
