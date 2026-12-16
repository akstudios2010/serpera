import assert from 'node:assert/strict';
import test from 'node:test';
import {
  adjustClampedPercent01,
  CUSTOMIZATION_HUB_ITEMS,
  getDefaultColForRow,
  getSubpageRowCount,
  SFX_ORDER,
  stepHubIndex,
  stepLivePeekFocus,
  stepSubpageCol,
  stepSubpageRow,
  VFX_ORDER,
} from './customizationNav';
import {
  createDefaultSaveData,
  equipOwnedCosmetic,
  getWalletInventory,
  purchaseShopItem,
} from './economy';
import {
  getShopSkinsByCategory,
  getSkinsByCategory,
  type SkinCategoryId,
} from './shopCatalog';

test('CUSTOMIZATION_HUB_ITEMS has exact 5 vertical buttons ending with Back and clamps without wrapping', () => {
  assert.deepEqual(
    CUSTOMIZATION_HUB_ITEMS.map((item) => item.id),
    ['skins', 'backgrounds', 'music', 'effects', 'back'],
  );
  assert.equal(stepHubIndex(0, -1), 0);
  assert.equal(stepHubIndex(4, 1), 4);
  assert.equal(stepHubIndex(2, 1), 3);
});

test('Skins and Backgrounds subpage row/col navigation clamps vertically without jumping to top', () => {
  assert.equal(getSubpageRowCount('skins'), 3);
  assert.deepEqual(stepSubpageRow('skins', 0, 1), { row: 1, col: 0 });
  assert.deepEqual(stepSubpageRow('skins', 1, 1), { row: 2, col: 0 });
  assert.deepEqual(stepSubpageRow('skins', 2, 1), { row: 2, col: 0 });
  assert.equal(stepSubpageCol('skins', 0, 0, 1), null);
  assert.equal(stepSubpageCol('skins', 1, 0, 1), null);
  assert.equal(stepSubpageCol('skins', 2, 0, 1), 1);
  assert.equal(stepSubpageCol('skins', 2, 1, 1), 0);

  assert.equal(getSubpageRowCount('backgrounds'), 3);
  assert.deepEqual(stepSubpageRow('backgrounds', 0, -1), { row: 0, col: 0 });
  assert.equal(stepSubpageCol('backgrounds', 2, 0, -1), 1);
});

test('Music subpage covers master, volume, all 30 tracks, and Back button without bottom-to-top jump', () => {
  assert.equal(getSubpageRowCount('music'), 33);
  assert.equal(getDefaultColForRow('music', 0), 0);
  assert.equal(getDefaultColForRow('music', 2), 1);
  assert.equal(getDefaultColForRow('music', 32), 0);
  assert.equal(stepSubpageCol('music', 5, 1, -1), 0);
  assert.equal(stepSubpageCol('music', 1, 0, 1), null);
  assert.deepEqual(stepSubpageRow('music', 32, 1), { row: 32, col: 0 });
});

test('Effects subpage covers SFX master, volume, 6 SFX rows, VFX slider, 8 VFX rows, 20 Sound Effects, and Back without wrapping', () => {
  assert.equal(SFX_ORDER.length, 6);
  assert.equal(VFX_ORDER.length, 8);
  assert.equal(getSubpageRowCount('effects'), 38);
  assert.equal(getDefaultColForRow('effects', 2), 1);
  assert.equal(getDefaultColForRow('effects', 17), 1);
  assert.equal(stepSubpageCol('effects', 2, 1, -1), 0);
  assert.equal(stepSubpageCol('effects', 20, 1, -1), 0);
  assert.equal(stepSubpageCol('effects', 9, 0, 1), null);
  assert.deepEqual(stepSubpageRow('effects', 37, 1), { row: 37, col: 0 });
  assert.deepEqual(stepSubpageRow('effects', 0, -1), { row: 0, col: 0 });
});

test('Live peek focus and slider clamping behave deterministically', () => {
  assert.equal(stepLivePeekFocus(0, -1), 3);
  assert.equal(stepLivePeekFocus(3, 1), 0);
  assert.equal(adjustClampedPercent01(0.98, 5), 1);
  assert.equal(adjustClampedPercent01(0.02, -5), 0);
  assert.equal(adjustClampedPercent01(0.5, -5), 0.45);
});

test('Restored Shop shares exact 4 skin categories (normal, epic, premium, legendary), 3-row navigation, and syncs purchases to Wallet', () => {
  const categories: SkinCategoryId[] = ['normal', 'epic', 'premium', 'legendary'];
  for (const cat of categories) {
    const skins = getSkinsByCategory(cat).map((s) => s.id);
    const shopItems = getShopSkinsByCategory(cat).map((s) => s.id);
    assert.deepEqual(shopItems, skins, `Shop items and Customization skins must stay aligned for ${cat}`);
  }

  let save = { ...createDefaultSaveData(), walletBalance: 10000 };
  // Free Legendary ability snake is already owned and equips with 0 coins spent
  save = equipOwnedCosmetic(save, 'skins', 'infinite-magnet-snake').save;
  assert.equal(save.settings.selectedSkinId, 'infinite-magnet-snake');
  assert.equal(save.walletBalance, 10000);

  // Paid Legendary prestige skin purchases cleanly and syncs to Wallet
  const bought = purchaseShopItem(save, 'skins', 'solar-emperor');
  assert.equal(bought.ok, true);
  assert.equal(bought.save.walletBalance, 7000);
  save = equipOwnedCosmetic(bought.save, 'skins', 'solar-emperor').save;
  assert.equal(save.settings.selectedSkinId, 'solar-emperor');

  const inv = getWalletInventory(save);
  const ownedEntry = inv.purchasedLegendarySnakes.find(
    (s) => s.id === 'solar-emperor',
  );
  assert.ok(ownedEntry);
  assert.equal(ownedEntry.tier, 'Legendary');
  assert.equal(ownedEntry.equipped, true);
});

