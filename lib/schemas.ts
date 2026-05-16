import { z } from "zod";

export const oauthCallbackSchema = z.object({
  code: z.string().min(1),
  state: z.string().min(16)
});

export const upgradePathSchema = z.object({
  characterId: z.string().min(1).max(200),
  budget: z.string().max(200).optional(),
  goal: z.enum(["mapping", "bossing", "campaign", "endgame", "trading", "general"]),
  league: z.string().max(100).optional()
});

export type UpgradePathInput = z.infer<typeof upgradePathSchema>;
