// Turns Blizzard's answers into the few facts the /now panel shows. Anything missing is left out,
// so a gap in their data never breaks the page.
import { z } from "astro/zod";

export interface WowImage {
  /** Name under /wow/, without the extension. */
  key: string;
  width: number;
  height: number;
}

export interface WowItem {
  id: number;
  slot: string;
  name: string;
  quality: string;
  /** What kind of item it is, e.g. "Leather" or "Dagger". */
  kind?: string;
  stats: string[];
  enchants: string[];
  effects: string[];
  set?: string;
  icon?: WowImage;
}

export interface WowCharacter {
  name: string;
  /** e.g. "Level 60 Undead Rogue" */
  summary: string;
  guild?: string;
  talents: { name: string; points: number }[];
  stats: { value: string; label: string }[];
  professions: { name: string; skill: number }[];
  latest?: string;
  items: WowItem[];
  render?: WowImage;
}

const named = z.object({ name: z.string() });
const shown = z.object({ display_string: z.string() });

const profileSchema = z.object({
  name: z.string(),
  surname: z.string().optional(),
  level: z.number(),
  race: named,
  character_class: named,
  guild: named.optional(),
  active_title: shown.optional(),
});

const itemSchema = z.object({
  item: z.object({ id: z.number() }),
  slot: z.object({ type: z.string(), name: z.string() }),
  name: z.string(),
  quality: z.object({ type: z.string() }),
  item_subclass: named.optional(),
  is_subclass_hidden: z.boolean().optional(),
  armor: z.object({ display: shown }).optional(),
  weapon: z
    .object({ damage: shown, attack_speed: shown.optional(), dps: shown.optional() })
    .optional(),
  stats: z.array(z.object({ display: shown })).optional(),
  enchantments: z
    .array(shown.extend({ enchantment_slot: z.object({ type: z.string().optional() }) }))
    .optional(),
  spells: z.array(z.object({ description: z.string() })).optional(),
  set: z.object({ item_set: named }).optional(),
});
const equipmentSchema = z.object({ equipped_items: z.array(z.unknown()) });

const statisticsSchema = z.object({
  health: z.number(),
  attack_power: z.number(),
  melee_crit: z.object({ value: z.number() }),
  dodge: z.object({ value: z.number() }),
});

const talentsSchema = z.object({
  specialization_groups: z.array(
    z.object({
      is_active: z.boolean().optional(),
      specializations: z
        .array(z.object({ specialization_name: z.string(), spent_points: z.number() }))
        .default([]),
    }),
  ),
});

const professionsSchema = z.object({
  primaries: z.array(
    z.object({ profession: named, tiers: z.array(z.object({ skill_points: z.number() })) }),
  ),
});

const achievementsSchema = z.object({
  recent_events: z.array(z.object({ achievement: named, timestamp: z.number() })),
});

export interface WowAnswers {
  profile: unknown;
  equipment: unknown;
  statistics?: unknown;
  specializations?: unknown;
  professions?: unknown;
  achievements?: unknown;
}

const HIDDEN_SLOTS = new Set(["SHIRT", "TABARD", "AMMO"]);
const WEAPON_SLOTS = ["MAIN_HAND", "OFF_HAND", "RANGED"];
const optional = <T extends z.ZodType>(schema: T, value: unknown) => schema.safeParse(value).data;

function toItem(raw: z.infer<typeof itemSchema>): WowItem {
  const { weapon } = raw;
  return {
    id: raw.item.id,
    slot: raw.slot.name,
    name: raw.name,
    quality: raw.quality.type.toLowerCase(),
    kind: raw.is_subclass_hidden ? undefined : raw.item_subclass?.name,
    stats: [
      ...(weapon
        ? [
            [weapon.damage, weapon.attack_speed].flatMap((v) => v?.display_string ?? []).join(", "),
            ...(weapon.dps ? [weapon.dps.display_string] : []),
          ]
        : []),
      ...(raw.armor ? [raw.armor.display.display_string] : []),
      ...(raw.stats ?? []).map((stat) => stat.display.display_string),
    ],
    // Poisons and sharpening stones wear off within the hour, so only lasting enchants count.
    enchants: (raw.enchantments ?? [])
      .filter((e) => e.enchantment_slot.type === "PERMANENT")
      .map((e) => e.display_string),
    effects: (raw.spells ?? []).map((spell) => spell.description),
    set: raw.set?.item_set.name,
  };
}

/** Throws when the profile or the gear isn't in the shape Blizzard documents. */
export function toCharacter(answers: WowAnswers): WowCharacter {
  const who = profileSchema.parse(answers.profile);
  // Item by item: one in an unexpected shape is left out and the rest still show.
  const gear = equipmentSchema
    .parse(answers.equipment)
    .equipped_items.flatMap((raw) => optional(itemSchema, raw) ?? []);
  const numbers = optional(statisticsSchema, answers.statistics);
  const groups = optional(talentsSchema, answers.specializations)?.specialization_groups ?? [];
  const professions = optional(professionsSchema, answers.professions)?.primaries ?? [];
  const events = optional(achievementsSchema, answers.achievements)?.recent_events ?? [];

  const fullName = [who.name, who.surname].filter(Boolean).join(" ");
  const rank = (type: string) => {
    const at = WEAPON_SLOTS.indexOf(type);
    return at === -1 ? WEAPON_SLOTS.length : at;
  };

  return {
    name: who.active_title?.display_string.replace("{name}", () => fullName) ?? fullName,
    summary: `Level ${who.level} ${who.race.name} ${who.character_class.name}`,
    guild: who.guild?.name,
    talents: (groups.find((group) => group.is_active)?.specializations ?? [])
      .map((s) => ({ name: s.specialization_name, points: s.spent_points }))
      .filter((s) => s.points > 0)
      .sort((a, b) => b.points - a.points),
    stats: numbers
      ? [
          { value: numbers.health.toLocaleString("en-US"), label: "health" },
          { value: numbers.attack_power.toLocaleString("en-US"), label: "attack power" },
          { value: `${Math.round(numbers.melee_crit.value)}%`, label: "crit" },
          { value: `${Math.round(numbers.dodge.value)}%`, label: "dodge" },
        ]
      : [],
    professions: professions.flatMap(({ profession, tiers }) =>
      tiers.length
        ? [{ name: profession.name, skill: Math.max(...tiers.map((tier) => tier.skill_points)) }]
        : [],
    ),
    latest: events.toSorted((a, b) => b.timestamp - a.timestamp)[0]?.achievement.name,
    // Weapons first; the sort is stable, so everything else keeps Blizzard's head-to-toe order.
    items: gear
      .filter((raw) => !HIDDEN_SLOTS.has(raw.slot.type))
      .toSorted((a, b) => rank(a.slot.type) - rank(b.slot.type))
      .map(toItem),
  };
}
