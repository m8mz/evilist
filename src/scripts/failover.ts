// Plays the failover drill (data/failover.ts) when the button is pressed. Pressing it again part
// way through stops the current run and plays the other one, so it always answers a click.
import { bringBack, statusText, takeDown, type DrillStep } from "../data/failover";

export function initFailover(root: ParentNode = document): void {
  const drill = root.querySelector<HTMLElement>("[data-failover]");
  const button = drill?.querySelector("button");
  const label = button?.querySelector<HTMLElement>("[data-button-label]");
  const log = drill?.querySelector<HTMLElement>("[data-failover-log]");
  if (!drill || !button || !label || !log) return;

  let timers: number[] = [];
  let down = false;

  const show = ({ state, line }: DrillStep) => {
    drill.dataset.state = state;
    for (const [part, text] of Object.entries(statusText[state])) {
      drill.querySelector(`[data-status="${part}"]`)!.textContent = text;
    }
    const item = document.createElement("li");
    item.textContent = line;
    log.append(item);
  };

  button.addEventListener("click", () => {
    timers.forEach(clearTimeout);
    down = !down;
    label.textContent = down ? "Bring it back" : "Take down the primary";
    log.replaceChildren();
    const [first, ...rest] = down ? takeDown : bringBack;
    show(first!);
    timers = rest.map((step) => window.setTimeout(() => show(step), step.at));
  });
  drill.dataset.ready = "";
}
