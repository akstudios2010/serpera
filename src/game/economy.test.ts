import assert from 'node:assert/strict';
import test from 'node:test';
import { createInitialBotMatch } from './botEngine';
import {
  ACHIEVEMENTS_CATALOG,
  applyLiveMatchProgress,
  checkDailyRewardAvailability,
  checkSpinWheelAvailability,
  claimAchievementReward,
  claimDailyReward,
  claimRewardTransaction,
  createDefaultSaveData,
  DAILY_REWARD_AMOUNTS,
  equipOwnedCosmetic,
  getAchievementProgress,
  getRewardsOverview,
  getWalletInventory,
  getWalletMoneyStats,
  openMysteryBox,
  performSpinWheelReward,
  purchaseShopItem,
  recordMatchOutcome,
  sanitizeSaveData,
  SPIN_WHEEL_DAILY_LIMIT,
  SPIN_WHEEL_SEGMENTS,
  updateLevelConfiguration,
  validatePlayerName,
} from './economy';
import {
  applyGameplayCoinsProgress,
  collectAndOpenWorldReward,
} from './worldChests';
import {
  calculateDynamicLevelReward,
  evaluateLevelObjectiveProgress,
  getCampaignColorTier,
  getCampaignNodeCoord,
  getDynamicLevelRewardCoins,
  isMysteryBoxMilestoneLevel,
  LEVEL_REGIONS,
  MYSTERY_BOX_MILESTONE_LEVELS,
  randomizeLevelConfig,
  stepCampaignFocusIndex,
  stepHorizontalCampaignIndex,
  TOTAL_LEVELS,
} from './levels';
import { MUSIC_TRACKS } from './musicTracks';
import {
  EPIC_PRICE_TIERS,
  FREE_LEGENDARY_ABILITY_SKIN_IDS,
  getBackgroundsByShopFilter,
  getEffectsByShopFilter,
  getEquippedPowerSnakeAbility,
  getExclusiveLegendaryAbility,
  getMusicByShopFilter,
  getSettingsRowLayout,
  getShopItem,
  getShopItemsByCategory,
  getShopSkinsByCategory,
  getSkinPricing,
  getSkinsByCategory,
  hasUnlockedPremiumAbility,
  isLegendarySkin,
  isPremiumSkin,
  LEGENDARY_ABILITIES,
  LEGENDARY_PRICE_TIERS,
  LEGENDARY_SKIN_IDS,
  PREMIUM_PRICE_TIERS,
  resolveEquippedSnakeAbilities,
  STARTER_BACKGROUND_IDS,
  STARTER_MUSIC_IDS,
  STARTER_SKIN_IDS,
  STARTER_SOUND_EFFECT_IDS,
  STARTER_VISUAL_EFFECT_IDS,
} from './shopCatalog';
import { SNAKE_SKINS } from './skins';
import { SOUND_EFFECTS, SOUND_PACKS } from './soundEffects';
import { sanitizeSettings } from './storage';

test('player name validation rejects empty names and enforces character limits', () => {
  assert.equal(validatePlayerName('').valid, false);
  assert.equal(validatePlayerName('   \t ').valid, false);
  assert.equal(validatePlayerName('A'.repeat(19)).valid, false);
  const ok = validatePlayerName('  AceViper  ');
  assert.equal(ok.valid, true);
  assert.equal(ok.trimmed, 'AceViper');
});

test('100-level progression: Level 1 starts unlocked, others locked, winning unlocks next and preserves best scores', () => {
  let save = createDefaultSaveData();
  assert.equal(TOTAL_LEVELS, 100);
  assert.equal(save.levels[1].unlocked, true);
  for (let i = 2; i <= TOTAL_LEVELS; i++) {
    assert.equal(save.levels[i].unlocked, false);
    assert.equal(save.levels[i].completed, false);
  }

  // Losing Level 1 keeps Level 2 locked and awards 0 coins
  const lost = recordMatchOutcome(save, {
    won: false,
    eligible: true,
    botCount: 1,
    score: 14,
    playerHadZeroCollisions: false,
    levelNumber: 1,
  });
  save = lost.save;
  assert.equal(save.levels[1].completed, false);
  assert.equal(save.levels[1].bestScore, 14);
  assert.equal(save.levels[2].unlocked, false);
  assert.equal(save.walletBalance, 0);

  // First win on Level 1 (1 bot, slow => 10) + 50 (first-ever bonus) = 60 coins, unlocks Level 2
  const win1 = recordMatchOutcome(save, {
    won: true,
    eligible: true,
    botCount: 1,
    score: 22,
    playerHadZeroCollisions: true,
    levelNumber: 1,
  });
  save = win1.save;
  assert.equal(save.levels[1].completed, true);
  assert.equal(save.levels[1].bestScore, 22);
  assert.equal(save.levels[2].unlocked, true);
  assert.equal(win1.levelRewardResult?.levelCoinsAwarded, 10);
  assert.equal(win1.levelRewardResult?.firstVictoryBonusAwarded, 50);
  assert.equal(win1.levelRewardResult?.totalCoinsAwarded, 60);
  assert.equal(save.walletBalance, 60);
  assert.equal(save.totalCoinsEarned, 60);

  // Replaying Level 1 awards ZERO duplicate coins and retains completion/higher best score
  const replay1 = recordMatchOutcome(save, {
    won: true,
    eligible: true,
    botCount: 1,
    score: 35,
    playerHadZeroCollisions: true,
    levelNumber: 1,
  });
  save = replay1.save;
  assert.equal(replay1.levelRewardResult?.alreadyClaimedBefore, true);
  assert.equal(replay1.levelRewardResult?.totalCoinsAwarded, 0);
  assert.equal(save.walletBalance, 60);
  assert.equal(save.levels[1].bestScore, 35);

  // Winning Level 2 (default: 1 bot, slow => 10 coins, NO duplicate 50 bonus!)
  const win2 = recordMatchOutcome(save, {
    won: true,
    eligible: true,
    botCount: 1,
    score: 18,
    playerHadZeroCollisions: true,
    levelNumber: 2,
  });
  save = win2.save;
  assert.equal(win2.levelRewardResult?.levelCoinsAwarded, 10);
  assert.equal(win2.levelRewardResult?.firstVictoryBonusAwarded, 0);
  assert.equal(save.levels[3].unlocked, true);
  assert.equal(save.walletBalance, 70);
});

test('first-ever victory bonus works regardless of which level is completed first', () => {
  let save = createDefaultSaveData();
  save.levels[5].unlocked = true;
  // Level 5 default config: 2 bots, normal speed => 5 + 10 + 5 = 20 coins
  const win5 = recordMatchOutcome(save, {
    won: true,
    eligible: true,
    botCount: 2,
    score: 30,
    playerHadZeroCollisions: true,
    levelNumber: 5,
  });
  assert.equal(win5.levelRewardResult?.levelCoinsAwarded, 20);
  assert.equal(win5.levelRewardResult?.firstVictoryBonusAwarded, 50);
  assert.equal(win5.levelRewardResult?.totalCoinsAwarded, 70);
  assert.equal(win5.save.firstVictoryBonusClaimed, true);
});

test('level configurations persist independently and randomize stays within owned cosmetics', () => {
  let save = createDefaultSaveData();
  save = updateLevelConfiguration(save, 1, {
    botCount: 3,
    botDifficulty: 'hard',
    gameSpeed: 'fast',
    backgroundId: 'midnight',
    musicTrackId: 'chill-synth',
    playerSkinId: 'sunset-coral',
  });

  // Level 1 changed, Level 2 untouched!
  assert.equal(save.levels[1].config.botCount, 3);
  assert.equal(save.levels[1].config.botDifficulty, 'hard');
  assert.equal(save.levels[1].config.gameSpeed, 'fast');
  assert.equal(save.levels[1].config.backgroundId, 'midnight');
  assert.equal(save.levels[2].config.botCount, 1);
  assert.equal(save.levels[2].config.botDifficulty, 'easy');
  assert.equal(save.levels[2].config.gameSpeed, 'slow');

  // Cannot assign unowned shop skin directly to level config
  save = updateLevelConfiguration(save, 1, { playerSkinId: 'obsidian-gold' });
  assert.equal(save.levels[1].config.playerSkinId, 'sunset-coral');

  const randomized = randomizeLevelConfig(
    save.levels[1].config,
    save.ownedSkins,
    save.ownedBackgrounds,
    save.ownedMusic,
    () => 0.42,
  );
  assert.ok(save.ownedSkins.includes(randomized.playerSkinId));
  assert.ok(save.ownedBackgrounds.includes(randomized.backgroundId));
  assert.ok(save.ownedMusic.includes(randomized.musicTrackId));
});

test('daily login rewards: 305-coin cycle, manual claim, missed-day pause without reset, Day 7->1 wrap', () => {
  const sum = DAILY_REWARD_AMOUNTS.reduce((a, b) => a + b, 0);
  assert.equal(sum, 305);

  let save = createDefaultSaveData();
  // Page load check does NOT grant coins automatically
  const check1 = checkDailyRewardAvailability(save, '2026-12-01');
  assert.equal(check1.availableToday, true);
  assert.equal(check1.cycleDayToClaim, 1);
  assert.equal(check1.rewardAmount, 15);
  assert.equal(save.walletBalance, 0);

  // Manual claim Day 1
  const claim1 = claimDailyReward(save, '2026-12-01');
  assert.equal(claim1.ok, true);
  assert.equal(claim1.amountAwarded, 15);
  save = claim1.save;
  assert.equal(save.walletBalance, 15);

  // Duplicate claim same day fails cleanly
  const dup1 = claimDailyReward(save, '2026-12-01');
  assert.equal(dup1.ok, false);
  assert.equal(dup1.save.walletBalance, 15);

  // Missed 5 days -> pauses at Day 2 (NOT reset to Day 1, NO catch-up multiple claims!)
  const checkAfterGap = checkDailyRewardAvailability(save, '2026-12-07');
  assert.equal(checkAfterGap.availableToday, true);
  assert.equal(checkAfterGap.cycleDayToClaim, 2);
  assert.equal(checkAfterGap.rewardAmount, 20);

  const dates = [
    '2026-12-07',
    '2026-12-08',
    '2026-12-09',
    '2026-12-10',
    '2026-12-11',
    '2026-12-12',
  ];
  const expectedAmounts = [20, 30, 35, 45, 60, 100];
  for (let i = 0; i < dates.length; i++) {
    const res = claimDailyReward(save, dates[i]);
    assert.equal(res.ok, true);
    assert.equal(res.amountAwarded, expectedAmounts[i]);
    save = res.save;
  }
  assert.equal(save.walletBalance, 305);

  // After Day 7 claimed, Day 1 starts cleanly on next day
  const checkWrap = checkDailyRewardAvailability(save, '2026-12-13');
  assert.equal(checkWrap.availableToday, true);
  assert.equal(checkWrap.cycleDayToClaim, 1);
  assert.equal(checkWrap.rewardAmount, 15);
});

test('all 10 original achievements preserve exact catalog order, unlock automatically on real wins, require manual claim, and prevent duplicate claims', () => {
  assert.equal(ACHIEVEMENTS_CATALOG.length, 60);
  const original10 = ACHIEVEMENTS_CATALOG.slice(0, 10).map((a) => ({
    id: a.id,
    name: a.name,
    rewardCoins: a.rewardCoins,
  }));
  assert.deepEqual(original10, [
    { id: 'first-victory', name: 'First Victory', rewardCoins: 25 },
    { id: 'bot-hunter', name: 'Bot Hunter', rewardCoins: 50 },
    { id: 'champion', name: 'Champion', rewardCoins: 100 },
    { id: 'triple-threat', name: 'Triple Threat', rewardCoins: 40 },
    { id: 'level-rookie', name: 'Level Rookie', rewardCoins: 25 },
    { id: 'level-veteran', name: 'Level Veteran', rewardCoins: 75 },
    { id: 'level-master', name: 'Level Master', rewardCoins: 250 },
    { id: 'unstoppable', name: 'Unstoppable', rewardCoins: 75 },
    { id: 'perfect-victory', name: 'Perfect Victory', rewardCoins: 50 },
    { id: 'grand-champion', name: 'Grand Champion', rewardCoins: 250 },
  ]);
  let save = createDefaultSaveData();

  // Win 1st match (3 bots, perfect, Level 1) -> unlocks First Victory, Triple Threat, Level Rookie, Perfect Victory
  let res = recordMatchOutcome(save, {
    won: true,
    eligible: true,
    botCount: 3,
    score: 25,
    playerHadZeroCollisions: true,
    levelNumber: 1,
  });
  save = res.save;
  assert.ok(save.achievements['first-victory'].unlocked);
  assert.ok(save.achievements['triple-threat'].unlocked);
  assert.ok(save.achievements['level-rookie'].unlocked);
  assert.ok(save.achievements['perfect-victory'].unlocked);
  // Achievement coins NOT auto-added to wallet (only Level 1 10 + Bonus 50 = 60 in wallet)
  assert.equal(save.walletBalance, 60);
  assert.equal(save.achievements['first-victory'].claimed, false);

  // Manual claim First Victory (25 coins)
  const claimFirst = claimAchievementReward(save, 'first-victory');
  assert.equal(claimFirst.ok, true);
  assert.equal(claimFirst.amountAwarded, 25);
  save = claimFirst.save;
  assert.equal(save.walletBalance, 85);

  // Duplicate claim blocked
  assert.equal(claimAchievementReward(save, 'first-victory').ok, false);
  assert.equal(save.walletBalance, 85);

  // Win 2 more consecutive -> unlocks Unstoppable (3 streak)
  for (let i = 0; i < 2; i++) {
    res = recordMatchOutcome(save, {
      won: true,
      eligible: true,
      botCount: 2,
      score: 12,
      playerHadZeroCollisions: true,
    });
    save = res.save;
  }
  assert.ok(save.achievements.unstoppable.unlocked);

  // Loss resets streak, does NOT affect wins
  res = recordMatchOutcome(save, {
    won: false,
    eligible: true,
    botCount: 2,
    score: 5,
    playerHadZeroCollisions: false,
  });
  save = res.save;
  assert.equal(save.consecutiveBotWins, 0);

  // Complete levels 2..10 -> unlocks Bot Hunter (5), Champion (10), Level Veteran (5), Level Master (10), Grand Champion (all 10)
  for (let lvl = 2; lvl <= 10; lvl++) {
    res = recordMatchOutcome(save, {
      won: true,
      eligible: true,
      botCount: 2,
      score: 15,
      playerHadZeroCollisions: true,
      levelNumber: lvl,
    });
    save = res.save;
  }
  assert.ok(save.achievements['bot-hunter'].unlocked);
  assert.ok(save.achievements.champion.unlocked);
  assert.ok(save.achievements['level-veteran'].unlocked);
  assert.ok(save.achievements['level-master'].unlocked);
  assert.ok(save.achievements['grand-champion'].unlocked);
});

test('centralized reward transaction validator rejects mismatched amounts, unearned rewards, and duplicate keys', () => {
  let save = createDefaultSaveData();

  // Attempt to claim Level 1 before completing Level 1 -> rejected
  const premature = claimRewardTransaction(save, {
    source: 'level_completion',
    rewardId: 'level-1',
    expectedAmount: 10,
  });
  assert.equal(premature.ok, false);
  assert.equal(save.walletBalance, 0);

  // Attempt to forge inflated amount -> rejected
  save = recordMatchOutcome(save, {
    won: true,
    eligible: true,
    botCount: 1,
    score: 10,
    playerHadZeroCollisions: true,
    levelNumber: 1,
  }).save;
  const tampered = claimRewardTransaction(save, {
    source: 'achievement',
    rewardId: 'first-victory',
    expectedAmount: 9999,
  });
  assert.equal(tampered.ok, false);
  assert.equal(tampered.save.walletBalance, 60);
});

test('cosmetic shop enforces prices, prevents negative/duplicate purchases, tracks totalCoinsEarned separately, and equips free', () => {
  assert.equal(getShopItem('skins', 'cyber-cyan')?.price, 100);
  assert.equal(getShopItem('skins', 'arcade-checker')?.price, 250);
  assert.equal(getShopItem('skins', 'prism-spectrum')?.price, 500);
  assert.equal(getShopItem('skins', 'obsidian-gold')?.price, 900);
  assert.equal(getShopItem('backgrounds', 'cyber-grid')?.price, 150);
  assert.equal(getShopItem('backgrounds', 'aurora')?.price, 900);
  assert.equal(getShopItem('music', 'cyber-pulse')?.price, 200);
  assert.equal(getShopItem('music', 'electronic-rush')?.price, 450);
  assert.equal(getShopItem('sound-packs', 'futuristic-synth')?.price, 250);

  let save = createDefaultSaveData();
  // Grant legitimate coins via Level 1 & Level 5 + Achievements
  save = recordMatchOutcome(save, {
    won: true,
    eligible: true,
    botCount: 3,
    score: 20,
    playerHadZeroCollisions: true,
    levelNumber: 1,
  }).save; // +60
  save = claimAchievementReward(save, 'first-victory').save; // +25 => 85
  save = claimAchievementReward(save, 'triple-threat').save; // +40 => 125
  assert.equal(save.walletBalance, 125);
  assert.equal(save.totalCoinsEarned, 125);

  // Insufficient funds (250 skin with 125 balance)
  const failBuy = purchaseShopItem(save, 'skins', 'arcade-checker');
  assert.equal(failBuy.ok, false);
  assert.equal(failBuy.insufficientFunds, true);
  assert.equal(failBuy.requiredCoins, 250);
  assert.equal(failBuy.currentBalance, 125);
  assert.equal(failBuy.save.walletBalance, 125);

  // Valid purchase (100 coin skin) deducts wallet but keeps totalCoinsEarned unchanged!
  const buy = purchaseShopItem(save, 'skins', 'cyber-cyan');
  assert.equal(buy.ok, true);
  save = buy.save;
  assert.equal(save.walletBalance, 25);
  assert.equal(save.totalCoinsEarned, 125);
  assert.ok(save.ownedSkins.includes('cyber-cyan'));

  // Duplicate purchase blocked
  const dupBuy = purchaseShopItem(save, 'skins', 'cyber-cyan');
  assert.equal(dupBuy.ok, false);

  // Equipping owned item costs 0 coins
  const equipRes = equipOwnedCosmetic(save, 'skins', 'cyber-cyan');
  assert.equal(equipRes.ok, true);
  assert.equal(equipRes.save.settings.selectedSkinId, 'cyber-cyan');
  assert.equal(equipRes.save.walletBalance, 25);

  // Equipping unowned item blocked
  const badEquip = equipOwnedCosmetic(save, 'skins', 'obsidian-gold');
  assert.equal(badEquip.ok, false);

  // Rewards overview counts accurately
  const overview = getRewardsOverview(save, '2026-12-01');
  assert.equal(overview.hasNotification, true); // daily + level-rookie + perfect-victory unclaimed
  assert.equal(overview.walletBalance, 25);
  assert.equal(overview.totalCoinsEarned, 125);
});

test('save sanitization migrates legacy equipped skin/bg/music cleanly and handles corrupted data safely', () => {
  const legacySettings = sanitizeSettings({
    selectedSkinId: 'obsidian-gold',
    selectedBackgroundId: 'aurora',
    selectedMusicTrackId: 'electronic-rush',
  });
  const migrated = createDefaultSaveData(legacySettings, 99);
  assert.equal(migrated.highScore, 99);
  assert.ok(migrated.ownedSkins.includes('obsidian-gold'));
  assert.ok(migrated.ownedBackgrounds.includes('aurora'));
  assert.ok(migrated.ownedMusic.includes('electronic-rush'));
  for (const starter of STARTER_SKIN_IDS) assert.ok(migrated.ownedSkins.includes(starter));
  for (const starterBg of STARTER_BACKGROUND_IDS) assert.ok(migrated.ownedBackgrounds.includes(starterBg));
  for (const starterMusic of STARTER_MUSIC_IDS) assert.ok(migrated.ownedMusic.includes(starterMusic));

  // Corrupted save payload falls back safely
  const corrupted = sanitizeSaveData({ walletBalance: -500, levels: 'bad', achievements: null });
  assert.equal(corrupted.walletBalance, 0);
  assert.equal(corrupted.levels[1].unlocked, true);
  assert.equal(corrupted.levels[2].unlocked, false);
});

test('20 distinct sound effects and 4 sound packs catalog & bot difficulty match creation', () => {
  assert.equal(SOUND_EFFECTS.length, 20);
  assert.equal(new Set(SOUND_EFFECTS.map((s) => s.id)).size, 20);
  assert.equal(new Set(SOUND_EFFECTS.map((s) => s.name)).size, 20);
  assert.equal(SOUND_PACKS.length, 4);

  const hardMatch = createInitialBotMatch(
    24,
    18,
    3,
    () => 0.4,
    'fast',
    'cobalt-classic',
    'hard',
    'Alex',
  );
  assert.equal(hardMatch.botDifficulty, 'hard');
  assert.equal(hardMatch.snakes[0].name, 'Alex');
  assert.equal(hardMatch.snakes.length, 4);
});

test('achievements #11-#60 have exact definitions, coin rewards, and unique IDs', () => {
  assert.equal(ACHIEVEMENTS_CATALOG.length, 60);
  assert.equal(new Set(ACHIEVEMENTS_CATALOG.map((a) => a.id)).size, 60);

  const expectedNew30: Array<[string, string, number]> = [
    ['double-hunter', 'Double Hunter', 75],
    ['food-frenzy', 'Food Frenzy', 50],
    ['snake-builder', 'Snake Builder', 75],
    ['speed-winner', 'Speed Winner', 100],
    ['survivor', 'Survivor', 100],
    ['score-chaser', 'Score Chaser', 100],
    ['five-time-champion', 'Five-Time Champion', 150],
    ['revenge-hunter', 'Revenge Hunter', 100],
    ['triple-elimination', 'Triple Elimination', 150],
    ['flawless-victory', 'Perfect Victory', 125],
    ['snake-giant', 'Snake Giant', 150],
    ['ten-time-champion', 'Ten-Time Champion', 250],
    ['crowd-slayer', 'Crowd Slayer', 200],
    ['food-master', 'Food Master', 100],
    ['last-survivor', 'Last Survivor', 200],
    ['score-monster', 'Score Monster', 200],
    ['win-streak', 'Win Streak', 250],
    ['elimination-collector', 'Elimination Collector', 200],
    ['marathon', 'Marathon', 250],
    ['top-player', 'Top Player', 250],
    ['snake-titan', 'Snake Titan', 300],
    ['assassin', 'Assassin', 350],
    ['twenty-five-wins', 'Twenty-Five Wins', 500],
    ['unstoppable-streak', 'Unstoppable Streak', 500],
    ['score-legend', 'Score Legend', 500],
    ['hunter-legend', 'Hunter Legend', 400],
    ['survival-legend', 'Survival Legend', 350],
    ['snake-overlord', 'Snake Overlord', 500],
    ['fifty-time-champion', 'Fifty-Time Champion', 750],
    ['multiplayer-master', 'Multiplayer Master', 1000],
  ];

  const actualNew30 = ACHIEVEMENTS_CATALOG.slice(10, 40).map((a) => [
    a.id,
    a.name,
    a.rewardCoins,
  ]);
  assert.deepEqual(actualNew30, expectedNew30);

  const hard20 = ACHIEVEMENTS_CATALOG.slice(40);
  assert.equal(hard20.length, 20);
  for (const h of hard20) {
    assert.equal(h.rewardCoins, 200, `Hard achievement ${h.id} must reward 200 coins`);
  }
});

test('achievements #11-#40 track single-match milestones, lifetime totals, match resets, and manual claims accurately', () => {
  let save = createDefaultSaveData();

  // Partial progress in a match that ends without unlocking match-scoped achievements resets cleanly outside match
  let live = applyLiveMatchProgress(save, {
    foodsDelta: 15,
    playerEliminatedVictimIds: ['bot-1'],
    liveMatch: {
      eliminations: 1,
      foodsEaten: 15,
      maxSegments: 19,
      survivalMs: 120_000,
      score: 120,
    },
  });
  save = live.save;
  assert.equal(save.achievements['double-hunter'].unlocked, false);
  assert.equal(save.achievements['food-frenzy'].unlocked, false);
  assert.equal(save.achievements['snake-builder'].unlocked, false);
  assert.equal(save.totalMultiplayerFoods, 15);
  assert.equal(save.totalMultiplayerEliminations, 1);

  // Outside a match (no liveMatch arg), uncompleted match-scoped progress resets to 0 while lifetime totals persist
  assert.equal(getAchievementProgress(save, 'food-frenzy').current, 0);
  assert.equal(getAchievementProgress(save, 'food-master').current, 15);
  assert.equal(getAchievementProgress(save, 'elimination-collector').current, 1);

  // Big single-match push unlocks single-match foods, segments, kills, score, and survival achievements
  live = applyLiveMatchProgress(save, {
    foodsDelta: 30,
    playerEliminatedVictimIds: [
      'bot-1',
      'bot-2',
      'bot-3',
      'bot-4',
      'bot-5',
      'bot-6',
      'bot-7',
      'bot-8',
      'bot-9',
      'bot-10',
    ],
    liveMatch: {
      eliminations: 10,
      foodsEaten: 30,
      maxSegments: 100,
      survivalMs: 900_000,
      score: 2500,
    },
  });
  save = live.save;

  for (const id of [
    'double-hunter',
    'food-frenzy',
    'snake-builder',
    'survivor',
    'score-chaser',
    'triple-elimination',
    'snake-giant',
    'crowd-slayer',
    'score-monster',
    'marathon',
    'snake-titan',
    'assassin',
    'score-legend',
    'survival-legend',
    'snake-overlord',
  ] as const) {
    assert.equal(save.achievements[id].unlocked, true, `Expected ${id} unlocked`);
    assert.equal(save.achievements[id].claimed, false);
  }
  assert.equal(save.walletBalance, 0); // Coins only added upon manual claim

  // Claim Assassin (350 coins) and Score Legend (500 coins) cleanly
  const claimAssassin = claimAchievementReward(save, 'assassin');
  assert.equal(claimAssassin.ok, true);
  assert.equal(claimAssassin.amountAwarded, 350);
  save = claimAssassin.save;
  assert.equal(claimAchievementReward(save, 'assassin').ok, false); // No duplicate claim

  const claimLegend = claimAchievementReward(save, 'score-legend');
  assert.equal(claimLegend.ok, true);
  assert.equal(claimLegend.amountAwarded, 500);
  save = claimLegend.save;
  assert.equal(save.walletBalance, 850);

  // Reach lifetime foods (100) and lifetime eliminations (25 -> 50 -> 100) across matches
  live = applyLiveMatchProgress(save, {
    foodsDelta: 55, // 15 + 30 + 55 = 100
    playerEliminatedVictimIds: Array.from({ length: 89 }, (_, i) => `bot-${(i % 10) + 1}`), // 1 + 10 + 89 = 100
    liveMatch: {
      eliminations: 1,
      foodsEaten: 5,
      maxSegments: 10,
      survivalMs: 30_000,
      score: 60,
    },
  });
  save = live.save;
  assert.equal(save.achievements['food-master'].unlocked, true);
  assert.equal(save.achievements['elimination-collector'].unlocked, true);
  assert.equal(save.achievements['hunter-legend'].unlocked, true);
  assert.equal(save.achievements['multiplayer-master'].unlocked, true);
});

test('achievements: speed-winner, last-survivor, flawless-victory, revenge-hunter, streaks, and 50-win tiers', () => {
  let save = createDefaultSaveData();

  // Loss in <3 mins does NOT unlock speed-winner or last-survivor; records nemesis bot-4
  let liveLoss = applyLiveMatchProgress(save, {
    eliminatedPlayerByOpponentId: 'bot-4',
    liveMatch: {
      eliminations: 0,
      foodsEaten: 3,
      maxSegments: 6,
      survivalMs: 45_000,
      score: 3,
    },
  });
  save = liveLoss.save;
  assert.ok(save.nemesisOpponentIds.includes('bot-4'));
  assert.equal(save.achievements['revenge-hunter'].unlocked, false);

  save = recordMatchOutcome(save, {
    won: false,
    eligible: true,
    botCount: 5,
    score: 3,
    playerHadZeroCollisions: false,
    matchDurationMs: 45_000,
  }).save;
  assert.equal(save.achievements['speed-winner'].unlocked, false);
  assert.equal(save.achievements['last-survivor'].unlocked, false);

  // Match 2: eliminating bot-4 unlocks revenge-hunter immediately!
  const revengeStep = applyLiveMatchProgress(save, {
    playerEliminatedVictimIds: ['bot-4'],
    liveMatch: {
      eliminations: 1,
      foodsEaten: 1,
      maxSegments: 5,
      survivalMs: 25_000,
      score: 10,
    },
  });
  save = revengeStep.save;
  assert.equal(save.achievements['revenge-hunter'].unlocked, true);
  assert.ok(revengeStep.newlyUnlockedAchievements.includes('revenge-hunter'));

  // Winning 5-bot match in >= 180,000ms unlocks last-survivor & flawless-victory, NOT speed-winner
  const slowWin = recordMatchOutcome(save, {
    won: true,
    eligible: true,
    botCount: 5,
    score: 40,
    playerHadZeroCollisions: true,
    matchDurationMs: 185_000,
  });
  save = slowWin.save;
  assert.equal(save.achievements['last-survivor'].unlocked, true);
  assert.equal(save.achievements['flawless-victory'].unlocked, true);
  assert.equal(save.achievements['speed-winner'].unlocked, false);

  // Winning in < 180,000ms unlocks speed-winner; 3 wins consecutive -> win-streak; 5 wins -> five-time-champion & unstoppable-streak
  for (let i = 0; i < 4; i++) {
    save = recordMatchOutcome(save, {
      won: true,
      eligible: true,
      botCount: 2,
      score: 20,
      playerHadZeroCollisions: true,
      matchDurationMs: 90_000,
    }).save;
  }
  assert.equal(save.achievements['speed-winner'].unlocked, true);
  assert.equal(save.achievements['win-streak'].unlocked, true);
  assert.equal(save.achievements['five-time-champion'].unlocked, true);
  assert.equal(save.achievements['unstoppable-streak'].unlocked, true);

  // Reach 10, 25, 50 wins
  for (let i = 0; i < 5; i++) {
    save = recordMatchOutcome(save, {
      won: true,
      eligible: true,
      botCount: 1,
      score: 10,
      playerHadZeroCollisions: true,
      matchDurationMs: 60_000,
    }).save;
  }
  assert.equal(save.achievements['ten-time-champion'].unlocked, true);
  assert.equal(save.achievements['top-player'].unlocked, true);

  for (let i = 0; i < 15; i++) {
    save = recordMatchOutcome(save, {
      won: true,
      eligible: true,
      botCount: 1,
      score: 10,
      playerHadZeroCollisions: true,
    }).save;
  }
  assert.equal(save.achievements['twenty-five-wins'].unlocked, true);
  assert.equal(save.achievements['fifty-time-champion'].unlocked, false);

  for (let i = 0; i < 25; i++) {
    save = recordMatchOutcome(save, {
      won: true,
      eligible: true,
      botCount: 1,
      score: 10,
      playerHadZeroCollisions: true,
    }).save;
  }
  assert.equal(save.achievements['fifty-time-champion'].unlocked, true);
});

test('save sanitization migrates legacy v2 saves with existing 10 achievements and balances intact', () => {
  const legacyV2Payload = {
    version: 2,
    playerName: 'RetroAce',
    highScore: 240,
    walletBalance: 375,
    totalCoinsEarned: 525,
    eligibleBotWins: 7,
    consecutiveBotWins: 2,
    tripleThreatWon: true,
    perfectVictoryWon: true,
    achievements: {
      'first-victory': {
        id: 'first-victory',
        unlocked: true,
        claimed: true,
        unlockedAt: 1000,
        claimedAt: 2000,
      },
      'bot-hunter': {
        id: 'bot-hunter',
        unlocked: true,
        claimed: false,
        unlockedAt: 3000,
        claimedAt: null,
      },
    },
  };

  const migrated = sanitizeSaveData(legacyV2Payload);
  assert.equal(migrated.playerName, 'RetroAce');
  assert.equal(migrated.walletBalance, 375);
  assert.equal(migrated.totalCoinsEarned, 525);
  assert.equal(migrated.eligibleBotWins, 7);
  assert.equal(migrated.firstPlaceFinishes, 7);
  assert.equal(migrated.achievements['first-victory'].claimed, true);
  assert.equal(migrated.achievements['bot-hunter'].unlocked, true);
  assert.equal(migrated.achievements['bot-hunter'].claimed, false);
  // Retroactive lifetime wins also unlock 5-Time Champion cleanly!
  assert.equal(migrated.achievements['five-time-champion'].unlocked, true);
  assert.equal(migrated.achievements['ten-time-champion'].unlocked, false);
});

test('10 Campaign Regions partition all 100 levels and dynamic level rewards scale 10..40 across 1..5 bots & speed', () => {
  assert.equal(LEVEL_REGIONS.length, 10);
  const covered = LEVEL_REGIONS.flatMap((r) => r.levels);
  assert.equal(covered.length, 100);
  assert.deepEqual(
    covered,
    Array.from({ length: 100 }, (_, i) => i + 1),
  );

  // Exact reward matrix check: 5 + botCount * 5 + (slow=0, normal=5, fast=10)
  assert.equal(calculateDynamicLevelReward(1, 'slow'), 10);
  assert.equal(calculateDynamicLevelReward(1, 'normal'), 15);
  assert.equal(calculateDynamicLevelReward(1, 'fast'), 20);
  assert.equal(calculateDynamicLevelReward(3, 'normal'), 25);
  assert.equal(calculateDynamicLevelReward(5, 'slow'), 30);
  assert.equal(calculateDynamicLevelReward(5, 'normal'), 35);
  assert.equal(calculateDynamicLevelReward(5, 'fast'), 40);

  let save = createDefaultSaveData();
  const baseL1 = getDynamicLevelRewardCoins(1, save.levels[1].config);
  assert.equal(baseL1, 10);

  // Raising bots 1->5 and speed slow->fast yields 40 coins on Level 1
  save = updateLevelConfiguration(save, 1, {
    botCount: 5,
    botDifficulty: 'hard',
    gameSpeed: 'fast',
  });
  const boostedL1 = getDynamicLevelRewardCoins(1, save.levels[1].config);
  assert.equal(boostedL1, 40);

  const res = recordMatchOutcome(save, {
    won: true,
    eligible: true,
    botCount: 5,
    score: 40,
    playerHadZeroCollisions: true,
    levelNumber: 1,
  });
  assert.equal(res.levelRewardResult?.levelCoinsAwarded, 40);
  assert.equal(res.levelRewardResult?.firstVictoryBonusAwarded, 50);
  assert.equal(res.levelRewardResult?.totalCoinsAwarded, 90);
  assert.equal(res.save.walletBalance, 90);
});

test('83 skins, 30 music tracks, and all 3 permanent premium abilities unlock via Shop without auto-equip', () => {
  assert.equal(SNAKE_SKINS.length, 83);
  assert.equal(new Set(SNAKE_SKINS.map((s) => s.id)).size, 83);
  assert.equal(MUSIC_TRACKS.length, 30);
  assert.equal(new Set(MUSIC_TRACKS.map((t) => t.id)).size, 30);

  let save = createDefaultSaveData();
  assert.equal(hasUnlockedPremiumAbility(save.ownedSkins, 'infinite-magnet'), false);
  assert.equal(hasUnlockedPremiumAbility(save.ownedSkins, 'eternal-shield'), false);
  assert.equal(hasUnlockedPremiumAbility(save.ownedSkins, 'double-bites'), false);

  save = { ...save, walletBalance: 15000 };
  const initialSkin = save.settings.selectedSkinId;

  // Buy Magna Vortex (Infinite Magnet) -> unlocked permanently, NOT auto-equipped
  const buyMag = purchaseShopItem(save, 'skins', 'magna-vortex');
  assert.equal(buyMag.ok, true);
  save = buyMag.save;
  assert.equal(save.settings.selectedSkinId, initialSkin);
  assert.equal(save.settings.infiniteMagnetEnabled, true);
  assert.equal(hasUnlockedPremiumAbility(save.ownedSkins, 'infinite-magnet'), true);

  // Buy Aegis Bastion (Eternal Shield)
  const buyShield = purchaseShopItem(save, 'skins', 'aegis-bastion');
  assert.equal(buyShield.ok, true);
  save = buyShield.save;
  assert.equal(save.settings.eternalShieldEnabled, false);
  assert.equal(hasUnlockedPremiumAbility(save.ownedSkins, 'eternal-shield'), true);

  // Buy Twin-Fang Sovereign (Double Bites)
  const buyDouble = purchaseShopItem(save, 'skins', 'twin-fang-sovereign');
  assert.equal(buyDouble.ok, true);
  save = buyDouble.save;
  assert.equal(save.settings.doubleBitesEnabled, false);
  assert.equal(hasUnlockedPremiumAbility(save.ownedSkins, 'double-bites'), true);

  // Legacy skin unlocks still grant Infinite Magnet / Double Bites
  const legacySave = {
    ...createDefaultSaveData(),
    ownedSkins: ['cobalt-classic', 'obsidian-gold', 'aurora-shift'],
  };
  assert.equal(hasUnlockedPremiumAbility(legacySave.ownedSkins, 'infinite-magnet'), true);
  assert.equal(hasUnlockedPremiumAbility(legacySave.ownedSkins, 'double-bites'), true);

  const sanitized = sanitizeSettings({
    infiniteMagnetEnabled: true,
    eternalShieldEnabled: true,
    doubleBitesEnabled: true,
  });
  assert.equal(sanitized.infiniteMagnetEnabled, true);
  assert.equal(sanitized.eternalShieldEnabled, true);
  assert.equal(sanitized.doubleBitesEnabled, true);
});

test('Daily Spin the Wheel enforces 1/day limit, grants coins/cosmetics, falls back to coins if owned, and resets next day', () => {
  assert.equal(SPIN_WHEEL_DAILY_LIMIT, 1);
  assert.equal(SPIN_WHEEL_SEGMENTS.length, 8);

  let save = createDefaultSaveData();
  const avail1 = checkSpinWheelAvailability(save, '2026-12-01');
  assert.equal(avail1.canSpinToday, true);
  assert.equal(avail1.spinsRemainingToday, 1);

  // Spin a coin reward segment
  const coinSeg = SPIN_WHEEL_SEGMENTS.find((s) => s.rewardType === 'coins')!;
  const spin1 = performSpinWheelReward(save, coinSeg.id, '2026-12-01');
  assert.equal(spin1.ok, true);
  assert.equal(spin1.coinsAwarded, coinSeg.coinAmount);
  save = spin1.save;
  assert.equal(save.walletBalance, coinSeg.coinAmount);

  // Same day second spin blocked!
  const availAfter = checkSpinWheelAvailability(save, '2026-12-01');
  assert.equal(availAfter.canSpinToday, false);
  assert.equal(availAfter.spinsRemainingToday, 0);
  const blocked = performSpinWheelReward(save, coinSeg.id, '2026-12-01');
  assert.equal(blocked.ok, false);

  // Next day resets daily spin allowance and handles duplicate skin fallback cleanly
  const skinSeg = SPIN_WHEEL_SEGMENTS.find((s) => s.rewardType === 'skin')!;
  const spinDay2 = performSpinWheelReward(save, skinSeg.id, '2026-12-02');
  assert.equal(spinDay2.ok, true);
  assert.equal(spinDay2.unlockedCategory, 'skin');
  save = spinDay2.save;
  assert.ok(save.ownedSkins.includes(skinSeg.skinId!));

  const balBeforeFallback = save.walletBalance;
  const spinDay3 = performSpinWheelReward(save, skinSeg.id, '2026-12-03');
  assert.equal(spinDay3.ok, true);
  assert.equal(spinDay3.alreadyOwnedFallback, true);
  assert.equal(spinDay3.coinsAwarded, skinSeg.duplicateCoinFallback ?? 100);
  assert.equal(spinDay3.save.walletBalance, balBeforeFallback + (skinSeg.duplicateCoinFallback ?? 100));
});

test('Level objectives evaluator tracks eliminate, foods, length, survive, score, and hard achievements #41-#60', () => {
  const prog14 = evaluateLevelObjectiveProgress({
    levelNumber: 14, // 14 % 6 === 2 -> eat_foods
    botCount: 2,
    botsEliminated: 0,
    foodsEaten: 10,
    score: 12,
    maxLength: 10,
    elapsedMs: 25_000,
    ratsCaught: 0,
    allBotsEliminated: false,
  });
  assert.equal(prog14.objective.type, 'eat_foods');
  assert.equal(prog14.completed, false);
  const prog14Done = evaluateLevelObjectiveProgress({
    levelNumber: 14,
    botCount: 2,
    botsEliminated: 0,
    foodsEaten: prog14.target,
    score: 20,
    maxLength: 15,
    elapsedMs: 30_000,
    ratsCaught: 0,
    allBotsEliminated: false,
  });
  assert.equal(prog14Done.completed, true);

  // Hard achievements #41..#60 unlock cleanly via live stats & wins
  let save = createDefaultSaveData();
  const liveHard = applyLiveMatchProgress(save, {
    foodsDelta: 500,
    ratsCaughtDelta: 10,
    playerEliminatedVictimIds: Array.from({ length: 200 }, (_, i) => `bot-${i}`),
    liveMatch: {
      eliminations: 10,
      foodsEaten: 40,
      maxSegments: 150,
      survivalMs: 1_500_000,
      score: 5000,
    },
  });
  save = liveHard.save;
  for (const id of [
    'double-marathon',
    'immortal-coil',
    'grand-collector',
    'apex-predator',
    'rat-tracker',
    'rat-exterminator',
    'high-roller',
    'titanic-length',
    'leviathan-coil',
  ] as const) {
    assert.equal(save.achievements[id].unlocked, true, `Expected hard achievement ${id}`);
  }
});

test('Campaign Map color progression switches Red -> Green -> Blue -> Purple -> Orange every 10 levels', () => {
  for (let lvl = 1; lvl <= 10; lvl++) {
    assert.equal(getCampaignColorTier(lvl).id, 'red');
  }
  for (let lvl = 11; lvl <= 20; lvl++) {
    assert.equal(getCampaignColorTier(lvl).id, 'green');
  }
  for (let lvl = 21; lvl <= 30; lvl++) {
    assert.equal(getCampaignColorTier(lvl).id, 'blue');
  }
  for (let lvl = 31; lvl <= 40; lvl++) {
    assert.equal(getCampaignColorTier(lvl).id, 'purple');
  }
  for (let lvl = 41; lvl <= 50; lvl++) {
    assert.equal(getCampaignColorTier(lvl).id, 'orange');
  }

  // Zigzag coordinates: Row 0 L->R (1..5), Row 1 R->L (6..10) so 5 aligns directly above 6, and 10 above 11
  const c1 = getCampaignNodeCoord(1);
  const c5 = getCampaignNodeCoord(5);
  const c6 = getCampaignNodeCoord(6);
  const c10 = getCampaignNodeCoord(10);
  const c11 = getCampaignNodeCoord(11);
  assert.equal(c1.row, 0);
  assert.equal(c1.col, 0);
  assert.equal(c5.row, 0);
  assert.equal(c5.col, 4);
  assert.equal(c6.row, 1);
  assert.equal(c6.col, 4);
  assert.equal(c10.row, 1);
  assert.equal(c10.col, 0);
  assert.equal(c11.row, 2);
  assert.equal(c11.col, 0);

  // Spatial zigzag keyboard navigation
  assert.equal(stepCampaignFocusIndex(4, 'down'), 5); // Level 5 -> Level 6 directly below
  assert.equal(stepCampaignFocusIndex(5, 'left'), 6); // Level 6 -> Level 7 visually left
  assert.equal(stepCampaignFocusIndex(5, 'up'), 4); // Level 6 -> Level 5 directly above
  assert.equal(stepCampaignFocusIndex(9, 'down'), 10); // Level 10 -> Level 11 directly below
  assert.equal(stepCampaignFocusIndex(0, 'up'), TOTAL_LEVELS); // Top row Up -> Back button

  // Horizontal-only sequential campaign navigation (clamped 0..49)
  assert.equal(stepHorizontalCampaignIndex(0, 'left'), 0);
  assert.equal(stepHorizontalCampaignIndex(0, 'right'), 1);
  assert.equal(stepHorizontalCampaignIndex(4, 'right'), 5);
  assert.equal(stepHorizontalCampaignIndex(5, 'right'), 6);
  assert.equal(stepHorizontalCampaignIndex(5, 'left'), 4);
  assert.equal(stepHorizontalCampaignIndex(TOTAL_LEVELS - 1, 'right'), TOTAL_LEVELS - 1);
  assert.equal(stepHorizontalCampaignIndex(TOTAL_LEVELS, 'right'), 0);
});

test('Snake Skins partition cleanly into Normal, Epic (no 3000-coin skins), Premium (2000), and Legendary (3000-6000) with 3 exclusive snakes', () => {
  const normal = getSkinsByCategory('normal');
  const epic = getSkinsByCategory('epic');
  const premium = getSkinsByCategory('premium');
  const legendary = getSkinsByCategory('legendary');

  assert.equal(
    normal.length + epic.length + premium.length + legendary.length,
    SNAKE_SKINS.length,
  );
  assert.ok(normal.length > 0);
  assert.ok(epic.length > 0);
  assert.equal(premium.length, 3);
  assert.equal(legendary.length, LEGENDARY_SKIN_IDS.length);

  const allCategorizedIds = [
    ...normal.map((s) => s.id),
    ...epic.map((s) => s.id),
    ...premium.map((s) => s.id),
    ...legendary.map((s) => s.id),
  ];
  assert.equal(new Set(allCategorizedIds).size, SNAKE_SKINS.length);

  for (const skin of normal) {
    const pricing = getSkinPricing(skin.id);
    assert.ok(pricing.price >= 0 && pricing.price <= 999, `Normal skin ${skin.id} price ${pricing.price} out of range`);
    assert.equal(isPremiumSkin(skin.id), false);
    assert.equal(isLegendarySkin(skin.id), false);
  }

  for (const skin of epic) {
    const pricing = getSkinPricing(skin.id);
    assert.ok(
      (EPIC_PRICE_TIERS as readonly number[]).includes(pricing.price),
      `Epic skin ${skin.id} price ${pricing.price} must be in EPIC_PRICE_TIERS`,
    );
    assert.notEqual(pricing.price, 3000, `Epic must not retain 3,000-coin skin ${skin.id}`);
    assert.equal(isPremiumSkin(skin.id), false);
    assert.equal(isLegendarySkin(skin.id), false);
  }

  for (const skin of premium) {
    const pricing = getSkinPricing(skin.id);
    assert.ok(
      (PREMIUM_PRICE_TIERS as readonly number[]).includes(pricing.price),
      `Premium skin ${skin.id} price ${pricing.price} must be in PREMIUM_PRICE_TIERS`,
    );
    assert.equal(isPremiumSkin(skin.id), true);
    assert.equal(isLegendarySkin(skin.id), false);
  }

  for (const skin of legendary) {
    const pricing = getSkinPricing(skin.id);
    if ((FREE_LEGENDARY_ABILITY_SKIN_IDS as readonly string[]).includes(skin.id)) {
      assert.equal(pricing.price, 0, `Free Legendary ability snake ${skin.id} must have price 0`);
    } else {
      assert.ok(
        (LEGENDARY_PRICE_TIERS as readonly number[]).includes(pricing.price),
        `Legendary skin ${skin.id} price ${pricing.price} must be in LEGENDARY_PRICE_TIERS`,
      );
    }
    assert.equal(isLegendarySkin(skin.id), true);
    assert.equal(isPremiumSkin(skin.id), false);
  }

  // Exact free prices (0 coins) & exclusive abilities for the 3 Legendary ability snakes
  assert.equal(LEGENDARY_ABILITIES.length, 3);
  assert.equal(getSkinPricing('infinite-magnet-snake').price, 0);
  assert.equal(getExclusiveLegendaryAbility('infinite-magnet-snake')?.id, 'infinite-magnet');
  assert.equal(getSkinPricing('infinite-shield-snake').price, 0);
  assert.equal(getExclusiveLegendaryAbility('infinite-shield-snake')?.id, 'infinite-shield');
  assert.equal(getSkinPricing('triple-fruit-snake').price, 0);
  assert.equal(getExclusiveLegendaryAbility('triple-fruit-snake')?.id, 'triple-fruit');

  // All 3 free Legendary ability snakes are owned on default save with 0 coins and equippable immediately
  const starterSave = createDefaultSaveData();
  for (const freeLegId of FREE_LEGENDARY_ABILITY_SKIN_IDS) {
    assert.ok(starterSave.ownedSkins.includes(freeLegId));
    const equipRes = equipOwnedCosmetic(starterSave, 'skins', freeLegId);
    assert.equal(equipRes.ok, true);
    assert.equal(equipRes.save.settings.selectedSkinId, freeLegId);
    assert.equal(equipRes.save.walletBalance, 0);
  }

  // Former 3,000-coin Epic skins now live in Legendary (3,000-5,000 tiers)
  for (const movedId of ['solar-emperor', 'chrono-spectra', 'astral-dragon', 'magna-vortex', 'aegis-bastion', 'twin-fang-sovereign', 'imperial-infinity']) {
    assert.equal(isLegendarySkin(movedId), true);
    assert.equal(epic.some((s) => s.id === movedId), false);
  }

  // Owning an Epic skin does NOT grant the 3 Premium special abilities
  const epicOnlyOwned = [...STARTER_SKIN_IDS, epic[0].id];
  assert.equal(hasUnlockedPremiumAbility(epicOnlyOwned, 'infinite-magnet'), false);
  assert.equal(hasUnlockedPremiumAbility(epicOnlyOwned, 'eternal-shield'), false);
  assert.equal(hasUnlockedPremiumAbility(epicOnlyOwned, 'double-bites'), false);

  // Owning ANY paid Premium or paid Legendary skin grants all 3 toggleable Settings abilities
  const singlePremiumOwned = [...STARTER_SKIN_IDS, premium[0].id];
  assert.equal(hasUnlockedPremiumAbility(singlePremiumOwned, 'infinite-magnet'), true);
  assert.equal(hasUnlockedPremiumAbility(singlePremiumOwned, 'eternal-shield'), true);
  assert.equal(hasUnlockedPremiumAbility(singlePremiumOwned, 'double-bites'), true);

  // Buying a paid Legendary skin preserves existing coins and previously owned skins
  let save = {
    ...createDefaultSaveData(),
    walletBalance: 10000,
    ownedSkins: [...STARTER_SKIN_IDS, ...FREE_LEGENDARY_ABILITY_SKIN_IDS, 'solar-emperor'],
  };
  const buyMagna = purchaseShopItem(save, 'skins', 'magna-vortex');
  assert.equal(buyMagna.ok, true);
  assert.equal(buyMagna.save.walletBalance, 6000);
  assert.ok(buyMagna.save.ownedSkins.includes('solar-emperor'));
  assert.ok(buyMagna.save.ownedSkins.includes('magna-vortex'));
});

test('100-level color progression covers levels 51-100, preserves legacy Level 50 progress, and unlocks Level 51', () => {
  const expectedTiers = [
    [51, 60, 'teal'],
    [61, 70, 'pink'],
    [71, 80, 'gold'],
    [81, 90, 'indigo'],
    [91, 100, 'crimson'],
  ] as const;

  for (const [start, end, id] of expectedTiers) {
    for (let lvl = start; lvl <= end; lvl++) {
      assert.equal(getCampaignColorTier(lvl).id, id);
    }
  }

  // Legacy 50-level save where Level 50 was already completed safely unlocks Level 51 & keeps coins/skins
  const legacySave = createDefaultSaveData();
  legacySave.walletBalance = 4200;
  legacySave.ownedSkins.push('solar-emperor');
  const trimmedLevels: Record<number, (typeof legacySave.levels)[number]> = {};
  for (let i = 1; i <= 50; i++) {
    trimmedLevels[i] = {
      ...legacySave.levels[i],
      unlocked: true,
      completed: true,
      rewardClaimed: true,
      bestScore: 50 + i,
    };
  }
  const migrated = sanitizeSaveData({
    ...legacySave,
    levels: trimmedLevels,
  });
  assert.equal(migrated.walletBalance, 4200);
  assert.ok(migrated.ownedSkins.includes('solar-emperor'));
  assert.equal(migrated.levels[50].completed, true);
  assert.equal(migrated.levels[51].unlocked, true);
  assert.equal(migrated.levels[52].unlocked, false);
});

test('Mystery Box milestones award random Normal/Epic/Premium chests every 10 levels without duplicates or Legendary chests', () => {
  assert.deepEqual(
    MYSTERY_BOX_MILESTONE_LEVELS,
    [10, 20, 30, 40, 50, 60, 70, 80, 90, 100],
  );
  assert.equal(isMysteryBoxMilestoneLevel(10), true);
  assert.equal(isMysteryBoxMilestoneLevel(15), false);
  assert.equal(isMysteryBoxMilestoneLevel(100), true);

  let save = createDefaultSaveData();
  for (let i = 1; i <= 10; i++) {
    save.levels[i] = { ...save.levels[i], unlocked: true };
  }

  // Clearing non-milestone Level 9 awards NO Mystery Box
  const win9 = recordMatchOutcome(save, {
    won: true,
    eligible: true,
    botCount: 1,
    score: 25,
    playerHadZeroCollisions: true,
    levelNumber: 9,
  });
  save = win9.save;
  assert.equal(win9.levelRewardResult?.unlockedMysteryBox ?? null, null);
  assert.equal(save.mysteryBoxes.length, 0);

  // Clearing milestone Level 10 awards 1 random chest strictly in normal|epic|premium
  const win10 = recordMatchOutcome(save, {
    won: true,
    eligible: true,
    botCount: 2,
    score: 40,
    playerHadZeroCollisions: true,
    levelNumber: 10,
  });
  save = win10.save;
  const awardedBox = win10.levelRewardResult?.unlockedMysteryBox;
  assert.ok(awardedBox);
  assert.ok(['normal', 'epic', 'premium'].includes(awardedBox.tier));
  assert.notEqual(awardedBox.tier as string, 'legendary');
  assert.equal(awardedBox.opened, false);
  assert.equal(save.mysteryBoxes.length, 1);
  assert.deepEqual(save.claimedMysteryMilestones, [10]);

  // Replaying Level 10 NEVER awards a duplicate Mystery Box
  const replay10 = recordMatchOutcome(save, {
    won: true,
    eligible: true,
    botCount: 2,
    score: 55,
    playerHadZeroCollisions: true,
    levelNumber: 10,
  });
  save = replay10.save;
  assert.equal(replay10.levelRewardResult?.unlockedMysteryBox ?? null, null);
  assert.equal(save.mysteryBoxes.length, 1);

  // Opening the stored chest grants its reward and blocks double-opening
  const balanceBefore = save.walletBalance;
  const openRes = openMysteryBox(save, awardedBox.id, () => 0.4, 1700000005000);
  assert.equal(openRes.ok, true);
  assert.ok(openRes.reward);
  assert.equal(openRes.box?.opened, true);
  if (openRes.reward.coinsAwarded > 0) {
    assert.equal(
      openRes.save.walletBalance,
      balanceBefore + openRes.reward.coinsAwarded,
    );
  } else if (openRes.reward.itemId) {
    // Must never grant a Legendary skin from Mystery Box
    assert.equal(isLegendarySkin(openRes.reward.itemId), false);
  }
  const reopenAttempt = openMysteryBox(openRes.save, awardedBox.id);
  assert.equal(reopenAttempt.ok, false);

  // Clearing Level 100 marks isCampaignComplete and awards Level 100 Mystery Box
  let endSave = openRes.save;
  endSave.levels[100] = { ...endSave.levels[100], unlocked: true };
  const win100 = recordMatchOutcome(endSave, {
    won: true,
    eligible: true,
    botCount: 5,
    score: 120,
    playerHadZeroCollisions: true,
    levelNumber: 100,
  });
  assert.equal(win100.levelRewardResult?.isCampaignComplete, true);
  assert.equal(win100.levelRewardResult?.unlockedMysteryBox?.milestoneLevel, 100);
});

test('getWalletInventory returns strictly owned items and excludes locked shop items', () => {
  const starterSave = createDefaultSaveData();
  const starterWallet = getWalletInventory(starterSave);

  // Starter save includes the 3 free Legendary ability snakes, and excludes all paid locked skins
  assert.equal(starterWallet.purchasedLegendarySnakes.length, 3);
  assert.equal(
    starterWallet.unlockedSpecialAbilities.filter((a) => a.kind === 'premium').length,
    0,
  );
  assert.equal(
    starterWallet.unlockedSpecialAbilities.filter((a) => a.kind === 'legendary').length,
    3,
  );
  assert.equal(starterWallet.collectedItems.length, 0);
  assert.equal(
    starterWallet.ownedSnakeSkins.every((s) => starterSave.ownedSkins.includes(s.id)),
    true,
  );
  assert.equal(
    starterWallet.purchasedLegendarySnakes.some((s) => s.id === 'solar-emperor'),
    false,
  );

  // Purchase Solar Emperor and verify Wallet reflects the owned paid Legendary snake + abilities
  const richSave = { ...starterSave, walletBalance: 5000 };
  const bought = purchaseShopItem(richSave, 'skins', 'solar-emperor');
  assert.equal(bought.ok, true);
  const updatedWallet = getWalletInventory(bought.save);
  assert.equal(updatedWallet.purchasedLegendarySnakes.length, 4);
  assert.ok(
    updatedWallet.purchasedLegendarySnakes.some((s) => s.id === 'solar-emperor'),
  );
  assert.ok(
    updatedWallet.unlockedSpecialAbilities.some((a) => a.kind === 'legendary'),
  );
  assert.equal(
    updatedWallet.purchasedLegendarySnakes.some((s) => s.id === 'magna-vortex'),
    false,
  );
});

test('getWalletMoneyStats tracks Currency, Mystery Box/Chest tiers, Daily streak & coins, Spin stats, and legacy backfill', () => {
  let save = createDefaultSaveData();
  save.walletBalance = 2500;
  save.totalCoinsEarned = 2500;

  // 1. Purchase tracks totalCoinsSpent
  const buyRes = purchaseShopItem(save, 'skins', 'emerald-matrix');
  assert.equal(buyRes.ok, true);
  save = buyRes.save;
  const pricePaid = getSkinPricing('emerald-matrix').price;
  assert.equal(save.totalCoinsSpent, pricePaid);

  // 2. Daily Reward consecutive login streak increments, then breaks cleanly after a gap
  const d1 = claimDailyReward(save, '2026-12-01');
  assert.equal(d1.ok, true);
  save = d1.save;
  assert.equal(save.dailyReward.currentStreak, 1);

  const d2 = claimDailyReward(save, '2026-12-02');
  assert.equal(d2.ok, true);
  save = d2.save;
  assert.equal(save.dailyReward.currentStreak, 2);

  // Missed Dec 3 -> streak resets cleanly to 1 on Dec 4
  const d4 = claimDailyReward(save, '2026-12-04');
  assert.equal(d4.ok, true);
  save = d4.save;
  assert.equal(save.dailyReward.currentStreak, 1);

  // Active streak checks relative to current date ('2026-12-04' or '2026-12-05' keeps streak 1; '2026-12-06' drops to 0)
  const statsActiveToday = getWalletMoneyStats(save, '2026-12-04');
  assert.equal(statsActiveToday.dailyRewards.currentStreak, 1);
  assert.equal(statsActiveToday.dailyRewards.totalClaims, 3);
  assert.equal(statsActiveToday.dailyRewards.totalCoinsEarned, 15 + 20 + 30);

  const statsExpired = getWalletMoneyStats(save, '2026-12-06');
  assert.equal(statsExpired.dailyRewards.currentStreak, 0);

  // 3. Spin Wheel tracks totalSpinsCompleted, totalRewardsCollected & totalCoinsEarned
  const spinCoins = performSpinWheelReward(save, 'spin-50', '2026-12-04');
  assert.equal(spinCoins.ok, true);
  save = spinCoins.save;
  const spinJackpot = performSpinWheelReward(save, 'spin-150', '2026-12-05');
  assert.equal(spinJackpot.ok, true);
  save = spinJackpot.save;

  // 4. Mystery Box / Chest opening updates normal/epic/premium counts
  save = {
    ...save,
    mysteryBoxes: [
      {
        id: 'box-10',
        milestoneLevel: 10,
        tier: 'normal',
        earnedAt: 1000,
        opened: false,
        openedAt: null,
        reward: null,
      },
      {
        id: 'box-20',
        milestoneLevel: 20,
        tier: 'epic',
        earnedAt: 2000,
        opened: false,
        openedAt: null,
        reward: null,
      },
      {
        id: 'box-30',
        milestoneLevel: 30,
        tier: 'premium',
        earnedAt: 3000,
        opened: false,
        openedAt: null,
        reward: null,
      },
    ],
  };

  const o1 = openMysteryBox(save, 'box-10', () => 0.1, 4000);
  assert.equal(o1.ok, true);
  save = o1.save;
  const o2 = openMysteryBox(save, 'box-20', () => 0.1, 5000);
  assert.equal(o2.ok, true);
  save = o2.save;

  const finalStats = getWalletMoneyStats(save, '2026-12-05');
  assert.equal(finalStats.currency.totalCoinsSpent, pricePaid);
  assert.equal(finalStats.mysteryBoxes.totalOpened, 2);
  assert.equal(finalStats.mysteryBoxes.normalOpened, 1);
  assert.equal(finalStats.mysteryBoxes.epicOpened, 1);
  assert.equal(finalStats.mysteryBoxes.premiumOpened, 0);
  assert.equal(finalStats.mysteryBoxes.unopenedPending, 1);
  // Chest statistics are tracked strictly separately from Mystery Boxes
  assert.equal(finalStats.chests.totalOpened, 0);
  assert.equal(finalStats.spinRewards.totalSpinsCompleted, 2);

  // Opening a world chest increments Chest statistics without affecting Mystery Box counts,
  // and 100-coin milestone progress tracks only eligible gameplay coins (isolated from walletBalance).
  const progRes = applyGameplayCoinsProgress(save, 135, () => 0.1, 6000);
  assert.equal(progRes.save.worldRewardProgressCoins, 35);
  assert.equal(progRes.newlyUnlockedRewards.length, 1);
  const chestPickupRes = collectAndOpenWorldReward(
    progRes.save,
    {
      id: 'wchest-test-1',
      entityKind: 'chest',
      tier: 'epic',
      x: 5,
      y: 5,
      floatX: 5,
      floatY: 5,
      pulledByMagnet: false,
      ttlMs: 10000,
      source: 'coin_milestone',
      queueRewardId: progRes.newlyUnlockedRewards[0].id,
    },
    () => 0.9,
    7000,
  );
  assert.equal(chestPickupRes.ok, true);
  const afterChestStats = getWalletMoneyStats(chestPickupRes.save, '2026-12-05');
  assert.equal(afterChestStats.chests.totalOpened, 1);
  assert.equal(afterChestStats.chests.epicOpened, 1);
  assert.equal(afterChestStats.mysteryBoxes.totalOpened, 2);
  assert.equal(afterChestStats.currency.worldRewardProgressCoins, 35);
  assert.equal(finalStats.spinRewards.totalRewardsCollected, 2);
  assert.equal(finalStats.spinRewards.totalCoinsEarned, 200);

  // 5. Legacy save migration backfills cumulative stats safely without overwriting balances
  const legacyRaw = {
    version: 2,
    walletBalance: 500,
    totalCoinsEarned: 900,
    purchaseHistory: [
      {
        id: 'pur-1',
        itemId: 'emerald-matrix',
        itemName: 'Emerald Matrix',
        category: 'skins',
        price: 550,
        purchasedAt: 1234,
      },
    ],
    spinWheel: {
      lastSpinDate: '2026-12-04',
      spinsToday: 2,
      totalSpins: 7,
    },
    dailyReward: {
      lastClaimDate: '2026-12-04',
      currentCycleDay: 3,
      totalClaims: 3,
    },
    rewardTransactions: [
      {
        id: 'tx-1',
        source: 'daily_login',
        label: 'Day 1',
        amount: 50,
        timestampMs: 1111,
      },
      {
        id: 'tx-2',
        source: 'spin_wheel',
        label: 'Spin +75',
        amount: 75,
        timestampMs: 2222,
      },
    ],
    mysteryBoxes: save.mysteryBoxes,
  };
  const migrated = sanitizeSaveData(legacyRaw);
  const migratedStats = getWalletMoneyStats(migrated, '2026-12-04');
  assert.equal(migratedStats.currency.coinsAvailable, 500);
  assert.equal(migratedStats.currency.totalCoinsSpent, 550);
  assert.equal(migratedStats.dailyRewards.totalCoinsEarned, 50);
  assert.equal(migratedStats.spinRewards.totalSpinsCompleted, 7);
  assert.equal(migratedStats.spinRewards.totalCoinsEarned, 75);
  assert.equal(migratedStats.mysteryBoxes.totalOpened, 2);
});

test('getShopSkinsByCategory partitions all skins cleanly across the 4 restored Shop categories', () => {
  const normal = getShopSkinsByCategory('normal');
  const epic = getShopSkinsByCategory('epic');
  const premium = getShopSkinsByCategory('premium');
  const legendary = getShopSkinsByCategory('legendary');

  assert.ok(normal.length > 0);
  assert.ok(epic.length > 0);
  assert.ok(premium.length > 0);
  assert.ok(legendary.length > 0);

  assert.ok(normal.every((i) => i.skinCategory === 'normal' && i.price < 1000));
  assert.ok(epic.every((i) => i.skinCategory === 'epic' && i.price >= 1000 && i.price < 2000));
  assert.ok(premium.every((i) => i.skinCategory === 'premium' && i.price >= 2000 && i.price < 3000));
  assert.ok(
    legendary.every(
      (i) =>
        i.skinCategory === 'legendary' &&
        ((FREE_LEGENDARY_ABILITY_SKIN_IDS as readonly string[]).includes(i.id)
          ? i.price === 0 && i.starterOwned === true
          : i.price >= 3000),
    ),
  );

  const allCategorizedIds = new Set([
    ...normal.map((i) => i.id),
    ...epic.map((i) => i.id),
    ...premium.map((i) => i.id),
    ...legendary.map((i) => i.id),
  ]);
  const allSkinShopItems = getShopItemsByCategory('skins');
  assert.equal(allCategorizedIds.size, allSkinShopItems.length);
});

test('Mystery Box milestone completion grants 1 box, prevents duplicates, opens once, and updates Wallet stats across sanitize/reload', () => {
  const starter = createDefaultSaveData();
  const winLevel10 = recordMatchOutcome(starter, {
    won: true,
    eligible: true,
    botCount: 1,
    score: 25,
    playerHadZeroCollisions: true,
    levelNumber: 10,
    matchDurationMs: 42000,
  });

  const unlockedBox = winLevel10.levelRewardResult?.unlockedMysteryBox ?? null;
  assert.ok(unlockedBox, 'Clearing Level 10 must unlock a Mystery Box');
  assert.equal(unlockedBox.milestoneLevel, 10);
  assert.equal(winLevel10.save.mysteryBoxes.length, 1);
  assert.ok(winLevel10.save.claimedMysteryMilestones.includes(10));
  assert.equal(getRewardsOverview(winLevel10.save).unopenedMysteryBoxesCount, 1);

  // Replaying Level 10 must NOT award a duplicate chest
  const replayLevel10 = recordMatchOutcome(winLevel10.save, {
    won: true,
    eligible: true,
    botCount: 1,
    score: 30,
    playerHadZeroCollisions: true,
    levelNumber: 10,
    matchDurationMs: 40000,
  });
  assert.equal(replayLevel10.levelRewardResult?.unlockedMysteryBox ?? null, null);
  assert.equal(replayLevel10.save.mysteryBoxes.length, 1);

  // Opening chest with high roll (0.9) credits coins and marks opened
  const balanceBeforeOpen = replayLevel10.save.walletBalance;
  const openRes = openMysteryBox(replayLevel10.save, unlockedBox.id, () => 0.9, 9999);
  assert.equal(openRes.ok, true);
  assert.ok(openRes.reward);
  assert.equal(openRes.reward.rewardType, 'coins');
  assert.ok(openRes.reward.coinsAwarded > 0);
  assert.equal(
    openRes.save.walletBalance,
    balanceBeforeOpen + openRes.reward.coinsAwarded,
  );
  assert.equal(getRewardsOverview(openRes.save).unopenedMysteryBoxesCount, 0);

  // Duplicate open must fail safely without double-crediting
  const doubleOpen = openMysteryBox(openRes.save, unlockedBox.id, () => 0.9, 10000);
  assert.equal(doubleOpen.ok, false);
  assert.equal(doubleOpen.save.walletBalance, openRes.save.walletBalance);

  // Level 20 milestone chest with low roll (0.0) unlocks a skin into Wallet inventory
  const winLevel20 = recordMatchOutcome(openRes.save, {
    won: true,
    eligible: true,
    botCount: 1,
    score: 35,
    playerHadZeroCollisions: true,
    levelNumber: 20,
    matchDurationMs: 45000,
  });
  const box20 = winLevel20.levelRewardResult?.unlockedMysteryBox ?? null;
  assert.ok(box20);
  const openSkinRes = openMysteryBox(winLevel20.save, box20.id, () => 0.0, 12000);
  assert.equal(openSkinRes.ok, true);
  assert.equal(openSkinRes.reward?.rewardType, 'skin');
  assert.ok(
    openSkinRes.reward?.itemId &&
      openSkinRes.save.ownedSkins.includes(openSkinRes.reward.itemId),
  );

  // Round-trip via sanitizeSaveData preserves reward and Wallet stats
  const reloaded = sanitizeSaveData(JSON.parse(JSON.stringify(openSkinRes.save)));
  const stats = getWalletMoneyStats(reloaded, '2026-12-07');
  assert.equal(stats.mysteryBoxes.totalOpened, 2);
  assert.equal(stats.mysteryBoxes.unopenedPending, 0);
  assert.equal(reloaded.walletBalance, openSkinRes.save.walletBalance);
});

test('Exclusive power snake abilities NEVER leak to normal or other skins and Settings shows only the equipped power snake toggle', () => {
  const allPowerOwned = [
    ...STARTER_SKIN_IDS,
    'acid-arcade',
    'infinite-magnet-snake',
    'infinite-shield-snake',
    'triple-fruit-snake',
  ];
  const allOnSettings = sanitizeSettings({
    infiniteMagnetEnabled: true,
    infiniteShieldEnabled: true,
    tripleFruitEnabled: true,
  });

  // 1. Even when all 3 power snakes are owned, selecting a normal/epic skin activates ZERO abilities & hides Settings Abilities row
  for (const nonPowerSkin of ['cobalt-classic', 'acid-arcade']) {
    const resolved = resolveEquippedSnakeAbilities({
      selectedSkinId: nonPowerSkin,
      ownedSkins: allPowerOwned,
      settings: allOnSettings,
      abilitiesAllowedInMode: true,
    });
    assert.deepEqual(resolved, {
      infiniteMagnet: false,
      infiniteShield: false,
      tripleFruit: false,
      eternalShield: false,
      doubleBites: false,
    });
    assert.equal(getEquippedPowerSnakeAbility(nonPowerSkin, allPowerOwned), null);
    const layout = getSettingsRowLayout(nonPowerSkin, allPowerOwned);
    assert.equal(layout.hasAbilityRow, false);
    assert.equal(layout.abilityRow, null);
    assert.equal(layout.customizationsRow, 7);
    assert.equal(layout.backRow, 8);
    assert.equal(layout.totalRows, 9);
  }

  // 2. Equipping Infinite Magnet Snake activates ONLY infiniteMagnet & shows ONLY Infinite Magnet in Settings
  const magAbilities = resolveEquippedSnakeAbilities({
    selectedSkinId: 'infinite-magnet-snake',
    ownedSkins: allPowerOwned,
    settings: allOnSettings,
  });
  assert.equal(magAbilities.infiniteMagnet, true);
  assert.equal(magAbilities.infiniteShield, false);
  assert.equal(magAbilities.tripleFruit, false);
  const magLayout = getSettingsRowLayout('infinite-magnet-snake', allPowerOwned);
  assert.equal(magLayout.equippedPowerAbility?.id, 'infinite-magnet');
  assert.equal(magLayout.hasAbilityRow, true);
  assert.equal(magLayout.abilityRow, 7);
  assert.equal(magLayout.customizationsRow, 8);
  assert.equal(magLayout.backRow, 9);
  assert.equal(magLayout.totalRows, 10);

  // Toggling Infinite Magnet OFF in Settings disables it in gameplay while preserving other power snakes' toggles
  const magDisabled = resolveEquippedSnakeAbilities({
    selectedSkinId: 'infinite-magnet-snake',
    ownedSkins: allPowerOwned,
    settings: { ...allOnSettings, infiniteMagnetEnabled: false },
  });
  assert.equal(magDisabled.infiniteMagnet, false);

  // 3. Equipping Infinite Shield Snake activates ONLY infiniteShield & shows ONLY Infinite Shield in Settings
  const shieldAbilities = resolveEquippedSnakeAbilities({
    selectedSkinId: 'infinite-shield-snake',
    ownedSkins: allPowerOwned,
    settings: allOnSettings,
  });
  assert.equal(shieldAbilities.infiniteMagnet, false);
  assert.equal(shieldAbilities.infiniteShield, true);
  assert.equal(shieldAbilities.tripleFruit, false);
  assert.equal(
    getSettingsRowLayout('infinite-shield-snake', allPowerOwned).equippedPowerAbility?.id,
    'infinite-shield',
  );

  // 4. Equipping Triple Fruit Snake activates ONLY tripleFruit & shows ONLY Triple Fruit in Settings
  const tripleAbilities = resolveEquippedSnakeAbilities({
    selectedSkinId: 'triple-fruit-snake',
    ownedSkins: allPowerOwned,
    settings: allOnSettings,
  });
  assert.equal(tripleAbilities.infiniteMagnet, false);
  assert.equal(tripleAbilities.infiniteShield, false);
  assert.equal(tripleAbilities.tripleFruit, true);
  assert.equal(
    getSettingsRowLayout('triple-fruit-snake', allPowerOwned).equippedPowerAbility?.id,
    'triple-fruit',
  );

  // 5. Legacy save with infiniteMagnetEnabled: false turns ON when explicitly equipping Infinite Magnet Snake via equipOwnedCosmetic
  const legacySave = {
    ...createDefaultSaveData(),
    ownedSkins: [...allPowerOwned],
    settings: sanitizeSettings({
      selectedSkinId: 'acid-arcade',
      infiniteMagnetEnabled: false,
    }),
  };
  const equippedRes = equipOwnedCosmetic(legacySave, 'skins', 'infinite-magnet-snake');
  assert.equal(equippedRes.ok, true);
  assert.equal(equippedRes.save.settings.selectedSkinId, 'infinite-magnet-snake');
  assert.equal(equippedRes.save.settings.infiniteMagnetEnabled, true);
});

test('multi-section shop catalog covers Snakes, Backgrounds (4 tiers), Musics, and Effects with purchase/equip/migration rules', () => {
  // Background 4 sections: Normal, Epic, Premium, Legendary (6 each = 24)
  const normalBgs = getBackgroundsByShopFilter('normal');
  const epicBgs = getBackgroundsByShopFilter('epic');
  const premiumBgs = getBackgroundsByShopFilter('premium');
  const legendaryBgs = getBackgroundsByShopFilter('legendary');
  assert.equal(normalBgs.length, 6);
  assert.equal(epicBgs.length, 6);
  assert.equal(premiumBgs.length, 6);
  assert.equal(legendaryBgs.length, 6);
  assert.ok(legendaryBgs.some((b) => b.id === 'shadow-veil'));

  const shadowItem = getShopItem('backgrounds', 'shadow-veil');
  assert.ok(shadowItem);
  assert.equal(shadowItem.price, 0);
  assert.equal(shadowItem.tier, 'Legendary');

  assert.equal(getMusicByShopFilter('all').length, 30);
  assert.equal(
    getMusicByShopFilter('basic').length +
      getMusicByShopFilter('rare').length +
      getMusicByShopFilter('premium').length,
    30,
  );

  assert.equal(getEffectsByShopFilter('sound').length, 15);
  assert.equal(getEffectsByShopFilter('click').length, 5);
  assert.equal(getEffectsByShopFilter('visual').length, 15);
  assert.equal(getEffectsByShopFilter('packs').length, 4);

  let save = sanitizeSaveData({
    ...createDefaultSaveData(),
    walletBalance: 1000,
    totalCoinsEarned: 1000,
  });

  // Shadow Veil free Legendary background starts unlocked automatically and can be equipped
  assert.ok(save.ownedBackgrounds.includes('shadow-veil'));
  const equipShadow = equipOwnedCosmetic(save, 'backgrounds', 'shadow-veil');
  assert.equal(equipShadow.ok, true);
  assert.equal(equipShadow.save.settings.selectedBackgroundId, 'shadow-veil');

  // Starter effects & visual particles start owned
  for (const fxId of STARTER_SOUND_EFFECT_IDS) {
    assert.ok(save.ownedSoundEffects?.includes(fxId));
  }
  for (const vfxId of STARTER_VISUAL_EFFECT_IDS) {
    assert.ok(save.ownedVisualEffects?.includes(vfxId));
  }

  // Purchasing and equipping a pickup SFX (`digital-blip`, 120 coins)
  const buySfx = purchaseShopItem(save, 'sound-effects', 'digital-blip');
  assert.equal(buySfx.ok, true);
  save = buySfx.save;
  assert.equal(save.walletBalance, 880);
  const dupSfx = purchaseShopItem(save, 'sound-effects', 'digital-blip');
  assert.equal(dupSfx.ok, false);
  const equipSfx = equipOwnedCosmetic(save, 'sound-effects', 'digital-blip');
  assert.equal(equipSfx.ok, true);
  save = equipSfx.save;
  assert.equal(save.settings.selectedSoundEffectId, 'digital-blip');

  // Purchasing and equipping a click SFX (`metallic-click`, 120 coins) updates selectedClickEffectId without overwriting pickup SFX
  const buyClick = purchaseShopItem(save, 'sound-effects', 'metallic-click');
  assert.equal(buyClick.ok, true);
  save = buyClick.save;
  const equipClick = equipOwnedCosmetic(save, 'sound-effects', 'metallic-click');
  assert.equal(equipClick.ok, true);
  save = equipClick.save;
  assert.equal(save.settings.selectedClickEffectId, 'metallic-click');
  assert.equal(save.settings.selectedSoundEffectId, 'digital-blip');

  // Purchasing and equipping a visual effect (`ring`, 240 coins) sets vfx.eatParticleStyle
  const buyVfx = purchaseShopItem(save, 'visual-effects', 'ring');
  assert.equal(buyVfx.ok, true);
  save = buyVfx.save;
  const equipVfx = equipOwnedCosmetic(save, 'visual-effects', 'ring');
  assert.equal(equipVfx.ok, true);
  save = equipVfx.save;
  assert.equal(save.settings.vfx.eatParticleStyle, 'ring');

  // Purchasing a sound pack unlocks its bundled sound effects too
  const buyPack = purchaseShopItem(save, 'sound-packs', 'tactile-bounce');
  assert.equal(buyPack.ok, true);
  save = buyPack.save;
  assert.ok(save.ownedSoundEffects?.includes('soft-bubble'));
  assert.ok(save.ownedSoundEffects?.includes('spring-bounce'));
  assert.ok(save.ownedSoundEffects?.includes('crystal-chime'));

  // Insufficient funds rejected cleanly
  const poorSave = sanitizeSaveData({ ...createDefaultSaveData(), walletBalance: 50 });
  const failBuy = purchaseShopItem(poorSave, 'visual-effects', 'mixed-fruit');
  assert.equal(failBuy.ok, false);
  assert.equal(failBuy.insufficientFunds, true);
});










