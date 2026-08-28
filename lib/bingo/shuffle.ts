/**
 * Reparto de casillas por invitado.
 *
 * Cada invitado ve los MISMOS retos, pero colocados en distinto orden dentro de
 * su cartón. El orden se deriva por hash de (guestId, challengeId), así que:
 *
 *   - es estable: el mismo invitado ve siempre la misma cuadrícula, en cualquier
 *     recarga y en cualquier dispositivo, sin guardar nada en la base;
 *   - es reproducible en servidor: el ranking puede recalcular la cuadrícula de
 *     cualquier invitado para contar sus líneas de bingo (ver buildLeaderboard);
 *   - no añade ni quita retos: es una permutación, nada más.
 */

/**
 * FNV-1a de 32 bits con avalancha final (fmix32 de MurmurHash3).
 *
 * La avalancha no es opcional: sin ella, dos entradas que solo difieren en los
 * últimos caracteres producen hashes cuyo ORDEN RELATIVO apenas cambia, así que
 * casi todos los invitados acababan con la misma permutación (medido: 18
 * cuadrículas distintas de 200, y un 343 % de sesgo reto↔posición). Mezclar los
 * bits al final descorrelaciona el resultado.
 */
function hash32(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  // fmix32
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

/**
 * Ordena los retos de un cartón para un invitado concreto.
 *
 * Devuelve un array nuevo; no muta la entrada. Con `guestId` vacío se conserva
 * el orden recibido (útil para vistas de admin y para no romper llamadas que
 * no tienen invitado).
 */
export function orderChallengesForGuest<T extends { id: string }>(
  challenges: T[],
  guestId: string
): T[] {
  if (!guestId || challenges.length < 2) return [...challenges];

  return [...challenges]
    .map((challenge) => ({
      challenge,
      rank: hash32(`${challenge.id}:${guestId}`),
    }))
    // Desempate por id para que el resultado sea total y estable aunque dos
    // hashes coincidan.
    .sort((a, b) => a.rank - b.rank || (a.challenge.id < b.challenge.id ? -1 : 1))
    .map((entry) => entry.challenge);
}
