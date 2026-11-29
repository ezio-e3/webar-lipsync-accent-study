import rawConfig from "@/config/stimulusConfig.json";
import type { StimulusConfig, StimulusSlot } from "@/lib/types";

// Single source of truth for the 8 experimental stimulus slots. Kept as a
// plain JSON file (src/config/stimulusConfig.json), not inlined into logic,
// so a researcher can repoint video_file/topic_id/condition mappings without
// touching any TypeScript - the counterbalancing/assignment logic below only
// ever reasons about condition_cell + repetition_index, never about specific
// video files.
export const stimulusConfig = rawConfig as StimulusConfig;

export function getSlotsForConditionCell(conditionCell: number): StimulusSlot[] {
  return stimulusConfig.slots
    .filter((slot) => slot.condition_cell === conditionCell)
    .sort((a, b) => a.repetition_index - b.repetition_index);
}
