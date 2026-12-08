import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advanceBotMatch,
  chooseBotDirection,
  createInitialBotMatch,
  enqueuePlayerBotMatchDirection,
  getBotTickIntervalMs,
  stepBotMatch,
} from './botEngine';

test('createInitialBotMatch spawns 3 snakes with distinct skins and shared non-overlapping foods', () => {
  const match = createInitialBotMatch(24, 18, 2, () => 0.3, 'medium', 'crimson-viper');
  assert.equal(match.snakes.length, 3);
  assert.equal(match.snakes[0].id, 'player');
  assert.equal(match.snakes[0].skinId, 'crimson-viper');
  assert.equal(match.snakes[0].color, '#EF4444');
  assert.equal(new Set(match.snakes.map((s) => s.skinId)).size, 3);
  assert.equal(new Set(match.snakes.map((s) => s.color)).size, 3);
  assert.equal(match.foods.length, 3);

  const seenCells = new Set<string>();
  for (const snake of match.snakes) {
    for (const seg of snake.segments) {
      const key = `${seg.x},${seg.y}`;
      assert.equal(seenCells.has(key), false);
      seenCells.add(key);
    }
  }
  for (const food of match.foods) {
    const foodKey = `${food.x},${food.y}`;
    assert.equal(seenCells.has(foodKey), false);
    seenCells.add(foodKey);
  }
});

test('createInitialBotMatch supports 1, 2, or 3 bots with matching shared food counts', () => {
  const m1 = createInitialBotMatch(24, 18, 1);
  assert.equal(m1.snakes.length, 2);
  assert.equal(m1.foods.length, 2);

  const m2 = createInitialBotMatch(24, 18, 2);
  assert.equal(m2.snakes.length, 3);
  assert.equal(m2.foods.length, 3);

  const m3 = createInitialBotMatch(24, 18, 3);
  assert.equal(m3.snakes.length, 4);
  assert.equal(m3.foods.length, 4);
});

test('shared food system: player can eat orange/pink food and bots can eat blue/pink food', () => {
  let match = createInitialBotMatch(20, 20, 2);
  const player = match.snakes[0];
  const playerHead = player.segments[0];
  const targetOrangeFoodPos = { x: (playerHead.x + 1) % 20, y: playerHead.y };

  // Orange Bot spawns facing LEFT so (botHead.x - 1) is directly ahead of it
  const orangeBot = match.snakes[1];
  const botHead = orangeBot.segments[0];
  const targetBlueFoodForBot = {
    x: (botHead.x - 1 + 20) % 20,
    y: botHead.y,
  };

  match = {
    ...match,
    snakes: [
      { ...player, direction: 'RIGHT' },
      { ...orangeBot, direction: 'LEFT' },
      match.snakes[2],
    ],
    foods: [
      {
        id: 101,
        x: targetOrangeFoodPos.x,
        y: targetOrangeFoodPos.y,
        color: '#F97316',
        highlightColor: '#FDBA74',
      },
      {
        id: 102,
        x: targetBlueFoodForBot.x,
        y: targetBlueFoodForBot.y,
        color: '#3B82F6',
        highlightColor: '#93C5FD',
      },
    ],
  };

  match = stepBotMatch(match, () => 0.7);

  // Player ate orange food!
  assert.equal(match.snakes[0].score, 1);
  assert.equal(match.snakes[0].segments.length, 5);
  assert.equal(match.snakes[0].justAte, true);
  assert.equal(match.snakes[0].lastEatColor, '#F97316');

  // Orange Bot ate blue food!
  assert.equal(match.snakes[1].score, 1);
  assert.equal(match.snakes[1].segments.length, 5);
  assert.equal(match.snakes[1].justAte, true);
  assert.equal(match.snakes[1].lastEatColor, '#3B82F6');

  // Replacement foods spawned outside all alive snake segments
  assert.equal(match.foods.length, 2);
  const occupiedKeys = new Set(
    match.snakes
      .filter((s) => s.alive)
      .flatMap((s) => s.segments.map((pt) => `${pt.x},${pt.y}`)),
  );
  for (const f of match.foods) {
    assert.equal(occupiedKeys.has(`${f.x},${f.y}`), false);
  }
});

test('bot eats any food color on the arena and grows', () => {
  let match = createInitialBotMatch(16, 16, 1);
  match = {
    ...match,
    snakes: [
      {
        ...match.snakes[0],
        segments: [
          { x: 2, y: 12 },
          { x: 1, y: 12 },
          { x: 0, y: 12 },
        ],
        direction: 'RIGHT',
      },
      {
        ...match.snakes[1],
        segments: [
          { x: 8, y: 5 },
          { x: 7, y: 5 },
          { x: 6, y: 5 },
        ],
        direction: 'RIGHT',
      },
    ],
    foods: [
      {
        id: 201,
        x: 9,
        y: 5,
        color: '#EC4899', // Pink food right in front of Orange bot
        highlightColor: '#F9A8D4',
      },
    ],
  };

  match = stepBotMatch(match, () => 0.7);
  assert.equal(match.snakes[1].score, 1);
  assert.equal(match.snakes[1].segments.length, 4);
  assert.equal(match.snakes[1].justAte, true);
  assert.equal(match.snakes[1].lastEatColor, '#EC4899');
  assert.equal(match.foods.length, 1);
  assert.notDeepEqual(
    { x: match.foods[0].x, y: match.foods[0].y },
    { x: 9, y: 5 },
  );
});

test('combat collision: bot head hits player body -> bot dies, player survives, dead bot stops moving', () => {
  let match = createInitialBotMatch(16, 16, 2);
  match = {
    ...match,
    snakes: [
      {
        ...match.snakes[0],
        pendingGrowth: 1,
        segments: [
          { x: 6, y: 5 },
          { x: 5, y: 5 },
          { x: 4, y: 5 },
          { x: 3, y: 5 },
          { x: 3, y: 4 },
          { x: 3, y: 3 },
        ],
        direction: 'RIGHT',
      },
      {
        ...match.snakes[1],
        segments: [
          { x: 4, y: 4 },
          { x: 5, y: 4 },
          { x: 5, y: 3 },
          { x: 4, y: 3 },
        ],
        direction: 'DOWN',
      },
      {
        ...match.snakes[2],
        segments: [
          { x: 12, y: 12 },
          { x: 13, y: 12 },
          { x: 14, y: 12 },
        ],
        direction: 'LEFT',
      },
    ],
    foods: [
      {
        id: 1,
        x: 10,
        y: 10,
        color: '#3B82F6',
        highlightColor: '#93C5FD',
      },
    ],
  };

  match = stepBotMatch(match);
  assert.equal(match.snakes[1].alive, false);
  assert.equal(match.snakes[0].alive, true);
  assert.equal(match.snakes[2].alive, true);
  assert.equal(match.status, 'playing');

  // Dead bot must stay completely frozen on subsequent ticks and not eat food
  const frozenSegments = JSON.stringify(match.snakes[1].segments);
  match = enqueuePlayerBotMatchDirection(match, 'UP');
  match = stepBotMatch(match);
  assert.equal(JSON.stringify(match.snakes[1].segments), frozenSegments);
  assert.equal(match.snakes[1].score, 0);
});

test('combat collision: player head hits bot body -> player dies and match ends with player_lost', () => {
  let match = createInitialBotMatch(16, 16, 1);
  match = {
    ...match,
    snakes: [
      {
        ...match.snakes[0],
        segments: [
          { x: 4, y: 5 },
          { x: 3, y: 5 },
          { x: 2, y: 5 },
        ],
        direction: 'RIGHT', // moves into (5, 5)
      },
      {
        ...match.snakes[1],
        pendingGrowth: 1,
        segments: [
          { x: 5, y: 3 },
          { x: 5, y: 4 },
          { x: 5, y: 5 },
          { x: 5, y: 6 },
        ],
        direction: 'UP', // body at (5,5) stays occupied
      },
    ],
    foods: [
      {
        id: 1,
        x: 12,
        y: 12,
        color: '#3B82F6',
        highlightColor: '#93C5FD',
      },
    ],
  };

  match = stepBotMatch(match);
  assert.equal(match.snakes[0].alive, false);
  assert.equal(match.snakes[1].alive, true);
  assert.equal(match.status, 'player_lost');
});

test('combat collision: bot-vs-bot body collision kills colliding bot while target survives', () => {
  let match = createInitialBotMatch(16, 16, 2);
  match = {
    ...match,
    snakes: [
      {
        ...match.snakes[0],
        segments: [
          { x: 1, y: 1 },
          { x: 1, y: 2 },
          { x: 1, y: 3 },
        ],
        direction: 'RIGHT',
      },
      {
        // Orange Bot boxed in so only LEFT onto Pink Bot's body is open
        ...match.snakes[1],
        pendingGrowth: 1,
        segments: [
          { x: 8, y: 8 },
          { x: 8, y: 7 },
          { x: 9, y: 7 },
          { x: 9, y: 8 },
          { x: 9, y: 9 },
          { x: 8, y: 9 },
        ],
        direction: 'LEFT', // hits (7, 8) Pink Bot body
      },
      {
        ...match.snakes[2],
        pendingGrowth: 1,
        segments: [
          { x: 7, y: 10 },
          { x: 7, y: 9 },
          { x: 7, y: 8 },
          { x: 7, y: 7 },
        ],
        direction: 'DOWN',
      },
    ],
    foods: [
      {
        id: 1,
        x: 12,
        y: 12,
        color: '#3B82F6',
        highlightColor: '#93C5FD',
      },
    ],
  };

  match = stepBotMatch(match);
  assert.equal(match.snakes[1].alive, false);
  assert.equal(match.snakes[2].alive, true);
  assert.equal(match.snakes[0].alive, true);
});

test('combat collision: forced head-to-head collision kills both snakes consistently', () => {
  let match = createInitialBotMatch(16, 16, 1);
  // Wall off Bot 1's top and bottom exits with its own body + Player body so ONLY (5, 8) is open,
  // while Player also moves into (5, 8) -> exact simultaneous head-to-head collision!
  match = {
    ...match,
    snakes: [
      {
        ...match.snakes[0],
        pendingGrowth: 1,
        segments: [
          { x: 4, y: 8 },
          { x: 3, y: 8 },
          { x: 3, y: 7 },
          { x: 4, y: 7 },
          { x: 5, y: 7 },
          { x: 6, y: 7 },
        ],
        direction: 'RIGHT', // moves to (5, 8)
      },
      {
        ...match.snakes[1],
        pendingGrowth: 1,
        segments: [
          { x: 6, y: 8 },
          { x: 7, y: 8 },
          { x: 7, y: 9 },
          { x: 6, y: 9 },
        ],
        direction: 'LEFT', // (6,7) blocked by player, (6,9) blocked by self -> only (5,8) open!
      },
    ],
    foods: [
      {
        id: 1,
        x: 5,
        y: 8,
        color: '#F97316',
        highlightColor: '#FDBA74',
      },
    ],
  };

  match = stepBotMatch(match);
  assert.equal(match.snakes[0].alive, false);
  assert.equal(match.snakes[1].alive, false);
  assert.equal(match.status, 'player_lost');
});

test('combat collision: player wins immediately when last alive bot dies', () => {
  let match = createInitialBotMatch(16, 16, 1);
  match = {
    ...match,
    snakes: [
      {
        ...match.snakes[0],
        segments: [
          { x: 1, y: 12 },
          { x: 2, y: 12 },
          { x: 3, y: 12 },
        ],
        direction: 'LEFT',
      },
      {
        ...match.snakes[1],
        pendingGrowth: 1,
        segments: [
          { x: 8, y: 8 },
          { x: 9, y: 8 },
          { x: 9, y: 9 },
          { x: 8, y: 9 },
          { x: 7, y: 9 },
          { x: 7, y: 8 },
          { x: 7, y: 7 },
          { x: 8, y: 7 },
          { x: 9, y: 7 },
        ],
        direction: 'DOWN',
      },
    ],
    foods: [
      {
        id: 1,
        x: 1,
        y: 10,
        color: '#3B82F6',
        highlightColor: '#93C5FD',
      },
    ],
  };

  match = stepBotMatch(match);
  assert.equal(match.snakes[0].alive, true);
  assert.equal(match.snakes[1].alive, false);
  assert.equal(match.status, 'player_won');
});

test('casual beginner bot AI: moves toward nearby food, avoids immediate collisions, hesitates, and reacts weakly to player', () => {
  // 1. Moves toward nearby food via wraparound when rolling normal food-seeking roll (0.7)
  let match = createInitialBotMatch(14, 14, 1);
  match = {
    ...match,
    snakes: [
      {
        ...match.snakes[0],
        segments: [
          { x: 3, y: 12 },
          { x: 2, y: 12 },
          { x: 1, y: 12 },
        ],
      },
      {
        ...match.snakes[1],
        segments: [
          { x: 13, y: 5 },
          { x: 12, y: 5 },
          { x: 11, y: 5 },
        ],
        direction: 'RIGHT',
      },
    ],
    foods: [
      {
        id: 1,
        x: 0,
        y: 5, // right across wrap edge
        color: '#EC4899',
        highlightColor: '#F9A8D4',
      },
    ],
  };

  assert.equal(chooseBotDirection(match, 1, () => 0.7), 'RIGHT');

  // 2. Avoids immediate body collision even when food is right behind obstacle
  match = {
    ...match,
    snakes: [
      {
        ...match.snakes[0],
        pendingGrowth: 1,
        segments: [
          { x: 0, y: 5 },
          { x: 0, y: 6 },
          { x: 0, y: 7 },
        ],
      },
      {
        ...match.snakes[1],
        segments: [
          { x: 13, y: 5 },
          { x: 12, y: 5 },
          { x: 11, y: 5 },
        ],
        direction: 'RIGHT',
      },
    ],
    foods: [
      {
        id: 1,
        x: 1,
        y: 5,
        color: '#3B82F6',
        highlightColor: '#93C5FD',
      },
    ],
  };
  assert.notEqual(chooseBotDirection(match, 1, () => 0.7), 'RIGHT');

  // 3. Casual hesitation: keeps moving straight when straight is safe and roll < 0.35,
  // even if food is perpendicular to its heading
  match = {
    ...match,
    snakes: [
      {
        ...match.snakes[0],
        segments: [
          { x: 1, y: 12 },
          { x: 1, y: 13 },
          { x: 2, y: 13 },
        ],
      },
      {
        ...match.snakes[1],
        segments: [
          { x: 6, y: 6 },
          { x: 5, y: 6 },
          { x: 4, y: 6 },
        ],
        direction: 'RIGHT',
      },
    ],
    foods: [
      {
        id: 1,
        x: 6,
        y: 2, // food is UP, perpendicular to RIGHT
        color: '#F97316',
        highlightColor: '#FDBA74',
      },
    ],
  };
  assert.equal(chooseBotDirection(match, 1, () => 0.15), 'RIGHT');

  // 4. Weak player reaction: ignores distant/most ticks and does NOT aggressively chase player head
  match = {
    ...match,
    snakes: [
      {
        ...match.snakes[0],
        segments: [
          { x: 4, y: 6 },
          { x: 3, y: 6 },
          { x: 2, y: 6 },
        ],
        direction: 'RIGHT',
      },
      {
        ...match.snakes[1],
        segments: [
          { x: 7, y: 6 },
          { x: 7, y: 7 },
          { x: 7, y: 8 },
        ],
        direction: 'UP',
      },
    ],
    foods: [
      {
        id: 1,
        x: 11,
        y: 6, // food is RIGHT, away from player
        color: '#3B82F6',
        highlightColor: '#93C5FD',
      },
    ],
  };
  // Bot heads toward food / away from player rather than chasing player on LEFT
  assert.notEqual(chooseBotDirection(match, 1, () => 0.2), 'LEFT');
  assert.notEqual(chooseBotDirection(match, 1, () => 0.7), 'LEFT');
});

test('casual beginner bots survive and participate smoothly over 40 ticks', () => {
  let seed = 42;
  const seededRng = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0x100000000;
  };

  let match = createInitialBotMatch(36, 22, 2, seededRng);
  for (let tick = 0; tick < 40 && match.status === 'playing'; tick++) {
    // Keep player safely cruising around without steering into anyone
    if (tick % 10 === 0) {
      match = enqueuePlayerBotMatchDirection(match, 'DOWN');
    } else if (tick % 10 === 5) {
      match = enqueuePlayerBotMatchDirection(match, 'RIGHT');
    }
    match = stepBotMatch(match, seededRng);
  }

  // At least one bot remains alive & active, and bots collected food casually
  const aliveBots = match.snakes.slice(1).filter((b) => b.alive).length;
  const totalBotScore = match.snakes.slice(1).reduce((sum, b) => sum + b.score, 0);
  assert.ok(aliveBots >= 1, `Expected bots to survive casually, alive=${aliveBots}`);
  assert.ok(totalBotScore >= 1, `Expected bots to eat food casually, score=${totalBotScore}`);
});

test('botSpeed separates bot movement rate from player movement rate cleanly', () => {
  const baseInterval = 120;
  const slowMs = getBotTickIntervalMs(baseInterval, 'slow');
  const medMs = getBotTickIntervalMs(baseInterval, 'medium');
  const fastMs = getBotTickIntervalMs(baseInterval, 'fast');
  assert.ok(slowMs > medMs, `Expected slow (${slowMs}) > medium (${medMs})`);
  assert.ok(medMs > fastMs, `Expected medium (${medMs}) > fast (${fastMs})`);

  const runFrames = (botSpeed: 'slow' | 'medium' | 'fast') => {
    let match = createInitialBotMatch(36, 22, 1, () => 0.9, botSpeed);
    let playerMoves = 0;
    let botMoves = 0;
    for (let f = 0; f < 30; f++) {
      const prevPlayerHead = match.snakes[0].segments[0];
      const prevBotHead = match.snakes[1].segments[0];
      const res = advanceBotMatch(match, 20, baseInterval, baseInterval, () => 0.1);
      match = res.state;
      const newPlayerHead = match.snakes[0].segments[0];
      const newBotHead = match.snakes[1].segments[0];
      if (newPlayerHead.x !== prevPlayerHead.x || newPlayerHead.y !== prevPlayerHead.y) {
        playerMoves++;
      }
      if (newBotHead.x !== prevBotHead.x || newBotHead.y !== prevBotHead.y) {
        botMoves++;
      }
    }
    return { playerMoves, botMoves };
  };

  const slowRun = runFrames('slow');
  const medRun = runFrames('medium');
  const fastRun = runFrames('fast');

  // Player speed is identical regardless of bot speed (30 * 20ms = 600ms / 120ms = 5 moves)
  assert.equal(slowRun.playerMoves, 5);
  assert.equal(medRun.playerMoves, 5);
  assert.equal(fastRun.playerMoves, 5);

  // Bots move strictly slower on slow, equal on medium, and faster on fast
  assert.ok(slowRun.botMoves < medRun.botMoves);
  assert.equal(medRun.botMoves, 5);
  assert.ok(fastRun.botMoves > medRun.botMoves);
});

test('moving snake colliding into stationary bot tail dies because non-moving snake tail stays put', () => {
  let match = createInitialBotMatch(16, 16, 1);
  match = {
    ...match,
    snakes: [
      {
        ...match.snakes[0],
        segments: [
          { x: 4, y: 5 },
          { x: 3, y: 5 },
          { x: 2, y: 5 },
        ],
        direction: 'RIGHT', // moves onto (5, 5)
      },
      {
        ...match.snakes[1],
        segments: [
          { x: 5, y: 2 },
          { x: 5, y: 3 },
          { x: 5, y: 4 },
          { x: 5, y: 5 }, // stationary tail at (5, 5)
        ],
        direction: 'UP',
      },
    ],
  };

  // Only player moves this sub-step ([true, false]) -> bot stays still, so (5, 5) does not vacate
  match = stepBotMatch(match, () => 0.7, [true, false]);
  assert.equal(match.snakes[0].alive, false);
  assert.equal(match.snakes[1].alive, true);
  assert.equal(match.status, 'player_lost');
});

test('kill score transfer: player eliminates bot -> player receives bot entire score once', () => {
  let match = createInitialBotMatch(16, 16, 2);
  match = {
    ...match,
    snakes: [
      {
        ...match.snakes[0],
        score: 5,
        pendingGrowth: 1,
        segments: [
          { x: 6, y: 5 },
          { x: 5, y: 5 },
          { x: 4, y: 5 },
          { x: 3, y: 5 },
          { x: 3, y: 4 },
          { x: 3, y: 3 },
        ],
        direction: 'RIGHT',
      },
      {
        ...match.snakes[1],
        score: 5,
        pendingGrowth: 1,
        segments: [
          { x: 4, y: 4 },
          { x: 5, y: 4 },
          { x: 5, y: 3 },
          { x: 4, y: 3 },
        ],
        direction: 'DOWN', // only (4, 5) is open -> hits player body
      },
      {
        ...match.snakes[2],
        score: 3,
        segments: [
          { x: 12, y: 12 },
          { x: 13, y: 12 },
          { x: 14, y: 12 },
        ],
        direction: 'LEFT',
      },
    ],
    foods: [
      {
        id: 1,
        x: 10,
        y: 10,
        color: '#3B82F6',
        highlightColor: '#93C5FD',
      },
    ],
  };

  match = stepBotMatch(match, () => 0.7);
  assert.equal(match.snakes[1].alive, false);
  assert.equal(match.snakes[1].scoreTransferred, true);
  assert.equal(match.snakes[1].score, 5); // preserved final score
  assert.equal(match.snakes[0].alive, true);
  assert.equal(match.snakes[0].score, 10); // 5 + 5 transferred
  assert.equal(match.snakes[2].score, 3); // unrelated bot unchanged

  // Run additional ticks -> dead bot's score must NEVER be transferred again or grow
  match = stepBotMatch(match, () => 0.7);
  match = stepBotMatch(match, () => 0.7);
  assert.equal(match.snakes[0].score, 10);
  assert.equal(match.snakes[1].score, 5);
  assert.equal(match.snakes[1].alive, false);
});

test('kill score transfer: bot eliminates another bot, then player eliminates killer', () => {
  let match = createInitialBotMatch(18, 18, 2);
  match = {
    ...match,
    snakes: [
      {
        ...match.snakes[0],
        score: 5,
        segments: [
          { x: 1, y: 1 },
          { x: 1, y: 2 },
          { x: 1, y: 3 },
        ],
        direction: 'RIGHT',
      },
      {
        ...match.snakes[1],
        score: 4,
        pendingGrowth: 1,
        segments: [
          { x: 7, y: 10 },
          { x: 7, y: 9 },
          { x: 7, y: 8 },
          { x: 7, y: 7 },
        ],
        direction: 'DOWN',
      },
      {
        ...match.snakes[2],
        score: 6,
        pendingGrowth: 1,
        segments: [
          { x: 8, y: 8 },
          { x: 8, y: 7 },
          { x: 9, y: 7 },
          { x: 9, y: 8 },
          { x: 9, y: 9 },
          { x: 8, y: 9 },
        ],
        direction: 'LEFT', // hits Bot 1 body at (7, 8)
      },
    ],
    foods: [
      {
        id: 1,
        x: 15,
        y: 15,
        color: '#F97316',
        highlightColor: '#FDBA74',
      },
    ],
  };

  match = stepBotMatch(match, () => 0.7);
  assert.equal(match.snakes[2].alive, false);
  assert.equal(match.snakes[2].scoreTransferred, true);
  assert.equal(match.snakes[1].alive, true);
  assert.equal(match.snakes[1].score, 10); // 4 + 6

  // Now Bot 1 crashes into Player's body -> Player receives Bot 1's entire 10 points!
  match = {
    ...match,
    snakes: [
      {
        ...match.snakes[0],
        pendingGrowth: 1,
        segments: [
          { x: 13, y: 5 },
          { x: 12, y: 5 },
          { x: 11, y: 5 },
          { x: 10, y: 5 },
          { x: 10, y: 4 },
          { x: 10, y: 3 },
        ],
        direction: 'RIGHT',
      },
      {
        ...match.snakes[1],
        pendingGrowth: 1,
        segments: [
          { x: 11, y: 4 },
          { x: 12, y: 4 },
          { x: 12, y: 3 },
          { x: 11, y: 3 },
        ],
        direction: 'DOWN', // hits Player body at (11, 5)
      },
      match.snakes[2],
    ],
  };

  match = stepBotMatch(match, () => 0.7);
  assert.equal(match.snakes[1].alive, false);
  assert.equal(match.snakes[1].scoreTransferred, true);
  assert.equal(match.snakes[0].score, 15); // 5 + 10
  assert.equal(match.status, 'player_won');
});

test('kill score transfer: bot eliminates player -> bot receives player score', () => {
  let match = createInitialBotMatch(16, 16, 1);
  match = {
    ...match,
    snakes: [
      {
        ...match.snakes[0],
        score: 7,
        segments: [
          { x: 4, y: 5 },
          { x: 3, y: 5 },
          { x: 2, y: 5 },
        ],
        direction: 'RIGHT', // hits Bot 1 at (5, 5)
      },
      {
        ...match.snakes[1],
        score: 4,
        pendingGrowth: 1,
        segments: [
          { x: 5, y: 3 },
          { x: 5, y: 4 },
          { x: 5, y: 5 },
          { x: 5, y: 6 },
        ],
        direction: 'UP',
      },
    ],
    foods: [
      {
        id: 1,
        x: 12,
        y: 12,
        color: '#3B82F6',
        highlightColor: '#93C5FD',
      },
    ],
  };

  match = stepBotMatch(match, () => 0.7);
  assert.equal(match.snakes[0].alive, false);
  assert.equal(match.snakes[0].scoreTransferred, true);
  assert.equal(match.snakes[1].alive, true);
  assert.equal(match.snakes[1].score, 11); // 4 + 7
  assert.equal(match.status, 'player_lost');
});

test('kill score transfer: stationary killer receives bonus and advanceBotMatch flags hudChanged', () => {
  let match = createInitialBotMatch(16, 16, 1, () => 0.5, 'fast');
  match = {
    ...match,
    snakes: [
      {
        ...match.snakes[0],
        score: 3,
        pendingGrowth: 1,
        moveAccumulatorMs: 0, // player will NOT reach playerInterval (100ms) on 90ms dt
        segments: [
          { x: 6, y: 5 },
          { x: 5, y: 5 },
          { x: 4, y: 5 },
          { x: 3, y: 5 },
          { x: 3, y: 4 },
          { x: 3, y: 3 },
        ],
        direction: 'RIGHT',
      },
      {
        ...match.snakes[1],
        score: 8,
        pendingGrowth: 1,
        moveAccumulatorMs: 0, // fast bot interval = 100/1.45 = 69ms -> WILL move on 90ms dt!
        segments: [
          { x: 4, y: 4 },
          { x: 5, y: 4 },
          { x: 5, y: 3 },
          { x: 4, y: 3 },
        ],
        direction: 'DOWN',
      },
    ],
    foods: [
      {
        id: 1,
        x: 12,
        y: 12,
        color: '#3B82F6',
        highlightColor: '#93C5FD',
      },
    ],
  };

  const res = advanceBotMatch(match, 90, 100, 100, () => 0.7);
  assert.equal(res.hudChanged, true);
  assert.equal(res.state.snakes[1].alive, false);
  assert.equal(res.state.snakes[0].score, 11); // 3 + 8 even while stationary on that sub-step!
});

test('kill score transfer: self-collision and head-to-head collisions award zero points', () => {
  // 1. Self-collision gives zero points to other snakes
  let match = createInitialBotMatch(16, 16, 1);
  match = {
    ...match,
    snakes: [
      {
        ...match.snakes[0],
        score: 5,
        segments: [
          { x: 1, y: 12 },
          { x: 2, y: 12 },
          { x: 3, y: 12 },
        ],
        direction: 'LEFT',
      },
      {
        ...match.snakes[1],
        score: 9,
        pendingGrowth: 1,
        segments: [
          { x: 8, y: 8 },
          { x: 9, y: 8 },
          { x: 9, y: 9 },
          { x: 8, y: 9 },
          { x: 7, y: 9 },
          { x: 7, y: 8 },
          { x: 7, y: 7 },
          { x: 8, y: 7 },
          { x: 9, y: 7 },
        ],
        direction: 'DOWN', // hits own body at (8, 9)
      },
    ],
    foods: [
      {
        id: 1,
        x: 1,
        y: 2,
        color: '#3B82F6',
        highlightColor: '#93C5FD',
      },
    ],
  };
  match = stepBotMatch(match, () => 0.7);
  assert.equal(match.snakes[1].alive, false);
  assert.equal(match.snakes[0].score, 5); // unchanged!

  // 2. Simultaneous head-to-head awards zero points to either snake
  let h2h = createInitialBotMatch(16, 16, 1);
  h2h = {
    ...h2h,
    snakes: [
      {
        ...h2h.snakes[0],
        score: 5,
        pendingGrowth: 1,
        segments: [
          { x: 4, y: 8 },
          { x: 3, y: 8 },
          { x: 3, y: 7 },
          { x: 4, y: 7 },
          { x: 5, y: 7 },
          { x: 6, y: 7 },
        ],
        direction: 'RIGHT',
      },
      {
        ...h2h.snakes[1],
        score: 6,
        pendingGrowth: 1,
        segments: [
          { x: 6, y: 8 },
          { x: 7, y: 8 },
          { x: 7, y: 9 },
          { x: 6, y: 9 },
        ],
        direction: 'LEFT',
      },
    ],
  };
  h2h = stepBotMatch(h2h, () => 0.7);
  assert.equal(h2h.snakes[0].alive, false);
  assert.equal(h2h.snakes[1].alive, false);
  assert.equal(h2h.snakes[0].score, 5);
  assert.equal(h2h.snakes[1].score, 6);
});

test('kill score transfer: simultaneous double-kill transfers both victims scores atomically', () => {
  let match = createInitialBotMatch(18, 18, 2);
  match = {
    ...match,
    snakes: [
      {
        ...match.snakes[0],
        score: 5,
        pendingGrowth: 1,
        segments: [
          { x: 7, y: 8 },
          { x: 6, y: 8 },
          { x: 5, y: 8 },
          { x: 4, y: 8 },
        ],
        direction: 'RIGHT',
      },
      {
        ...match.snakes[1],
        score: 4,
        pendingGrowth: 1,
        segments: [
          { x: 5, y: 7 },
          { x: 4, y: 7 },
          { x: 4, y: 6 },
          { x: 5, y: 6 },
          { x: 6, y: 6 },
          { x: 6, y: 7 },
        ],
        direction: 'DOWN', // walled in on left/right/up -> only (5, 8) open -> hits Player
      },
      {
        ...match.snakes[2],
        score: 6,
        pendingGrowth: 1,
        segments: [
          { x: 6, y: 9 },
          { x: 5, y: 9 },
          { x: 5, y: 10 },
          { x: 6, y: 10 },
          { x: 7, y: 10 },
          { x: 7, y: 9 },
        ],
        direction: 'UP', // walled in on left/right/down -> only (6, 8) open -> hits Player
      },
    ],
    foods: [
      {
        id: 1,
        x: 15,
        y: 15,
        color: '#3B82F6',
        highlightColor: '#93C5FD',
      },
    ],
  };

  match = stepBotMatch(match, () => 0.7);
  assert.equal(match.snakes[1].alive, false);
  assert.equal(match.snakes[2].alive, false);
  assert.equal(match.snakes[0].alive, true);
  assert.equal(match.snakes[0].score, 15); // 5 + 4 + 6
  assert.equal(match.status, 'player_won');
  assert.equal(match.lastTickEliminations.length, 2);
  assert.deepEqual(
    match.lastTickEliminations.map((ev) => ({
      killerId: ev.killerId,
      victimId: ev.victimId,
      isSelfCollision: ev.isSelfCollision,
      isHeadToHead: ev.isHeadToHead,
    })),
    [
      {
        killerId: 'player',
        victimId: 'bot-1',
        isSelfCollision: false,
        isHeadToHead: false,
      },
      {
        killerId: 'player',
        victimId: 'bot-2',
        isSelfCollision: false,
        isHeadToHead: false,
      },
    ],
  );
});

test('createInitialBotMatch supports 5 and 10 opponents with distinct skins and zero overlaps even on compact grids', () => {
  for (const [cols, rows, count] of [
    [36, 22, 5],
    [36, 22, 10],
    [14, 14, 10],
  ] as const) {
    const match = createInitialBotMatch(cols, rows, count, () => 0.42);
    assert.equal(match.snakes.length, count + 1);
    assert.equal(match.foods.length, count + 1);
    assert.equal(new Set(match.snakes.map((s) => s.id)).size, count + 1);
    assert.equal(new Set(match.snakes.map((s) => s.skinId)).size, count + 1);

    const occupied = new Set<string>();
    for (const s of match.snakes) {
      for (const seg of s.segments) {
        const key = `${seg.x},${seg.y}`;
        assert.equal(occupied.has(key), false, `Overlap at ${key} (${cols}x${rows})`);
        occupied.add(key);
      }
    }
    for (const f of match.foods) {
      const key = `${f.x},${f.y}`;
      assert.equal(occupied.has(key), false, `Food overlap at ${key}`);
      occupied.add(key);
    }
  }
});

test('advanceBotMatch exposes clean eliminations array distinguishing valid kills from self-collision', () => {
  let match = createInitialBotMatch(16, 16, 1, () => 0.5, 'fast');
  match = {
    ...match,
    snakes: [
      {
        ...match.snakes[0],
        pendingGrowth: 1,
        moveAccumulatorMs: 0,
        segments: [
          { x: 6, y: 5 },
          { x: 5, y: 5 },
          { x: 4, y: 5 },
          { x: 3, y: 5 },
          { x: 3, y: 4 },
          { x: 3, y: 3 },
        ],
        direction: 'RIGHT',
      },
      {
        ...match.snakes[1],
        pendingGrowth: 1,
        moveAccumulatorMs: 0,
        segments: [
          { x: 4, y: 4 },
          { x: 5, y: 4 },
          { x: 5, y: 3 },
          { x: 4, y: 3 },
        ],
        direction: 'DOWN',
      },
    ],
    foods: [
      {
        id: 1,
        x: 12,
        y: 12,
        color: '#3B82F6',
        highlightColor: '#93C5FD',
      },
    ],
  };

  const res = advanceBotMatch(match, 90, 100, 100, () => 0.7);
  assert.equal(res.eliminations.length, 1);
  assert.equal(res.eliminations[0].killerId, 'player');
  assert.equal(res.eliminations[0].victimId, 'bot-1');
  assert.equal(res.eliminations[0].victimIsBot, true);
  assert.equal(res.eliminations[0].isSelfCollision, false);
  assert.equal(res.eliminations[0].isHeadToHead, false);
});

test('Eternal Shield absorbs fatal rival collision in Level/Bot mode and triggers 18s cooldown', () => {
  let match = createInitialBotMatch(16, 16, 1, () => 0.5, 'medium');
  match = {
    ...match,
    snakes: [
      {
        ...match.snakes[0],
        moveAccumulatorMs: 0,
        segments: [
          { x: 4, y: 5 },
          { x: 3, y: 5 },
          { x: 2, y: 5 },
          { x: 1, y: 5 },
        ],
        direction: 'RIGHT',
      },
      {
        ...match.snakes[1],
        moveAccumulatorMs: 0,
        segments: [
          { x: 5, y: 4 },
          { x: 5, y: 5 },
          { x: 5, y: 6 },
          { x: 5, y: 7 },
        ],
        direction: 'UP',
      },
    ],
    foods: [
      { id: 1, x: 14, y: 14, color: '#3B82F6', highlightColor: '#93C5FD' },
    ],
  };

  // Player moves RIGHT into (5,5) (bot body) with Eternal Shield enabled
  const res = advanceBotMatch(match, 105, 100, 200, () => 0.7, { eternalShield: true });
  assert.equal(res.eternalShieldTriggered, true);
  assert.equal(res.state.snakes[0].alive, true);
  assert.ok((res.state.snakes[0].eternalShieldCooldownMs ?? 0) > 17000);
  assert.equal(res.state.status, 'playing');
});

test('enqueuePlayerBotMatchDirection supports 3-turn rapid cornering and preserves full accumulator rollover', () => {
  let match = createInitialBotMatch(24, 18, 2, () => 0.3, 'medium');
  match = enqueuePlayerBotMatchDirection(match, 'UP');
  match = enqueuePlayerBotMatchDirection(match, 'LEFT');
  match = enqueuePlayerBotMatchDirection(match, 'DOWN');
  match = enqueuePlayerBotMatchDirection(match, 'RIGHT');
  assert.deepEqual(match.snakes[0].directionQueue, ['UP', 'LEFT', 'DOWN']);

  // Advancing 140ms with interval 100ms should step once and carry ~40ms remainder cleanly
  const res = advanceBotMatch(match, 140, 100, 200, () => 0.5);
  assert.equal(res.state.snakes[0].direction, 'UP');
  assert.ok(
    Math.abs(res.state.snakes[0].moveAccumulatorMs - 40) < 1e-6,
    `Expected ~40ms carry-over, got ${res.state.snakes[0].moveAccumulatorMs}`,
  );
});

test('high-score multi-bot stress simulation runs cleanly for 200 frames without stalls or NaNs', () => {
  let match = createInitialBotMatch(38, 24, 5, () => 0.35, 'fast');
  match = {
    ...match,
    snakes: match.snakes.map((s, idx) => ({
      ...s,
      score: idx === 0 ? 10000 : 2500,
    })),
  };

  const t0 = performance.now();
  for (let frame = 0; frame < 200; frame++) {
    const res = advanceBotMatch(
      match,
      16,
      80,
      110,
      () => ((frame * 29) % 100) / 100,
      { infiniteMagnet: true, infiniteShield: true, tripleFruit: true },
    );
    match = res.state;
    if (match.status !== 'playing') break;
    assert.ok(Number.isFinite(match.snakes[0].moveAccumulatorMs));
  }
  const elapsedMs = performance.now() - t0;
  assert.ok(elapsedMs < 2500, `200 multi-bot frames took too long: ${elapsedMs}ms`);
});

