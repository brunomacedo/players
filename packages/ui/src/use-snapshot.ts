import type { Player, PlayerSnapshot } from '@players/core';
import { useEffect, useState } from 'preact/hooks';

/** Lê o snapshot do player e re-renderiza a cada mudança. */
export function useSnapshot(player: Player): PlayerSnapshot {
  const [snapshot, setSnapshot] = useState(player.getSnapshot());
  useEffect(() => {
    setSnapshot(player.getSnapshot());
    return player.subscribe(setSnapshot);
  }, [player]);
  return snapshot;
}
