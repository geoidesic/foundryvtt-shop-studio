import { MODULE_ID } from '~/src/helpers/constants.ts';

export const LEGACY_SHOP_ACTOR_TYPE = 'shop';
// Default backing type for new shops. The configured value is read through
// getShopActorType() wherever a shop actor type is required.
export const SHOP_ACTOR_TYPE = 'npc';
export const SHOP_IDENTITY_KIND = MODULE_ID+'.shop';
export const SHOP_FLAG_SCOPE = MODULE_ID;
export const SHOP_FLAG_KEYS = Object.freeze({
  configuration: 'configuration',
  stock: 'stock',
  transactions: 'transactions',
  identity: 'identity',
  vendorFunds: 'vendorFunds',
  itemPrices: 'itemPrices'
});

export const DEFAULT_SHOP_CONFIGURATION = Object.freeze({
  pricingFactor: 100,
  salePriceFactor: 100,
  buyPriceFactor: 50,
  priceVariance: 10,
  variancePeriod: 'daily',
  atrophyPercent: 5,
  allowItemPriceOverrides: false,
  associatedActors: [],
  rollTables: [],
  rollTableRolls: [],
  provisionMode: 'rolltable',
  compendiumProvision: []
});

function getAvailableActorTypes() {
  const actorTypes = game?.system?.documentTypes?.Actor;
  const types = Array.isArray(actorTypes) ? actorTypes : Object.keys(actorTypes ?? {});
  const canonicalTypes = new Map();

  for (const type of types) {
    const normalizedType = type.toLowerCase();
    const existingType = canonicalTypes.get(normalizedType);

    // Prefer the system's conventional uppercase NPC key when both "npc"
    // and "NPC" are exposed by a system.
    if (!existingType || (normalizedType === 'npc' && type === 'NPC')) {
      canonicalTypes.set(normalizedType, type);
    }
  }

  return [...canonicalTypes.values()];
}

export function getShopActorType() {
  let configuredType;
  try {
    configuredType = game.settings?.get?.(MODULE_ID, 'shopActorType');
  } catch {
    configuredType = undefined;
  }
  const availableTypes = getAvailableActorTypes();

  if (!availableTypes.length) return configuredType ?? SHOP_ACTOR_TYPE;

  const configuredMatch = availableTypes.find(
    type => type.toLowerCase() === String(configuredType ?? SHOP_ACTOR_TYPE).toLowerCase()
  );
  if (configuredMatch) return configuredMatch;

  const npcMatch = availableTypes.find(type => type.toLowerCase() === SHOP_ACTOR_TYPE);
  return npcMatch ?? availableTypes[0];
}
