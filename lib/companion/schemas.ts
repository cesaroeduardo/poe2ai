import { z } from "zod";
import { COMPANION_SLOTS } from "@/lib/catalog/types";

export const linkDeviceSchema = z.object({
  code: z.string().min(4).max(32),
  deviceName: z.string().trim().min(1).max(120).optional(),
  appVersion: z.string().trim().min(1).max(40).optional()
});

export const companionAuthSchema = z.object({
  mode: z.enum(["signin", "signup"]).default("signin"),
  email: z.string().trim().email().max(254),
  password: z.string().min(6).max(128),
  deviceName: z.string().trim().min(1).max(120).optional(),
  appVersion: z.string().trim().min(1).max(40).optional()
});

export const companionOauthExchangeSchema = z.object({
  code: z.string().min(1).max(2048),
  codeVerifier: z.string().min(43).max(128),
  redirectUri: z.string().url().max(512),
  deviceName: z.string().trim().min(1).max(120).optional(),
  appVersion: z.string().trim().min(1).max(40).optional()
});

export const syncOpSchema = z.object({
  opId: z.string().uuid(),
  entity: z.enum(["area_event", "state", "character", "gear", "bonus"]),
  op: z.enum(["append", "upsert", "delete"]),
  baseRevision: z.number().int().min(0).optional(),
  payload: z.record(z.string(), z.unknown())
});

export const companionSyncSchema = z.object({
  deviceId: z.string().uuid().optional(),
  appVersion: z.string().trim().min(1).max(40).optional(),
  cursor: z.string().datetime({ offset: true }).nullable().optional(),
  ops: z.array(syncOpSchema).max(100)
});

export const parseItemRequestSchema = z.object({
  text: z.string().min(1).max(20_000),
  slot: z.enum(COMPANION_SLOTS).optional()
});

export const manualCharacterSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(1).max(120),
  class: z.string().trim().max(80).nullable().optional(),
  ascendancy: z.string().trim().max(80).nullable().optional(),
  level: z.number().int().min(1).max(100).nullable().optional(),
  mainSkill: z.string().trim().max(120).nullable().optional(),
  supportGems: z.array(z.string().trim().max(100)).max(20).optional(),
  league: z.string().trim().max(80).nullable().optional(),
  isActive: z.boolean().optional()
});

export const manualGearSlotSchema = z.object({
  slot: z.enum(COMPANION_SLOTS),
  rawText: z.string().min(1).max(20_000)
});

export type SyncOpInput = z.infer<typeof syncOpSchema>;
export type CompanionSyncInput = z.infer<typeof companionSyncSchema>;
export type ManualCharacterInput = z.infer<typeof manualCharacterSchema>;
export type ManualGearSlotInput = z.infer<typeof manualGearSlotSchema>;
