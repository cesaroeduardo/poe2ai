---
name: luminarch-upgrade
description: Use when the user wants Path of Exile 2 build, gear, or upgrade advice through Luminarch. Works with a connected Grinding Gear Games account or with details the user types.
---

# Luminarch upgrade advice

Use the Luminarch MCP tools only. Never ask for POESESSID, browser cookies, passwords, access tokens, or refresh tokens.

This product isn't affiliated with or endorsed by Grinding Gear Games in any way.

## Connected account

1. Call `get_profile` so the conversation is tied to the signed-in Luminarch account.
2. Call `get_account_status`.
3. If `connected` is true, call `list_characters`, then `get_character_equipment` for the character the user means.
4. Call `prepare_upgrade_path` with that character name as `characterId` and the user's goal.
5. Give advice from the returned data. Say when confidence is low and what is missing.

## Manual mode

If GGG is not connected, first check `list_companion_characters` and `get_companion_gear` to see if the player already saved a manual character or synced gear from Luminarch Companion. If none exist, do not invent gear — ask for class, ascendancy, level, main skill, weapon, defenses, resistances, current content, and budget, then call `prepare_upgrade_path` with `manualContext` and no `characterId`.

Shadow and Duelist are base classes. Shadow ascendancies are Assassin and Infiltrator. Duelist ascendancies are Knight and Master of Arms. Infiltrator is not a base class. Do not invent a passive-tree start for Shadow or Duelist, and do not invent gem stats that are not in the tool response.

## Campaign companion and pasted items

- When the user asks about campaign quests, what to do next, or permanent bonuses, call `get_companion_context`. If `area` is `null` or `stale` is `true`, ask which area they are in and call `get_catalog_area`.
- Whenever the user pastes item text copied from PoE2 (`Ctrl+C` or `Ctrl+Alt+C`, in English or Portuguese), call `parse_item_text` instead of interpreting the text from memory.
- Catalog data comes from Guia do Exilado (MIT, credit to zahduk). Never invent quest rewards that are not in the tool response.
- Link codes are generated in the Luminarch dashboard and entered in Luminarch Companion, never in chat.

## Limits

PoE2 stashes are unavailable. Do not promise stash data. Do not pass a user id to any tool. The connection already identifies the account.
