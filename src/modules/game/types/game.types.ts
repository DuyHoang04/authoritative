import { TankTypeId } from "./tank-types";

export interface Vector2 {
    x: number;
    y: number;
}
// item
export type ItemType = 'health' | 'ammo' | 'shield';



export interface Item {
    id: string;
    position: Vector2;
    radius: number;
    type: ItemType;
    expiresAt?: number;
}

export interface Tank {
    id: string;
    position: Vector2;
    direction: number;
    speed: number;
    hp: number;
    lastUpdateTime: number;

    // match stats
    score: number;
    kills: number;
    deaths: number;
    isDead: boolean;
    respawnAt?: number;

    // ammo & reload
    ammo: number;
    maxAmmo: number;
    isReloading: boolean;
    reloadUntil?: number;
    lastShotAt?: number;

    shieldUntil?: number;

    // dash/lướt
    isDashing: boolean;
    dashUntil?: number;
    dashCooldownUntil?: number;

    // weapon
    weaponCode: string;

    // tank type - loại tank
    tankTypeId: TankTypeId;
    tankTypeName: string;
}

export interface Bullet {
    id: string;
    ownerId: string;
    position: Vector2;
    direction: number;
    speed: number;
    createdAt: number;

    damage: number
}

export interface Obstacle {
    id: string;
    position: Vector2;
    width: number;
    height: number;
    type: 'wall' | 'box';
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

export interface MatchState {
    id: string;
    isActive: boolean;
    startedAt: number;
    finishedAt?: number;
    targetScore: number;
}

export interface GameRoom {
    tanks: Map<string, Tank>;
    bullets: Map<string, Bullet>;
    obstacles: Map<string, Obstacle>;
    items: Map<string, Item>;
    inputs: Map<string, PlayerInput>;
    listeners: ((state: any) => void)[];
    match: MatchState;
}
