import { useSyncExternalStore } from "react";

const noopSubscribe = () => () => {};

// false in the server-rendered HTML, true once React has hydrated on the
// client. The consent screen is server-rendered, so on a slow phone a box
// ticked before hydration showed as ticked while React's state stayed
// false, leaving the continue button disabled with no visible reason. Inputs
// stay disabled until this is true.
export function useHydrated(): boolean {
  return useSyncExternalStore(noopSubscribe, () => true, () => false);
}
