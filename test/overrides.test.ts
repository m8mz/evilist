import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { describe, expect, it } from "vitest";

// pnpm-workspace.yaml forces newer css-select, css-what and domutils on svgo than it asks for
// (security). This proves the parts of svgo that use them still work: remove it with the overrides.
const fromAstro = createRequire(createRequire(import.meta.url).resolve("astro/package.json"));

describe("svgo with the overridden selector packages", () => {
  it("matches selectors and still inlines, removes and keeps the right things", async () => {
    const { optimize } = await import(pathToFileURL(fromAstro.resolve("svgo")).href);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><style>g > .a:not(.b) { fill: red }</style><g><path class="a" d="M0 0h5v5z"/><path class="a b" d="M1 1h5v5z"/></g><rect data-x="1" width="3" height="3"/></svg>`;
    const { data } = optimize(svg, {
      plugins: [
        { name: "inlineStyles", params: { onlyMatchedOnce: false } },
        {
          name: "removeAttributesBySelector",
          params: { selector: "rect[data-x]", attributes: "data-x" },
        },
      ],
    });
    expect(data.match(/fill:\s*red/g)).toHaveLength(1);
    expect(data).toMatch(
      /<path[^>]*style="fill:\s*red"[^>]*d="M0 0h5v5z"|<path[^>]*d="M0 0h5v5z"[^>]*style="fill:\s*red"/,
    );
    expect(data).not.toContain("data-x");
  });
});
