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

If GGG is not connected, do not invent gear. Ask for class, ascendancy, level, main skill, weapon, defenses, resistances, current content, and budget. Then call `prepare_upgrade_path` with `manualContext` and no `characterId`.

## Limits

PoE2 stashes are unavailable. Do not promise stash data. Do not pass a user id to any tool. The connection already identifies the account.
