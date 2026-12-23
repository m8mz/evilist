import { describe, expect, it } from "vitest";
import StackNetwork from "../../src/components/home/StackNetwork.astro";
import { NETWORK } from "../../src/data/network";
import { layoutNetwork } from "../../src/scripts/network";
import { render } from "../render";

describe("StackNetwork", () => {
  it("is a decorative SVG that fills its pane", async () => {
    const html = await render(StackNetwork);
    expect(html).toMatch(
      /<svg class="net"[^>]*preserveAspectRatio="xMidYMid slice"[^>]*aria-hidden="true"/,
    );
    expect(html).toContain("data-network");
  });

  it("draws every node and link of the seeded layout in a handful of elements", async () => {
    const html = await render(StackNetwork);
    const net = layoutNetwork(NETWORK);
    expect(html.match(/h0/g)).toHaveLength(net.nodes.length);
    expect(html.match(/L-?\d/g)).toHaveLength(net.edges.length);
    expect(html.match(/<path/g)!.length).toBeLessThan(6);
  });

  it("uses no inline styles (CSP)", async () => {
    expect(await render(StackNetwork)).not.toContain("style=");
  });
});
