// The character panel's item cards open with CSS (hover and focus). This adds what CSS can't do:
// a tap focuses the item (Safari doesn't focus a tapped button), and Escape puts the card away.
import { initTilt } from "./tilt";

export function initWowPanel(panel: HTMLElement): void {
  initTilt(panel);

  for (const button of panel.querySelectorAll<HTMLElement>("[data-wow-item]")) {
    const item = button.parentElement!;
    const allow = () => item.removeAttribute("data-dismissed");
    button.addEventListener("click", () => {
      allow();
      button.focus();
    });
    button.addEventListener("focus", allow);
    item.addEventListener("pointerenter", allow);
  }

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    for (const item of panel.querySelectorAll(".wow__item:hover, .wow__item:focus-within")) {
      item.setAttribute("data-dismissed", "");
    }
  });
}
