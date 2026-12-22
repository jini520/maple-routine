'use client'

import { useEffect } from 'react'

import { useCharacterManageWindow } from '../../../features/session/character-manage-window'
import { CharactersHost } from './characters-host'

/**
 * 셸이 세우는 캐릭터 관리 창의 자리. 창이 열려 있으면 보던 페이지 위에 캐릭터 관리 창을 세운다.
 *
 * 자리가 내려가면(로그아웃) 창을 닫는다. 다음에 로그인한 사람에게 앞 사람이 연 창이 다시 서지 않게 하려는 것이다.
 *
 * @example {isReady ? <CharacterManageWindowHost /> : null}
 */
export function CharacterManageWindowHost() {
  const open = useCharacterManageWindow((state) => state.open)
  const mapleId = useCharacterManageWindow((state) => state.mapleId)
  useEffect(() => () => useCharacterManageWindow.getState().close(), [])
  return open ? <CharactersHost mapleId={mapleId} onClose={useCharacterManageWindow.getState().close} /> : null
}
