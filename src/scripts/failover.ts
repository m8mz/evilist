// Plays the uptime drill (data/failover.ts). Two independent switches: the primary's power, and an
// attack on the edge. Each press stops that switch's current run and plays the other one, so it
// always answers a click, and neither interrupts the other.
import {
  attack,
  attackOver,
  bringBack,
  edgeText,
  filters,
  labels,
  LOG_LINES,
  statusText,
  takeDown,
  type AttackStep,
  type DrillStep,
  type FilterId,
  type PowerStep,
} from "../data/failover";

const TICK_MS = 300;

export function initFailover(root: ParentNode = document): void {
  const drill = root.querySelector<HTMLElement>("[data-failover]");
  const log = drill?.querySelector<HTMLElement>("[data-failover-log]");
  const power = drill?.querySelector<HTMLButtonElement>("[data-drill-power] button");
  const assault = drill?.querySelector<HTMLButtonElement>("[data-drill-attack] button");
  if (!drill || !log || !power || !assault) return;

  const setStatus = (part: string, text: string) => {
    drill.querySelector(`[data-status="${part}"]`)!.textContent = text;
  };
  const say = (line: string) => {
    const item = document.createElement("li");
    item.textContent = line;
    log.append(item);
    while (log.children.length > LOG_LINES) log.firstElementChild!.remove();
  };

  /** Wires a button as a switch: each press cancels the last run, then plays the other side. */
  const wire = <T extends DrillStep>(
    button: HTMLButtonElement,
    text: { on: string; off: string },
    play: (step: T) => void,
    onFlip: (on: boolean) => readonly T[],
  ) => {
    let timers: number[] = [];
    let on = false;
    button.addEventListener("click", () => {
      timers.forEach(clearTimeout);
      on = !on;
      button.querySelector("[data-button-label]")!.textContent = on ? text.on : text.off;
      const steps = onFlip(on);
      if (steps[0]) play(steps[0]);
      timers = steps.slice(1).map((step) => window.setTimeout(() => play(step), step.at));
    });
  };

  wire<PowerStep>(
    power,
    labels.power,
    ({ state, line }) => {
      drill.dataset.state = state;
      for (const [part, text] of Object.entries(statusText[state])) setStatus(part, text);
      say(line);
    },
    (on) => (on ? takeDown : bringBack),
  );

  const blocked = new Map<FilterId, number>(filters.map((f) => [f.id, f.blocked]));
  const catching = new Set<FilterId>();
  const filterEl = (id: FilterId) => drill.querySelector<HTMLElement>(`[data-filter="${id}"]`)!;
  let ticker = 0;

  const count = () => {
    for (const { id, perTick } of filters) {
      if (!catching.has(id)) continue;
      blocked.set(id, blocked.get(id)! + perTick);
      setStatus(id, blocked.get(id)!.toLocaleString("en-US"));
    }
  };

  wire<AttackStep>(
    assault,
    labels.attack,
    ({ filter, line }) => {
      if (filter) {
        catching.add(filter);
        filterEl(filter).dataset.catching = "";
        count();
      }
      say(line);
    },
    (on) => {
      clearInterval(ticker);
      catching.clear();
      for (const { id } of filters) delete filterEl(id).dataset.catching;
      drill.toggleAttribute("data-attack", on);
      setStatus("edge", on ? edgeText.attack : edgeText.quiet);
      if (!on) return [{ at: 0, line: attackOver }];
      ticker = window.setInterval(count, TICK_MS);
      return attack;
    },
  );

  drill.dataset.ready = "";
}
