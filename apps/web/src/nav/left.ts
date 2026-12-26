import type { PhoneSite } from "../sites/sites";

// The place the visitor has just stepped back from, in memory only: a reload starts afresh, and then the place opens again.
let last: { site: PhoneSite; byWalking: boolean } | null = null;

/** `byWalking`: GPS saw them go, and not a tap on the wordmark. */
export const markLeft = (site: PhoneSite, byWalking: boolean): void => void (last = { site, byWalking });
export const lastLeft = () => last;
