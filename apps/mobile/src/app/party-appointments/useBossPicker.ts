/**
 * 보스 추가 단계가 들고 있는 것. 고른 목록 · 보고 있는 캐릭터 · 날아오는 초상 · 열린 난이도 팝오버.
 *
 * 단계에 들어올 때(`begin`) 시트의 보스 목록을 그대로 받아 와 선택 줄에 둔다. `n개 추가` 를 눌러야 시트로
 * 돌아가고, 뒤로 가면 버린다.
 */
import { useMemo, useState } from 'react'

import {
  togglePick,
  type BossPickerSections,
  type PickerTile,
} from '@maple-routine/core/features/party-appointments/boss-picker'
import { useBossPickerSource, type BossPickerSource, type PickerCharacter } from '@maple-routine/core/features/party-appointments/picker-source'
import type { PopoverAnchorRect } from '../../hooks/useAnchoredPopover'
import type { PartyAppointmentBoss } from '@maple-routine/core/types/party-appointment'
import type { Flight } from '../../components/organisms/BossPicker/BossPickerTray'

export interface BossPicker {
  begin: (current: readonly PartyAppointmentBoss[]) => void
  characters: PickerCharacter[]
  ocid: string
  setOcid: (ocid: string) => void
  sections: BossPickerSections
  picked: PartyAppointmentBoss[]
  setPicked: (next: PartyAppointmentBoss[]) => void
  flight: Flight | null
  endFlight: () => void
  pressTile: (tile: PickerTile, from: PopoverAnchorRect, measureFrom: Flight['measureFrom']) => void
  editing: { index: number; anchor: PopoverAnchorRect } | null
  openEditing: (index: number, anchor: PopoverAnchorRect) => void
  closeEditing: () => void
}

/** @param seed 데모 화면이 주는 캐릭터와 고른 보스 */
export function useBossPicker(seed?: { source: BossPickerSource; picked: readonly PartyAppointmentBoss[] }): BossPicker {
  const own = useBossPickerSource()
  const source = seed?.source ?? own
  const [ocid, setOcid] = useState(() => source.initialOcid)
  const [picked, setPicked] = useState<PartyAppointmentBoss[]>(() => [...(seed?.picked ?? [])])
  const [flight, setFlight] = useState<Flight | null>(null)
  const [flightSeq, setFlightSeq] = useState(0)
  const [editing, setEditing] = useState<BossPicker['editing']>(null)

  const sections = useMemo(() => source.sectionsOf(ocid), [source, ocid])

  function pressTile(tile: PickerTile, from: PopoverAnchorRect, measureFrom: Flight['measureFrom']): void {
    const next = togglePick(picked, ocid, tile)
    setPicked(next)
    // 넣을 때만 난다. 뺄 때는 선택 줄에서 사라지기만 한다.
    if (next.length > picked.length) {
      const id = flightSeq + 1
      setFlightSeq(id)
      setFlight({ id, boss: next[next.length - 1]!, from, measureFrom })
    }
  }

  return {
    begin: (current) => {
      setPicked([...current])
      setFlight(null)
      setEditing(null)
    },
    characters: source.characters,
    ocid,
    setOcid,
    sections,
    picked,
    setPicked,
    flight,
    endFlight: () => setFlight(null),
    pressTile,
    editing,
    openEditing: (index, anchor) => setEditing({ index, anchor }),
    closeEditing: () => setEditing(null),
  }
}
