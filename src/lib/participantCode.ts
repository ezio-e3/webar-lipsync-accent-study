// Auto-generated pseudonymous participant code (researcher's request,
// 2026-10-07), replacing a typed-in ID - removes typos, duplicates and any
// chance of a participant entering identifying information.
//
// Short and human-readable rather than a full UUID, because participants
// need to quote it to withdraw their data (shown at setup and on the
// debrief). Alphabet excludes look-alikes (0/O, 1/I/L). 6 characters from 31
// symbols = ~887 million codes; the database's unique constraint is the
// final guard, and a collision just regenerates.
const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

export function generateParticipantCode(): string {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  // Modulo bias across 256 / 31 is negligible for a pseudonym.
  return "P-" + Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join("");
}
