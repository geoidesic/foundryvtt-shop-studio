import { MODULE_ID } from '~/src/helpers/constants';
import { SHOP_FLAG_KEYS } from '~/src/constants/shopConstants.js';

function getConfigNamespaceCandidates() {
  const systemId = game?.system?.id ?? '';
  const compactId = systemId.replace(/[^A-Za-z0-9]/g, '');
  return [
    systemId,
    systemId.toUpperCase(),
    compactId,
    compactId.toUpperCase(),
  ].filter(Boolean);
}

function localizeCurrencyText(value, fallback = '') {
  if (!value) return fallback;
  if (typeof value !== 'string') return String(value);
  return game?.i18n?.has?.(value) ? game.i18n.localize(value) : value;
}

function isPlainObject(value) {
  return value && typeof value === 'object' && !Array.isArray(value);
}

const COMMON_COIN_VALUES = Object.freeze({
  pp: 10,
  gp: 1,
  ep: 0.5,
  sp: 0.1,
  cp: 0.01,
  gc: 240,
  ss: 12,
  bp: 1,
});

const COPPER_VALUES = Object.freeze({
  pp: 1000,
  gp: 100,
  ep: 50,
  sp: 10,
  cp: 1,
});

function isDenominationMap(value) {
  return isPlainObject(value)
    && Object.values(value).some((amount) => Number(amount) > 0)
    && Object.values(value).every((amount) => Number.isFinite(Number(amount)));
}

function cleanDenominationMap(value, factor = 1) {
  return Object.fromEntries(Object.entries(value ?? {})
    .map(([denomination, amount]) => [denomination, truncateCurrency(Number(amount) * factor)])
    .filter(([, amount]) => Number.isFinite(amount) && amount > 0));
}

function truncateCurrency(value) {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? Math.trunc((numeric + Number.EPSILON) * 100) / 100 : 0;
}

function formatCurrencyAmount(value) {
  const truncated = truncateCurrency(value);
  return Number.isInteger(truncated) ? String(truncated) : truncated.toFixed(2);
}

function getCurrencyNamespaceConfig() {
  for (const namespace of getConfigNamespaceCandidates()) {
    const config = CONFIG?.[namespace];
    if (config?.currencies) return config;
  }

  return Object.values(CONFIG ?? {}).find((config) => (
    config
    && typeof config === 'object'
    && config.currencies
    && typeof config.currencies === 'object'
  )) ?? null;
}

export function getSystemCurrencies() {
  return getCurrencyNamespaceConfig()?.currencies ?? {};
}

export function getDefaultCurrency() {
  const config = getCurrencyNamespaceConfig();
  if (config?.defaultCurrency && config.defaultCurrency in (config.currencies ?? {})) {
    return config.defaultCurrency;
  }

  return Object.keys(config?.currencies ?? {})[0] ?? '';
}

export function getCurrencyLabel(denomination, { abbreviated = true } = {}) {
  const currency = getSystemCurrencies()[denomination];
  if (!currency) {
    const pf2eLabel = `PF2E.CurrencyAbbreviations.${denomination}`;
    return game?.i18n?.has?.(pf2eLabel) ? game.i18n.localize(pf2eLabel) : (denomination || '');
  }
  if (typeof currency === 'string') return localizeCurrencyText(currency, denomination);

  const text = abbreviated
    ? currency.abbreviation ?? currency.label ?? denomination
    : currency.label ?? currency.abbreviation ?? denomination;
  return localizeCurrencyText(text, denomination);
}

export function getCurrencyConversion(denomination) {
  const conversion = Number(getSystemCurrencies()[denomination]?.conversion);
  return Number.isFinite(conversion) && conversion > 0 ? conversion : null;
}

export function normalizePrice(price) {
  if (isDenominationMap(price)) {
    return {
      value: cleanDenominationMap(price),
      denomination: '',
      per: 1,
      source: price,
    };
  }

  if (typeof price === 'number') {
    return {
      value: truncateCurrency(price),
      denomination: getDefaultCurrency(),
      source: price,
    };
  }

  if (typeof price === 'string') {
    const value = Number(price);
    return {
      value: truncateCurrency(value),
      denomination: getDefaultCurrency(),
      source: price,
    };
  }

  if (isPlainObject(price)) {
    if (isDenominationMap(price.value)) {
      return {
        ...price,
        value: cleanDenominationMap(price.value),
        denomination: '',
        per: Math.max(1, Number(price.per ?? 1)),
        source: price,
      };
    }

    const value = Number(price.value ?? price.amount ?? 0);
    const denomination = price.denomination ?? price.currency ?? getDefaultCurrency();
    return {
      ...price,
      value: truncateCurrency(value),
      denomination,
      source: price,
    };
  }

  return {
    value: 0,
    denomination: getDefaultCurrency(),
    source: price,
  };
}

/**
 * Read an item's price across common system schemas, including SURGE's
 * scalar `system.price` plus `system.priceUnits` representation.
 * @param {object} item - Item document or plain item data
 * @returns {*}
 */
export function getItemSystemPrice(item) {
  const system = item?.system ?? item ?? {};
  const price = system.price;
  if (isPlainObject(price) || typeof price === 'number') return price;
  if (typeof price === 'string' && price.trim() !== '') {
    return {
      value: Number(price),
      denomination: system.priceUnits ?? system.priceUnit ?? system.currency,
    };
  }
  return price;
}

export function getPriceValue(price) {
  return normalizePrice(price).value;
}

export function getPriceDenomination(price) {
  return normalizePrice(price).denomination;
}

export function getComparablePriceValue(price) {
  const normalized = normalizePrice(price);
  if (isDenominationMap(normalized.value)) {
    return Object.entries(normalized.value).reduce((sum, [denomination, amount]) => {
      return sum + (Number(amount) * (COMMON_COIN_VALUES[denomination] ?? 1));
    }, 0) / Math.max(1, Number(normalized.per ?? 1));
  }

  const conversion = getCurrencyConversion(normalized.denomination);
  if (!conversion) return normalized.value;
  return normalized.value / conversion;
}

export function makeBasketPrice(price) {
  const normalized = normalizePrice(price);
  if (isDenominationMap(normalized.value)) {
    return {
      value: normalized.value,
      per: normalized.per,
    };
  }

  return {
    value: normalized.value,
    denomination: normalized.denomination,
  };
}

export function applyPriceFactor(price, factorPercent = 100) {
  const normalized = normalizePrice(price);
  const factor = Number(factorPercent) / 100;
  const multiplier = Number.isFinite(factor) ? factor : 1;

  if (isDenominationMap(normalized.value)) {
    return {
      ...normalized,
      value: cleanDenominationMap(normalized.value, multiplier),
    };
  }

  return {
    ...normalized,
    value: truncateCurrency(normalized.value * multiplier),
  };
}

export function formatPrice(price) {
  const normalized = normalizePrice(price);
  if (isDenominationMap(normalized.value)) {
    const formatted = Object.entries(normalized.value)
      .reverse()
      .map(([denomination, amount]) => `${formatCurrencyAmount(amount)} ${getCurrencyLabel(denomination)}`)
      .join(', ');
    const per = Number(normalized.per ?? 1);
    return per > 1 ? `${formatted} / ${per}` : formatted;
  }

  if (!normalized.value) return '—';

  const label = getCurrencyLabel(normalized.denomination);
  const value = truncateCurrency(normalized.value);
  const formattedValue = formatCurrencyAmount(value);
  return label ? `${formattedValue} ${label}` : formattedValue;
}

export function multiplyPrice(price, quantity = 1) {
  const normalized = normalizePrice(price);
  const factor = Math.max(0, Number(quantity ?? 0)) / Math.max(1, Number(normalized.per ?? 1));
  if (isDenominationMap(normalized.value)) {
    return {
      value: cleanDenominationMap(normalized.value, factor),
      per: 1,
    };
  }

  return {
    value: normalized.value * factor,
    denomination: normalized.denomination,
  };
}

export function sumPrices(prices) {
  const entries = (prices ?? []).map(({ price, quantity = 1 }) => {
    const normalized = normalizePrice(price);
    return {
      ...normalized,
      quantity: Math.max(0, Number(quantity ?? 0)),
      conversion: getCurrencyConversion(normalized.denomination),
    };
  }).filter((entry) => entry.value && entry.quantity);

  if (!entries.length) return { value: 0, denomination: getDefaultCurrency() };

  if (entries.every((entry) => isDenominationMap(entry.value))) {
    const value = entries.reduce((sum, entry) => {
      const multiplied = multiplyPrice(entry, entry.quantity).value;
      for (const [denomination, amount] of Object.entries(multiplied)) {
        sum[denomination] = (sum[denomination] ?? 0) + amount;
      }
      return sum;
    }, {});
    return { value, per: 1 };
  }

  const defaultCurrency = getDefaultCurrency();
  const defaultConversion = getCurrencyConversion(defaultCurrency);
  if (defaultCurrency && defaultConversion && entries.every((entry) => entry.conversion)) {
    const value = entries.reduce((sum, entry) => {
      return sum + ((entry.value * entry.quantity) / entry.conversion) * defaultConversion;
    }, 0);
    return { value, denomination: defaultCurrency };
  }

  const [firstEntry] = entries;
  if (entries.every((entry) => entry.denomination === firstEntry.denomination)) {
    return {
      value: entries.reduce((sum, entry) => sum + (entry.value * entry.quantity), 0),
      denomination: firstEntry.denomination,
    };
  }

  return entries.map((entry) => multiplyPrice(entry, entry.quantity));
}

export function formatTotalPrice(prices) {
  const total = sumPrices(prices);
  if (Array.isArray(total)) return total.map((price) => formatPrice(price)).join(', ');
  return formatPrice(total);
}

function getCurrencyEntriesWithConversions() {
  return Object.entries(getSystemCurrencies())
    .map(([denomination, config]) => [denomination, Number(config?.conversion)])
    .filter(([, conversion]) => Number.isFinite(conversion) && conversion > 0);
}

function roundCurrency(value) {
  const rounded = Math.round(Number(value) * 1000000) / 1000000;
  return Object.is(rounded, -0) ? 0 : rounded;
}

function getActorCurrency(actor) {
  const currency = actor?.system?.currency;
  return isPlainObject(currency) ? foundry.utils.deepClone(currency) : null;
}

function getCurrencyValue(currency, denomination) {
  return Number(currency?.[denomination] ?? 0);
}

function totalCurrencyInDenomination(currency, denomination) {
  const baseConversion = getCurrencyConversion(denomination);
  if (!baseConversion) return getCurrencyValue(currency, denomination);

  return Object.entries(currency ?? {}).reduce((sum, [heldDenomination, amount]) => {
    const conversion = getCurrencyConversion(heldDenomination);
    if (!conversion) return sum;
    return sum + (Number(amount) * (baseConversion / conversion));
  }, 0);
}

function deductCurrencyPart(currency, amount, denomination) {
  const requestedAmount = roundCurrency(Math.max(0, Number(amount ?? 0)));
  if (requestedAmount <= 0) return { success: true, currency, remainder: 0 };

  const baseConversion = getCurrencyConversion(denomination);
  if (!baseConversion) {
    const available = getCurrencyValue(currency, denomination);
    if (available < requestedAmount) {
      return { success: false, currency, remainder: requestedAmount - available };
    }
    currency[denomination] = roundCurrency(available - requestedAmount);
    return { success: true, currency, remainder: 0 };
  }

  // A payment such as 0.51 gp must be possible when the actor only has gp.
  // The denomination-by-denomination algorithm below cannot make change from
  // a higher-value coin when the requested denomination itself is fractional.
  // Settle conversion-backed currencies in their smallest configured unit so
  // a 4 gp purse can correctly pay 0.51 gp.
  const currenciesWithConversions = getCurrencyEntriesWithConversions();
  const smallestConversion = Math.min(...currenciesWithConversions.map(([, conversion]) => conversion));
  if (Number.isFinite(smallestConversion) && smallestConversion > 0) {
    const unitScale = 1 / smallestConversion;
    const toUnits = (value) => Math.round(Number(value) * unitScale);
    const availableUnits = currenciesWithConversions.reduce((sum, [heldDenomination]) => {
      const conversion = getCurrencyConversion(heldDenomination);
      return sum + toUnits(getCurrencyValue(currency, heldDenomination) * conversion);
    }, 0);
    const requestedUnits = toUnits(requestedAmount * baseConversion);

    if (availableUnits >= requestedUnits) {
      let remainingUnits = availableUnits - requestedUnits;
      const nextCurrency = {};
      for (const [heldDenomination, conversion] of currenciesWithConversions.sort(([, left], [, right]) => right - left)) {
        const denominationUnits = toUnits(conversion);
        const count = Math.floor(remainingUnits / denominationUnits);
        if (count > 0) {
          nextCurrency[heldDenomination] = count;
          remainingUnits -= count * denominationUnits;
        }
      }
      if (remainingUnits === 0) return { success: true, currency: nextCurrency, remainder: 0 };
    }
  }

  const currencies = getCurrencyEntriesWithConversions()
    .filter(([heldDenomination]) => heldDenomination !== denomination)
    .sort(([, left], [, right]) => right - left);
  currencies.unshift([denomination, baseConversion]);

  let passes = currencies.length;
  while (passes > 0) {
    const nextCurrency = foundry.utils.deepClone(currency);
    let remainder = requestedAmount;

    for (const [heldDenomination, conversion] of currencies) {
      nextCurrency[heldDenomination] ??= 0;
      const multiplier = conversion / baseConversion;
      const heldAmount = getCurrencyValue(nextCurrency, heldDenomination);
      const deduct = Math.min(heldAmount, Math.floor((remainder * multiplier) + 0.000001));

      remainder = roundCurrency(remainder - (deduct / multiplier));
      nextCurrency[heldDenomination] = roundCurrency(heldAmount - deduct);

      if (remainder > 0.000001 && conversion < baseConversion && nextCurrency[heldDenomination] > 0) {
        const rate = Math.floor(baseConversion / conversion);
        const breaks = Math.min(nextCurrency[heldDenomination], Math.ceil(remainder / rate));
        nextCurrency[heldDenomination] = roundCurrency(nextCurrency[heldDenomination] - breaks);
        nextCurrency[denomination] = roundCurrency(getCurrencyValue(nextCurrency, denomination) + (breaks * rate));

        const change = Math.min(getCurrencyValue(nextCurrency, denomination), remainder);
        remainder = roundCurrency(remainder - change);
        nextCurrency[denomination] = roundCurrency(getCurrencyValue(nextCurrency, denomination) - change);
      }

      if (Math.abs(remainder) <= 0.000001) {
        return { success: true, currency: nextCurrency, remainder: 0 };
      }
    }

    currencies.push(currencies.shift());
    passes -= 1;
  }

  return { success: false, currency, remainder: requestedAmount };
}

function priceParts(price) {
  if (Array.isArray(price)) {
    return price.flatMap((entry) => priceParts(entry));
  }

  const normalized = normalizePrice(price);
  if (isDenominationMap(normalized.value)) {
    return Object.entries(normalized.value)
      .map(([denomination, value]) => ({ denomination, value: Number(value) / Math.max(1, Number(normalized.per ?? 1)) }))
      .filter((entry) => entry.denomination && Number(entry.value) > 0);
  }

  return [{
    denomination: normalized.denomination,
    value: Number(normalized.value ?? 0),
  }].filter((entry) => entry.denomination && Number(entry.value) > 0);
}

function getCoinMap(price) {
  return priceParts(price).reduce((coins, { denomination, value }) => {
    coins[denomination] = roundCurrency((coins[denomination] ?? 0) + Number(value));
    return coins;
  }, {});
}

function getCopperValue(price) {
  return Object.entries(getCoinMap(price)).reduce((sum, [denomination, value]) => {
    return sum + (Number(value) * (COPPER_VALUES[denomination] ?? 0));
  }, 0);
}

function getActorInventoryCoinPaymentUpdate(actor, price) {
  const coins = getCoinMap(price);
  const costCopperValue = getCopperValue(price);
  const availableCopperValue = Number(actor?.inventory?.coins?.copperValue ?? 0);
  if (!costCopperValue) {
    return { success: true, errors: [], total: price, available: actor?.inventory?.coins ?? null, update: null, coins };
  }

  if (availableCopperValue < costCopperValue) {
    return {
      success: false,
      errors: [`${actor?.name ?? 'Actor'} cannot afford ${formatPrice(price)}. Available: ${actor?.inventory?.coins?.toString?.({ decimal: true }) ?? `${availableCopperValue} cp`}.`],
      total: price,
      available: actor?.inventory?.coins ?? null,
      update: null,
      coins,
    };
  }

  return {
    success: true,
    errors: [],
    total: price,
    available: actor?.inventory?.coins ?? null,
    update: null,
    coins,
  };
}

export function getActorCurrencyPaymentUpdate(actor, price) {
  if (actor?.inventory?.removeCoins && Number.isFinite(Number(actor?.inventory?.coins?.copperValue))) {
    return getActorInventoryCoinPaymentUpdate(actor, price);
  }

  const currency = getActorCurrency(actor);
  if (!currency) {
    return {
      success: false,
      errors: [`${actor?.name ?? 'Actor'} has no supported currency purse.`],
      total: price,
      available: null,
      update: null,
    };
  }

  let nextCurrency = currency;
  const errors = [];
  for (const part of priceParts(price)) {
    const settlement = deductCurrencyPart(nextCurrency, part.value, part.denomination);
    if (!settlement.success) {
      const available = totalCurrencyInDenomination(nextCurrency, part.denomination);
      errors.push(`${actor?.name ?? 'Actor'} cannot afford ${formatPrice(part)}. Available: ${formatPrice({
        value: roundCurrency(available),
        denomination: part.denomination,
      })}.`);
      continue;
    }
    nextCurrency = settlement.currency;
  }

  return {
    success: errors.length === 0,
    errors,
    total: price,
    available: currency,
    update: { 'system.currency': nextCurrency },
  };
}

export async function deductActorCurrency(actor, price) {
  const payment = getActorCurrencyPaymentUpdate(actor, price);
  if (!payment.success) return payment;

  if (actor?.inventory?.removeCoins && payment.coins) {
    if (Object.keys(payment.coins).length === 0) return payment;
    const success = await actor.inventory.removeCoins(payment.coins, { byValue: true });
    return success ? payment : {
      ...payment,
      success: false,
      errors: [`${actor?.name ?? 'Actor'} cannot afford ${formatPrice(price)}.`],
    };
  }

  await actor.update(payment.update);
  return payment;
}

/**
 * Compute the price a shop pays when buying an item from an actor.
 * Deterministic (no price variance) so player payouts are predictable.
 * @param {object} item - The item document (uses item.system.price)
 * @param {number} [buyPriceFactor=50] - Buy price factor percentage from shop config
 * @return {object} Normalized price the shop will pay
 */
export function getBuyPrice(item, buyPriceFactor = 50) {
  return applyPriceFactor(getItemSystemPrice(item), buyPriceFactor);
}

/**
 * Read the persisted per-item price overrides for a shop.
 * Stored as a module flag map keyed by item id:
 *   flags.foundryvtt-shop-studio.itemPrices = { [itemId]: { value, denomination?, per? } }
 * @param {object} shop - The shop actor
 * @return {object} Map of itemId -> normalized price
 */
export function getItemPriceOverrides(shop) {
  const overrides = shop?.getFlag?.(MODULE_ID, SHOP_FLAG_KEYS.itemPrices);
  return overrides && typeof overrides === 'object' && !Array.isArray(overrides) ? overrides : {};
}

/**
 * Read the persisted price override for a single item, if any.
 * @param {object} shop - The shop actor
 * @param {string} itemId - The item id
 * @return {object|null} Normalized price or null when no override exists
 */
export function getItemPriceOverride(shop, itemId) {
  const override = getItemPriceOverrides(shop)?.[itemId];
  return override ? normalizePrice(override) : null;
}

/**
 * Persist a price override for a single item on the shop actor.
 * @param {object} shop - The shop actor
 * @param {string} itemId - The item id
 * @param {object|number|string} price - A price in any shape accepted by normalizePrice
 * @return {Promise<object>} The updated overrides map
 */
export async function setItemPriceOverride(shop, itemId, price) {
  if (!shop || !itemId) return getItemPriceOverrides(shop);
  const next = { ...getItemPriceOverrides(shop) };
  next[itemId] = makeBasketPrice(price);
  await shop.setFlag?.(MODULE_ID, SHOP_FLAG_KEYS.itemPrices, next);
  return next;
}

/**
 * Remove a persisted price override for a single item on the shop actor.
 * @param {object} shop - The shop actor
 * @param {string} itemId - The item id
 * @return {Promise<object>} The updated overrides map
 */
export async function clearItemPriceOverride(shop, itemId) {
  if (!shop || !itemId) return getItemPriceOverrides(shop);
  const next = { ...getItemPriceOverrides(shop) };
  delete next[itemId];
  await shop.setFlag?.(MODULE_ID, SHOP_FLAG_KEYS.itemPrices, next);
  return next;
}

/**
 * Resolve the effective sale price for an item in a shop.
 * When per-item price overrides are enabled and an override exists for the
 * item, the override wins. Otherwise the item's own cost is used, scaled by
 * the shop's sale price factor.
 * @param {object} shop - The shop actor
 * @param {object} item - The item document (uses item.system.price)
 * @param {number} [salePriceFactor=100] - Sale price factor percentage from shop config
 * @param {boolean} [allowOverrides=true] - Whether overrides are enabled for this shop
 * @return {object} Normalized effective price
 */
export function getEffectiveItemPrice(shop, item, salePriceFactor = 100, allowOverrides = true) {
  if (allowOverrides) {
    const override = getItemPriceOverride(shop, item?.id);
    if (override) return override;
  }
  return applyPriceFactor(getItemSystemPrice(item), salePriceFactor);
}

/**
 * Credit currency to an actor (the inverse of deductActorCurrency).
 * Supports the PF2e inventory.addCoins API and the generic system.currency purse.
 * @param {object} actor - The actor to credit
 * @param {object|number|string} price - A price in any shape accepted by normalizePrice
 * @return {Promise<{success: boolean, errors: string[], total: *, coins?: object}>}
 */
export async function addActorCurrency(actor, price) {
  const coins = getCoinMap(price);
  if (!Object.keys(coins).length) {
    return { success: true, errors: [], total: price, coins };
  }

  if (actor?.inventory?.addCoins && Number.isFinite(Number(actor?.inventory?.coins?.copperValue))) {
    const success = await actor.inventory.addCoins(coins, { byValue: true });
    return success ? { success: true, errors: [], total: price, coins } : {
      success: false,
      errors: [`${actor?.name ?? 'Actor'} could not receive ${formatPrice(price)}.`],
      total: price,
      coins,
    };
  }

  const currency = getActorCurrency(actor);
  if (!currency) {
    return {
      success: false,
      errors: [`${actor?.name ?? 'Actor'} has no supported currency purse.`],
      total: price,
      coins,
    };
  }

  const nextCurrency = foundry.utils.deepClone(currency);
  for (const [denomination, amount] of Object.entries(coins)) {
    nextCurrency[denomination] = roundCurrency((Number(nextCurrency[denomination] ?? 0)) + Number(amount));
  }

  await actor.update({ 'system.currency': nextCurrency });
  return { success: true, errors: [], total: price, coins };
}

/**
 * Add a price to a denomination-map fund (e.g. shop vendor funds).
 * @param {object} funds - Denomination map (e.g. { gp: 100, sp: 50 })
 * @param {object|number|string} price - A price in any shape accepted by normalizePrice
 * @return {object} New denomination map
 */
export function addDenominationFunds(funds, price) {
  const next = { ...(funds ?? {}) };
  for (const [denomination, amount] of Object.entries(getCoinMap(price))) {
    next[denomination] = roundCurrency((Number(next[denomination] ?? 0)) + Number(amount));
  }
  return next;
}

/**
 * Subtract a price from a denomination-map fund. Returns success=false if it would go negative.
 * @param {object} funds - Denomination map (e.g. { gp: 100, sp: 50 })
 * @param {object|number|string} price - A price in any shape accepted by normalizePrice
 * @return {{success: boolean, funds: object, remainder: number}}
 */
export function subtractDenominationFunds(funds, price) {
  const coinMap = getCoinMap(price);
  const baseConversion = getCurrencyConversion(getDefaultCurrency());
  const toBase = (map) => Object.entries(map).reduce((sum, [denomination, amount]) => {
    const conversion = getCurrencyConversion(denomination);
    return sum + (conversion ? Number(amount) * (baseConversion / conversion) : Number(amount));
  }, 0);

  const available = toBase(funds ?? {});
  const requested = toBase(coinMap);
  if (requested > available + 0.000001) {
    return { success: false, funds: { ...(funds ?? {}) }, remainder: requested - available };
  }

  const next = { ...(funds ?? {}) };
  for (const [denomination, amount] of Object.entries(coinMap)) {
    next[denomination] = roundCurrency((Number(next[denomination] ?? 0)) - Number(amount));
    if (Math.abs(next[denomination]) < 0.000001) delete next[denomination];
  }
  return { success: true, funds: next, remainder: 0 };
}
