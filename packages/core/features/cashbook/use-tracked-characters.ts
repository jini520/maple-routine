import { replaceEqualDeep } from '@tanstack/react-query'
import { useEffect, useState } from 'react'

import { useCharacterProfiles } from '../schedule-sync/use-schedule-queries'
import { loadTrackedCharacters } from './records'

type TrackedCharacters = Awaited<ReturnType<typeof loadTrackedCharacters>>

/**
 * 가계부 시트와 거래 내역이 쓰는 추적 캐릭터 목록. 화면을 연 뒤에 캐릭터의 기본 정보가 채워지면 목록도 따라 바뀐다.
 *
 * 내용이 같으면 같은 배열을 낸다. 회차마다 바뀌는 EXP 때문에 열어 둔 폼이 다시 계산하지 않게 하려는 것이다.
 *
 * @example const characters = useTrackedCharacters()
 */
export function useTrackedCharacters(): TrackedCharacters {
  const profiles = useCharacterProfiles()
  const [characters, setCharacters] = useState<TrackedCharacters>([])
  useEffect(() => {
    void loadTrackedCharacters().then(
      (loaded) => setCharacters((current) => replaceEqualDeep(current, loaded)),
      () => undefined,
    )
  }, [profiles])
  return characters
}
