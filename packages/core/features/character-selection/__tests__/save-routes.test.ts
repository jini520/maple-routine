/// <reference types="node" />
/**
 * 부계정을 지울 때의 추적 해제가 서버가 받은 뒤에 기기에 남는지 본다.
 */
import { installSaveHarness, REFUSED } from '../../manual-save/__tests__/save-harness'
import { getRepresentativeCharacter, getTrackedCharacterOcids, setCharacterSelection } from '../../../storage/character-selection'
import { queryClient } from '../../query/client'
import { queryKeys } from '../../query/keys'
import { useCharacterSelectionStore } from '../store'
import { saveUntrackedCharacters } from '../untrack'

const save = installSaveHarness()

beforeEach(async () => {
  queryClient.clear()
  await setCharacterSelection(['o', 'p', 'q'], 'o')
  useCharacterSelectionStore.setState({ representativeOcid: 'o', isRepresentativeHydrated: true })
})

it('뺀 캐릭터의 지우기와 남은 캐릭터의 차례를 한 요청으로 보내고, 서버가 받은 뒤에 남긴다', async () => {
  await saveUntrackedCharacters(new Set(['o']))

  expect(save.sent.map((one) => one.path)).toEqual(['/character/untrack-account'])
  expect(save.sent[0]!.records.map((record) => [record.action, record.row.sortOrder])).toEqual([
    ['delete', undefined],
    ['upsert', 0],
    ['upsert', 1],
  ])
  expect(await getTrackedCharacterOcids()).toEqual(['p', 'q'])
  // 대표가 뺀 캐릭터였으면 대표를 지운다.
  expect(await getRepresentativeCharacter()).toBeNull()
  expect(useCharacterSelectionStore.getState().representativeOcid).toBeNull()
  expect(queryClient.getQueryData(queryKeys.trackedOcids())).toEqual(['p', 'q'])
})

// 부르는 쪽이 이 오류를 보고 서버의 등록 해제를 하지 않는다.
it('서버가 받지 않으면 추적 목록을 그대로 두고 던진다', async () => {
  save.answer(() => REFUSED)

  await expect(saveUntrackedCharacters(new Set(['o']))).rejects.toMatchObject({ kind: 'failed' })

  expect(await getTrackedCharacterOcids()).toEqual(['o', 'p', 'q'])
  expect(await getRepresentativeCharacter()).toBe('o')
})

it('뺄 캐릭터가 추적 목록에 없으면 서버에 보내지 않는다', async () => {
  await saveUntrackedCharacters(new Set(['z']))

  expect(save.sent).toEqual([])
  expect(await getTrackedCharacterOcids()).toEqual(['o', 'p', 'q'])
})
