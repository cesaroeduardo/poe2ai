import { GGG_THIRD_PARTY_NOTICE } from "@/lib/mcp/constants";

export const MCP_SERVER_INSTRUCTIONS = [
  "Luminarch reads only the signed-in user's Path of Exile 2 account.",
  GGG_THIRD_PARTY_NOTICE,
  "Use get_profile, then get_account_status.",
  "If connected, call list_characters and get_character_equipment before prepare_upgrade_path.",
  "If GGG is not connected, call prepare_upgrade_path with manualContext and do not invent gear.",
  "Never ask for POESESSID, passwords, cookies, or tokens.",
  "PoE2 stashes are unavailable."
].join(" ");
