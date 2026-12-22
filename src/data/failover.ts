// The home page's uptime drill: what each button press plays, step by step. A simplified, sped-up
// simulation of filtered traffic in front of two datacenters; it names no real hosts, vendors'
// configs or customers, and every number in it is made up. Cutting the power and launching an
// attack are independent, so a visitor can do both at once.
export type DrillState = "primary" | "failing" | "standby" | "restoring";

export interface DrillStep {
  /** Milliseconds after the button press. */
  at: number;
  line: string;
}

export interface PowerStep extends DrillStep {
  state: DrillState;
}

export type FilterId = "rate" | "bots" | "waf";

export interface AttackStep extends DrillStep {
  /** The filter that starts catching traffic at this step. */
  filter?: FilterId;
}

/** Log lines fit one row on a 390px phone. */
export const LOG_LINES = 5;
export const MAX_LINE = 35;

/** What the log says before anyone touches it. */
export const atRest = "All quiet. Go on, press something.";

/** The edge's filters: what each stops, what it has blocked so far, and how fast that climbs. */
export const filters: readonly {
  id: FilterId;
  name: string;
  stops: string;
  blocked: number;
  perTick: number;
}[] = [
  { id: "rate", name: "rate limit", stops: "floods", blocked: 1284, perTick: 173 },
  { id: "bots", name: "bot check", stops: "scrapers", blocked: 611, perTick: 29 },
  { id: "waf", name: "waf", stops: "exploits", blocked: 47, perTick: 3 },
];

export const takeDown: readonly PowerStep[] = [
  { at: 0, state: "failing", line: "dc-1: power lost" },
  { at: 700, state: "failing", line: "bgp: routes to dc-1 withdrawn" },
  { at: 1500, state: "standby", line: "bgp: traffic now enters at dc-2" },
  { at: 2300, state: "standby", line: "dc-2: web and databases serving" },
  { at: 3100, state: "standby", line: "sites: online, one datacenter down" },
];

export const bringBack: readonly PowerStep[] = [
  { at: 0, state: "restoring", line: "dc-1: power is back" },
  { at: 800, state: "restoring", line: "dc-1: databases catching up" },
  { at: 1700, state: "restoring", line: "dc-1: in sync" },
  { at: 2400, state: "primary", line: "bgp: traffic moved back to dc-1" },
  { at: 3100, state: "primary", line: "sites: online, both datacenters up" },
];

export const attack: readonly AttackStep[] = [
  { at: 0, line: "edge: request flood incoming" },
  { at: 700, filter: "rate", line: "rate limit: flood refused" },
  { at: 1500, filter: "bots", line: "bot check: fake browsers refused" },
  { at: 2300, filter: "waf", line: "waf: sql injection blocked" },
  { at: 3100, line: "edge: holding, visitors unaffected" },
];

export const attackOver = "edge: attack over, filters still on";

/** The words the page shows for each state: the sites' status, then each datacenter's. */
export const statusText: Record<DrillState, { sites: string; dc1: string; dc2: string }> = {
  primary: { sites: "online", dc1: "serving", dc2: "standing by" },
  failing: { sites: "rerouting", dc1: "down", dc2: "standing by" },
  standby: { sites: "online", dc1: "down", dc2: "serving" },
  restoring: { sites: "online", dc1: "recovering", dc2: "serving" },
};

export const edgeText = { quiet: "filtering", attack: "under attack" } as const;

export const labels = {
  power: { off: "Cut the power", on: "Restore power" },
  attack: { off: "Attack it", on: "Stop attack" },
} as const;
