// The home page's failover drill: what each button press plays, step by step. A simplified, sped-up
// simulation of a two-datacenter setup; it names no real hosts, vendors' configs or customers.
export type DrillState = "primary" | "failing" | "standby" | "restoring";

export interface DrillStep {
  /** Milliseconds after the button press. */
  at: number;
  state: DrillState;
  line: string;
}

/** What the log says before anyone touches it. */
export const atRest = "dc-1 is serving. dc-2 is in sync and waiting.";

export const takeDown: readonly DrillStep[] = [
  { at: 0, state: "failing", line: "dc-1: power lost" },
  { at: 700, state: "failing", line: "bgp: routes to dc-1 withdrawn" },
  { at: 1500, state: "standby", line: "bgp: traffic now enters at dc-2" },
  { at: 2300, state: "standby", line: "dc-2: haproxy, web and databases serving" },
  { at: 3100, state: "standby", line: "site: online, one datacenter down" },
];

export const bringBack: readonly DrillStep[] = [
  { at: 0, state: "restoring", line: "dc-1: power is back" },
  { at: 800, state: "restoring", line: "dc-1: databases catching up" },
  { at: 1700, state: "restoring", line: "dc-1: in sync" },
  { at: 2400, state: "primary", line: "bgp: traffic moved back to dc-1" },
  { at: 3100, state: "primary", line: "site: online, drill over" },
];

/** The words the page shows for each state: the site's status, then each datacenter's. */
export const statusText: Record<DrillState, { site: string; dc1: string; dc2: string }> = {
  primary: { site: "online", dc1: "serving", dc2: "standing by" },
  failing: { site: "rerouting", dc1: "down", dc2: "standing by" },
  standby: { site: "online", dc1: "down", dc2: "serving" },
  restoring: { site: "online", dc1: "recovering", dc2: "serving" },
};
