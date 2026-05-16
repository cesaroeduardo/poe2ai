import { z } from "zod";

export const oauthCallbackSchema = z.object({
  code: z.string().min(1),
  state: z.string().min(16)
});

export const upgradePathSchema = z.object({
  characterId: z.string().min(1).max(200).optional(),
  budget: z.string().max(200).optional(),
  goal: z.enum(["mapping", "bossing", "campaign", "endgame", "trading", "general"]),
  league: z.string().max(100).optional(),
  manualContext: z
    .object({
      accountConnected: z.boolean().optional(),
      characterName: z.string().max(200).optional(),
      characterClass: z.string().max(100).optional(),
      ascendancy: z.string().max(100).optional(),
      level: z.number().int().min(1).max(100).optional(),
      league: z.string().max(100).optional(),
      mainSkill: z.string().max(200).optional(),
      supportGems: z.array(z.string().max(100)).max(20).optional(),
      weapon: z.string().max(500).optional(),
      keyItems: z.array(z.string().max(500)).max(50).optional(),
      defenses: z.string().max(2000).optional(),
      resistances: z.string().max(1000).optional(),
      damageIssues: z.string().max(2000).optional(),
      survivabilityIssues: z.string().max(2000).optional(),
      currentContent: z.string().max(1000).optional(),
      notes: z.string().max(4000).optional()
    })
    .passthrough()
    .optional()
});

export type UpgradePathInput = z.infer<typeof upgradePathSchema>;
