import { describe, expect, it } from "vitest";
import Skills from "../../src/components/home/Skills.astro";
import { coreSkills, skillDomains } from "../../src/data/skills";
import { render } from "../render";

const html = await render(Skills);

describe("Skills", () => {
  it("leads with a handful of tools, each with what Marcus uses it for", () => {
    expect(coreSkills.length).toBeLessThanOrEqual(6);
    for (const skill of coreSkills) {
      expect(html).toContain(`>${skill.name}</h3>`);
      expect(html).toContain(`>${skill.use}<`);
    }
  });

  it("only leads with tools that are in the full list", () => {
    const all = skillDomains.flatMap((d) => d.items).join(" ");
    for (const tool of coreSkills.flatMap((s) => s.name.split(" and "))) {
      expect(all, tool).toContain(tool);
    }
  });

  it("lists every domain and all its tools in one definition list", () => {
    expect(html.match(/<dt/g)).toHaveLength(skillDomains.length);
    for (const domain of skillDomains) {
      expect(html).toContain(`>${domain.name}</dt>`);
      expect(html).toContain(`>${domain.items.join(", ")}</dd>`);
    }
  });
});
