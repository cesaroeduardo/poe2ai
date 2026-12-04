'use strict';
/*
 * Reused from zahduk/guia-do-exilado (main/src/app/item-text.cjs) at commit 35a78c9.
 * Copyright (c) 2026 Guia do Exilado contributors (zahduk) — MIT License.
 * See LICENSE and NOTICE.md in this directory for full license and upstream credits.
 */
/**
 * Pure checks on text copied from the game (no Electron, no other app module).
 */

/** True when the text is an item copied in the game: English ("Item Class:" / "Rarity:") or Portuguese ("Classe do Item:" / "Raridade:"). */
function looksLikeItem(text) {
  return (/^Item Class: /m.test(text) && /^Rarity: /m.test(text)) || (/^Classe do Item: /m.test(text) && /^Raridade: /m.test(text));
}

Object.assign(exports, { looksLikeItem });
