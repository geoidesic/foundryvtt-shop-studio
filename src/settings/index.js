import { MODULE_ID } from '~/src/helpers/constants';
import { getShopActorType } from '~/src/constants/shopConstants';
import { safeGetSetting } from '~/src/helpers/utility';
import ItemSourcesButton from './ItemSourcesButton';


function getShopActorTypeChoices() {
  const systemActorTypes = game?.system?.documentTypes?.Actor ?? {};
  const actorTypes = Array.isArray(systemActorTypes)
    ? systemActorTypes.reduce((types, type) => ({ ...types, [type]: type }), {})
    : systemActorTypes;
  const entries = Object.entries(actorTypes).reduce((uniqueEntries, entry) => {
    const [type] = entry;
    const existingIndex = uniqueEntries.findIndex(
      ([existingType]) => existingType.toLowerCase() === type.toLowerCase()
    );

    if (existingIndex === -1) {
      uniqueEntries.push(entry);
    } else if (type === 'NPC') {
      uniqueEntries[existingIndex] = entry;
    }

    return uniqueEntries;
  }, []);
  const npcEntry = entries.find(([type]) => type === 'NPC')
    ?? entries.find(([type]) => type.toLowerCase() === 'npc');
  const orderedEntries = npcEntry
    ? [npcEntry, ...entries.filter(([type]) => type.toLowerCase() !== 'npc')]
    : entries;

  return Object.fromEntries(orderedEntries.map(([type, label]) => [
    type,
    type.toLowerCase() === 'npc'
      ? game.i18n.localize(`${MODULE_ID}.Setting.ShopActorType.NPC`)
      : label
  ]));
}

export function confirmReload() {
  const title = game.i18n.localize(`${MODULE_ID}.Setting.ReloadRequiredTitle`);
  const content = `<p>${game.i18n.localize(`${MODULE_ID}.Setting.ReloadRequiredContent`)}</p>`;
  const DialogV2 = foundry.applications?.api?.DialogV2;

  if (DialogV2?.confirm) {
    DialogV2.confirm({
      window: { title },
      content,
      rejectClose: false
    }).then((confirmed) => {
      if (confirmed) window.location.reload();
    });
    return;
  }

  Dialog.confirm({
    title,
    content,
    yes: () => window.location.reload(),
    no: () => {},
    defaultYes: true
  });
}


export function registerSettings(app) {
  window.GAS.log.g("Building module settings");

  /** World Settings */
  debugSetting();
  debugHooksSetting();
  registerUISettings();
  registerItemSourcesSettings();
  registerVendorFundsSettings();
  /** User settings */
  dontShowWelcome()

}

function registerUISettings() {
  game.settings.register(MODULE_ID, 'showButtonInSideBar', {
    name: game.i18n.localize(`${MODULE_ID}.Setting.showButtonInSideBar.Name`),
    hint: game.i18n.localize(`${MODULE_ID}.Setting.showButtonInSideBar.Hint`),
    scope: 'world',
    config: true,
    default: true,
    type: Boolean,
  });

  game.settings.register(MODULE_ID, 'defaultPlayerObserver', {
    name: game.i18n.localize(`${MODULE_ID}.Setting.DefaultPlayerObserver.Name`),
    hint: game.i18n.localize(`${MODULE_ID}.Setting.DefaultPlayerObserver.Hint`),
    scope: 'world',
    config: true,
    default: false,
    type: Boolean,
  });

  game.settings.register(MODULE_ID, 'hideShopsFromActorDirectory', {
    name: game.i18n.localize(`${MODULE_ID}.Setting.HideShopsFromActorDirectory.Name`),
    hint: game.i18n.localize(`${MODULE_ID}.Setting.HideShopsFromActorDirectory.Hint`),
    scope: 'world',
    config: true,
    default: false,
    type: Boolean,
  });
}

function registerItemSourcesSettings() {
  game.settings.register(MODULE_ID, 'itemSources', {
    name: game.i18n.localize(`${MODULE_ID}.Setting.ItemSources.Name`),
    hint: game.i18n.localize(`${MODULE_ID}.Setting.ItemSources.Hint`),
    scope: 'world',
    config: false,
    default: [],
    type: Array,
  });

  game.settings.register(MODULE_ID, 'listableItemTypes', {
    name: game.i18n.localize(`${MODULE_ID}.Setting.ItemSources.ListableItemTypesName`),
    hint: game.i18n.localize(`${MODULE_ID}.Setting.ItemSources.ListableItemTypesHint`),
    scope: 'world',
    config: false,
    default: null,
    type: Array,
  });

  game.settings.register(MODULE_ID, 'itemSourcesShowSelectedOnly', {
    name: game.i18n.localize(`${MODULE_ID}.Setting.ItemSources.ShowSelectedOnlyName`),
    hint: game.i18n.localize(`${MODULE_ID}.Setting.ItemSources.ShowSelectedOnlyHint`),
    scope: 'world',
    config: false,
    default: false,
    type: Boolean,
  });

  game.settings.registerMenu(MODULE_ID, 'itemSources', {
    name: game.i18n.localize(`${MODULE_ID}.Setting.ItemSources.Name`),
    hint: game.i18n.localize(`${MODULE_ID}.Setting.ItemSources.Hint`),
    label: game.i18n.localize(`${MODULE_ID}.Setting.ItemSources.Label`),
    icon: 'fas fa-atlas',
    type: ItemSourcesButton,
    restricted: true,
  });
}

function dontShowWelcome() {
  game.settings.register(MODULE_ID, 'dontShowWelcome', {
    name: game.i18n.localize(`${MODULE_ID}.Setting.DontShowWelcome.Name`),
    hint: game.i18n.localize(`${MODULE_ID}.Setting.DontShowWelcome.Hint`),
    scope: 'user',
    config: true,
    default: false,
    type: Boolean,
  });
}

function registerVendorFundsSettings() {
  game.settings.register(MODULE_ID, 'defaultVendorFunds', {
    name: game.i18n.localize(`${MODULE_ID}.Setting.DefaultVendorFunds.Name`),
    hint: game.i18n.localize(`${MODULE_ID}.Setting.DefaultVendorFunds.Hint`),
    scope: 'world',
    config: true,
    default: 0,
    type: Number,
  });

  game.settings.register(MODULE_ID, 'shopActorType', {
    name: game.i18n.localize(`${MODULE_ID}.Setting.ShopActorType.Name`),
    hint: game.i18n.localize(`${MODULE_ID}.Setting.ShopActorType.Hint`),
    scope: 'world',
    config: true,
    default: getShopActorType(),
    type: String,
    choices: getShopActorTypeChoices(),
    onChange: confirmReload,
  });

  game.settings.register(MODULE_ID, 'sellResolutionMode', {
    name: game.i18n.localize(`${MODULE_ID}.Setting.SellResolutionMode.Name`),
    hint: game.i18n.localize(`${MODULE_ID}.Setting.SellResolutionMode.Hint`),
    scope: 'world',
    config: true,
    default: 'gm',
    type: String,
    choices: {
      gm: game.i18n.localize(`${MODULE_ID}.Setting.SellResolutionMode.GM`),
      player: game.i18n.localize(`${MODULE_ID}.Setting.SellResolutionMode.Player`),
    },
  });

  game.settings.register(MODULE_ID, 'sellQuantityMode', {
    name: game.i18n.localize(`${MODULE_ID}.Setting.SellQuantityMode.Name`),
    hint: game.i18n.localize(`${MODULE_ID}.Setting.SellQuantityMode.Hint`),
    scope: 'world',
    config: true,
    default: 'prompt',
    type: String,
    choices: {
      prompt: game.i18n.localize(`${MODULE_ID}.Setting.SellQuantityMode.Prompt`),
      default1: game.i18n.localize(`${MODULE_ID}.Setting.SellQuantityMode.Default1`),
    },
  });
}


function debugSetting() {
  game.settings.register(MODULE_ID, 'debug', {
    name: game.i18n.localize(`${MODULE_ID}.Setting.Debug.Name`),
    hint: game.i18n.localize(`${MODULE_ID}.Setting.Debug.Hint`),
    scope: 'world',
    config: true,
    default: false,
    type: Boolean,
    onChange: confirmReload
  });
}
function debugHooksSetting() {
  game.settings.register(MODULE_ID, 'debug.hooks', {
    name: game.i18n.localize(`${MODULE_ID}.Setting.DebugHooks.Name`),
    hint: game.i18n.localize(`${MODULE_ID}.Setting.DebugHooks.Hint`),
    scope: 'world',
    config: true,
    default: false,
    type: Boolean,
    onChange: confirmReload
  });
}
