// Single source of truth for "now," used identically by the dual-task probe
// and orientation logging so both timelines share one clock and can be
// cross-referenced precisely against each other and against video playback
// state.
//
// performance.now() is a high-resolution (sub-millisecond), MONOTONIC
// clock: unlike Date.now()/the system clock, it can never jump backward or
// be adjusted mid-session (NTP sync, manual clock change, DST) - a system
// clock adjustment mid-trial would silently corrupt any reaction time
// computed from Date.now() alone. performance.timeOrigin is the epoch-ms
// timestamp of when the page's timeline started, fixed for the page's
// lifetime. Adding the two gives a timestamp that is both epoch-anchored
// (comparable/storable like any other timestamp) AND monotonic within this
// page session (safe for reaction-time subtraction).
export function highResUnixMs(): number {
  return performance.timeOrigin + performance.now();
}
