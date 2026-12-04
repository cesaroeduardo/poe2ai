import { GGG_THIRD_PARTY_NOTICE } from "@/lib/mcp/constants";

export const MCP_SERVER_INSTRUCTIONS = [
  "Luminarch reads only the signed-in user's PoE2 account.",
  GGG_THIRD_PARTY_NOTICE,
  "Call get_profile and get_account_status. Connected: list_characters/get_character_equipment.",
  "Disconnected: list_companion_characters/get_companion_gear or prepare_upgrade_path manualContext.",
  "Area: get_companion_context or get_catalog_area. Items: parse_item_text.",
  "Never ask for POESESSID, passwords, cookies, or tokens. PoE2 stashes are unavailable."
].join(" ");
