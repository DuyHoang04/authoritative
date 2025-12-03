export interface Vector2 {
    x: number;
    y: number;
}

export type ItemType = 'health' | 'ammo' | 'shield';

export interface Item {
    id: string;
    position: Vector2;
    radius: number;
    type: ItemType;
    expiresAt?: number;
}

export interface Tank {
    id: string;          // userId
    position: Vector2;
    direction: number;   // radian
    speed: number;
    hp: number;
    lastUpdateTime: number;

    // match stats
    score: number;
    kills: number;
    deaths: number;
    isDead: boolean;
    respawnAt?: number;

    // 🔫 ammo & reload
    ammo: number;            // số đạn hiện tại
    maxAmmo: number;         // tối đa 1 băng
    isReloading: boolean;    // đang reload thì không bắn
    reloadUntil?: number;    // timestamp ms, khi nào reload xong
    lastShotAt?: number;     // lần bắn gần nhất, để cooldown

    shieldUntil?: number;

    // 🏃 dash/lướt
    isDashing: boolean;          // đang lướt
    dashUntil?: number;          // timestamp ms, khi nào lướt xong
    dashCooldownUntil?: number;  // timestamp ms, khi nào có thể lướt lại
}

export interface Bullet {
    id: string;
    ownerId: string;     // userId đã bắn
    position: Vector2;
    direction: number;
    speed: number;
    createdAt: number;
}

export interface Obstacle {
    id: string;
    position: Vector2;      // tọa độ trung tâm
    width: number;
    height: number;
    type: 'wall' | 'box';   // loại chướng ngại vật
}

export interface PlayerInput {
    up: boolean;
    down: boolean;
    left: boolean;
    right: boolean;
    rotateLeft: boolean;
    rotateRight: boolean;
    shoot: boolean;
    dash: boolean;
}
