import { MODULE_ID } from '~/src/helpers/constants';
import { safeGetSetting } from '~/src/helpers/utility';
import { isShopActor } from '~/src/helpers/shopIdentity.js';

function getDirectoryRoot(app, html) {
  if (html instanceof HTMLElement) return html;
  if (html?.[0] instanceof HTMLElement) return html[0];
  if (app?.element instanceof HTMLElement) return app.element;
  if (app?.element?.[0] instanceof HTMLElement) return app.element[0];
  return null;
}

/**
 * Remove shop actors from the Actors directory for non-GM users when enabled.
 * Observer (or other) ownership is unchanged — only sidebar listing is filtered.
 */
export function hideShopsFromPlayerActorDirectory(app, html) {
  if (game.user?.isGM) return;
  if (!safeGetSetting(MODULE_ID, 'hideShopsFromActorDirectory', false)) return;

  const root = getDirectoryRoot(app, html);
  if (!root) return;

  for (const actor of game.actors ?? []) {
    if (!isShopActor(actor) && !actor?.isShop) continue;

    const selectors = [
      `[data-document-id="${actor.id}"]`,
      `[data-entry-id="${actor.id}"]`,
      `li.directory-item[data-document-id="${actor.id}"]`,
    ];
    for (const selector of selectors) {
      for (const node of root.querySelectorAll(selector)) {
        node.remove();
      }
    }
  }
}
