export const GAME_CONSTANTS = {
    // game loop
    TICK_RATE: 30,

    // map dimensions
    MAP_WIDTH: 800,
    MAP_HEIGHT: 380,

    // tank
    TANK_RADIUS: 18,
    TANK_SPEED: 100,

    // bullet
    BULLET_RADIUS: 4,
    BULLET_SPEED: 200,

    // gameplay
    RESPAWN_DELAY_MS: 10_000,
    SNAPSHOT_INTERVAL_MS: 1000 / 20,

    // items
    MAX_ITEMS_PER_ROOM: 4,
    ITEM_RADIUS: 12,
    ITEM_RESPAWN_INTERVAL_MS: 5_000,
    ITEM_LIFETIME_MS: 25_000,
    SHIELD_DURATION_MS: 5_000,

    // dash
    DASH_SPEED_MULTIPLIER: 2.5,
    DASH_DURATION_MS: 300,
    DASH_COOLDOWN_MS: 3_000,
} as const;
