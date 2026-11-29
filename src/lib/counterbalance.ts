import { getSlotsForConditionCell, stimulusConfig } from "@/lib/stimulusConfig";
import type { StimulusSlot } from "@/lib/types";

// Condition cells (must match condition_cell in stimulusConfig.json):
//   1 = Familiar   / HighFidelity
//   2 = Familiar   / Degraded
//   3 = Unfamiliar / HighFidelity
//   4 = Unfamiliar / Degraded
//
// A balanced (Williams) Latin square of order 4: every condition follows
// every other condition exactly once across the full set of 4 sequences,
// controlling first-order carryover effects, not just position. Source:
// Williams, E.J. (1949), the standard construction for n even.
const BALANCED_LATIN_SQUARE: readonly (readonly number[])[] = [
  [1, 2, 4, 3],
  [2, 3, 1, 4],
  [3, 4, 2, 1],
  [4, 1, 3, 2],
];

export interface CounterbalanceResult {
  conditionOrderIndex: number;
  slots: StimulusSlot[];
}

// Number of distinct sequences: 4 Latin-square rows x 2 within-cell clip
// orders.
export const SEQUENCE_COUNT = BALANCED_LATIN_SQUARE.length * 2;

// Resolves a participant's full 8-trial slot sequence from their enrollment
// sequence number (participants.enrollment_sequence - an auto-incrementing
// identity column, so this cycles deterministically through all sequences
// as participants enroll, rather than depending on true randomness that
// could clump by chance for a small pilot sample).
//
// - Condition order: row (enrollment % 4) of the balanced Latin square for
//   the first 4 trials, then the same row reversed for the last 4, so each
//   condition cell appears once per half and fatigue/order effects are
//   spread across both halves.
// - Clip order within a cell (2026-10-08, real stimuli = 8 distinct clips,
//   2 per cell): alternates every 4 participants which of the cell's two
//   clips comes first, so no clip is always in the first or always in the
//   second half of the session (clip x position counterbalanced).
// conditionOrderIndex (0-7) identifies the full sequence: row + 4 * swap.
export function resolveConditionOrder(enrollmentSequence: number): CounterbalanceResult {
  const row = enrollmentSequence % BALANCED_LATIN_SQUARE.length;
  const swapClipOrder = Math.floor(enrollmentSequence / BALANCED_LATIN_SQUARE.length) % 2 === 1;
  const baseOrder = BALANCED_LATIN_SQUARE[row];
  const fullCellOrder = [...baseOrder, ...[...baseOrder].reverse()];

  const occurrenceCountByCell = new Map<number, number>();
  const slots = fullCellOrder.map((conditionCell) => {
    const occurrence = (occurrenceCountByCell.get(conditionCell) ?? 0) + 1;
    occurrenceCountByCell.set(conditionCell, occurrence);

    const candidateSlots = getSlotsForConditionCell(conditionCell);
    const slot = candidateSlots[swapClipOrder ? candidateSlots.length - occurrence : occurrence - 1];
    if (!slot) {
      throw new Error(
        `stimulusConfig.json is missing repetition_index ${occurrence} for condition_cell ${conditionCell} - expected ${BALANCED_LATIN_SQUARE.length * 2} total slots (4 cells x 2 clips), found ${stimulusConfig.slots.length}.`
      );
    }
    return slot;
  });

  return { conditionOrderIndex: row + (swapClipOrder ? BALANCED_LATIN_SQUARE.length : 0), slots };
}
