import { Injectable, Logger } from '@nestjs/common';
import { GameRoom, PlayerInput, Tank } from '../types/game.types';
import { GAME_CONSTANTS } from '../constants/game.constants';
import { MatchService } from '../../match/match.service';
import { MapService } from './map.service';
import { WeaponService } from '../../weapon/weapon.service';
import { CollisionService } from './collision.service';
import { BotAIService } from './bot-ai.service';
import { MovementService } from './movement.service';
import { CombatService } from './combat.service';
import { ItemManagementService } from './item-management.service';
import { getRandomTankType } from 'src/helper/randomTank';

@Injectable()
export class GameService {
    private readonly logger = new Logger(GameService.name);
    private rooms: Map<string, GameRoom> = new Map();
    private lastSnapshotAt: Map<string, number> = new Map();

    constructor(
        private matchService: MatchService,
        private mapService: MapService,
        private readonly weaponService: WeaponService,
        private readonly collisionService: CollisionService,
        private readonly botAIService: BotAIService,
        private readonly movementService: MovementService,
        private readonly combatService: CombatService,
        private readonly itemManagementService: ItemManagementService,

    ) {
        const tickMs = 1000 / GAME_CONSTANTS.TICK_RATE;
        setInterval(() => this.tickAllRooms(), tickMs);
        this.logger.log(`Game loop started at ${GAME_CONSTANTS.TICK_RATE} ticks per second`);
    }

    async createRoom(roomId: string) {
        if (this.rooms.has(roomId)) return;

        const match = await this.matchService.createMatch(roomId, 3);
        const map = this.mapService.getDefaultMap();

        if (!map) {
            throw new Error('No default map loaded');
        }

        const room: GameRoom = {
            tanks: new Map(),
            bullets: new Map(),
            obstacles: new Map(),
            inputs: new Map(),
            items: new Map(),
            listeners: [],
            match: {
                id: match.id,
                isActive: true,
                startedAt: Date.now(),
                targetScore: match.targetScore,
            },
        };

        for (const o of map.obstacles) {
            room.obstacles.set(o.id, {
                id: o.id,
                position: { x: o.x, y: o.y },
                width: o.width,
                height: o.height,
                type: o.type,
            });
        }

        this.rooms.set(roomId, room);
        this.lastSnapshotAt.set(roomId, Date.now());
        this.logger.log(`Created game room: ${roomId}`);
    }

    deleteRoom(roomId: string) {
        this.rooms.delete(roomId);
        this.lastSnapshotAt.delete(roomId);
        this.itemManagementService.deleteRoomData(roomId);
        this.logger.log(`Deleted game room: ${roomId}`);
    }

    addListener(roomId: string, listener: (state: any) => void) {
        const room = this.rooms.get(roomId);
        if (!room) return;
        room.listeners.push(listener);
    }

    joinRoom(roomId: string, userId: string) {
        const room = this.rooms.get(roomId);
        if (!room) {
            this.logger.warn(`joinRoom(): room ${roomId} not found`);
            return;
        }

        if (room.tanks.has(userId)) return;

        const tankType = getRandomTankType();

        const weapon = this.weaponService.getByCode(tankType.defaultWeaponCode);

        if (!weapon) {
            this.logger.warn(`joinRoom(): weapon ${tankType.defaultWeaponCode} not found`);
            return;
        }

        const tank: Tank = {
            id: userId,
            position: this.randomSpawnPosition(),
            direction: 0,
            speed: tankType.moveSpeed,
            hp: tankType.maxHp,
            lastUpdateTime: Date.now(),
            score: 0,
            kills: 0,
            deaths: 0,
            isDead: false,
            respawnAt: undefined,
            maxAmmo: weapon.maxAmmo,
            ammo: weapon.maxAmmo,
            isReloading: false,
            reloadUntil: undefined,
            lastShotAt: 0,
            shieldUntil: undefined,
            isDashing: false,
            dashUntil: undefined,
            dashCooldownUntil: undefined,
            weaponCode: weapon.code,

            tankTypeId: tankType.id,
            tankTypeName: tankType.name,
        };

        room.tanks.set(userId, tank);
        room.inputs.set(userId, {
            up: false,
            down: false,
            left: false,
            right: false,
            rotateLeft: false,
            rotateRight: false,
            shoot: false,
            dash: false,
        });

        this.logger.log(`User ${userId} joined game room ${roomId}`);
    }

    leaveRoom(roomId: string, userId: string) {
        const room = this.rooms.get(roomId);
        if (!room) return;

        room.tanks.delete(userId);
        room.inputs.delete(userId);

        for (const [bulletId, bullet] of room.bullets) {
            if (bullet.ownerId === userId) {
                room.bullets.delete(bulletId);
            }
        }

        this.logger.log(`User ${userId} left game room ${roomId}`);

        if (room.tanks.size === 0 && room.listeners.length === 0) {
            this.deleteRoom(roomId);
        }
    }

    updateInput(roomId: string, userId: string, input: PlayerInput) {
        const room = this.rooms.get(roomId);
        if (!room) return;

        if (!room.inputs.has(userId)) return;
        room.inputs.set(userId, input);
    }

    private tickAllRooms() {
        const dt = 1 / GAME_CONSTANTS.TICK_RATE;
        const now = Date.now();

        for (const [roomId, room] of this.rooms) {
            this.updateRoom(roomId, room, dt, now);
        }
    }

    private updateRoom(roomId: string, room: GameRoom, dt: number, now: number) {
        if (!room.match.isActive) {
            const lastSnap = this.lastSnapshotAt.get(roomId) ?? 0;
            if (now - lastSnap >= GAME_CONSTANTS.SNAPSHOT_INTERVAL_MS) {
                this.broadcastState(roomId, room, now);
                this.lastSnapshotAt.set(roomId, now);
            }
            return;
        }

        // Respawn tanks
        for (const tank of room.tanks.values()) {
            this.combatService.handleRespawn(tank, now, () => this.randomSpawnPosition());
        }

        // Reload
        for (const tank of room.tanks.values()) {
            this.combatService.handleReload(tank, now);
        }

        // Kết thúc dash
        for (const tank of room.tanks.values()) {
            this.movementService.updateDashStatus(tank, now);
        }

        // Di chuyển + bắn (players)
        for (const [userId, tank] of room.tanks) {
            if (tank.isDead) continue;
            const input = room.inputs.get(userId);
            if (!input) continue;
            this.applyInputToTank(room, tank, input, dt, now);
        }

        // Update bullets
        this.combatService.updateBullets(room, dt);

        // Bullet collisions
        const winnerId = this.combatService.handleBulletCollisions(
            room,
            now,
            room.match.targetScore
        );
        if (winnerId && room.match.isActive) {
            this.finishMatch(roomId, room, winnerId, now);
        }

        // Tank nhặt item
        this.itemManagementService.handleItemPickups(room, now);

        // Update items
        this.itemManagementService.updateItems(roomId, room, now, () => this.randomSpawnPosition());

        // Broadcast state
        const lastSnap = this.lastSnapshotAt.get(roomId) ?? 0;
        if (now - lastSnap >= GAME_CONSTANTS.SNAPSHOT_INTERVAL_MS) {
            this.broadcastState(roomId, room, now);
            this.lastSnapshotAt.set(roomId, now);
        }

        // Bot AI
        for (const [userId, tank] of room.tanks) {
            if (this.botAIService.isBot(userId) && !tank.isDead && room.match.isActive) {
                const botInput = this.botAIService.computeBotInput(room, tank, dt, now);
                room.inputs.set(userId, botInput);
            }
        }

        // Apply input cho tanks (người + bot)
        for (const [userId, tank] of room.tanks) {
            if (tank.isDead) continue;
            const input = room.inputs.get(userId);
            if (!input) continue;
            this.applyInputToTank(room, tank, input, dt, now);
        }
    }

    private applyInputToTank(
        room: GameRoom,
        tank: Tank,
        input: PlayerInput,
        dt: number,
        now: number,
    ) {
        // di chuyen
        this.movementService.applyMovementInput(room, tank, input, dt, now);

        // bắn
        this.combatService.handleShooting(room, tank, input, now);

        tank.lastUpdateTime = now;
    }

    private randomSpawnPosition() {
        const map = this.mapService.getDefaultMap();
        if (map && map.spawnPoints.length > 0) {
            const idx = Math.floor(Math.random() * map.spawnPoints.length);
            return { ...map.spawnPoints[idx] };
        }

        const m = GAME_CONSTANTS.TANK_RADIUS + 10;
        return {
            x: m + Math.random() * (GAME_CONSTANTS.MAP_WIDTH - m * 2),
            y: m + Math.random() * (GAME_CONSTANTS.MAP_HEIGHT - m * 2),
        };
    }

    private async finishMatch(
        roomId: string,
        room: GameRoom,
        winnerUserId: string,
        now: number,
    ) {
        room.match.isActive = false;
        room.match.finishedAt = now;

        const stats = Array.from(room.tanks.values())
            .filter((t) => !this.botAIService.isBot(t.id))
            .map((t) => ({
                userId: t.id,
                kills: t.kills,
                deaths: t.deaths,
                score: t.score,
            }));

        // Nếu winner là bot thì chọn human có score cao nhất
        let dbWinnerId = winnerUserId;
        if (this.botAIService.isBot(winnerUserId)) {
            let best: Tank | null = null;
            for (const [uid, t] of room.tanks) {
                if (this.botAIService.isBot(uid)) continue;
                if (!best || (t.score ?? 0) > (best.score ?? 0)) best = t;
            }
            if (best) dbWinnerId = best.id;
        }

        await this.matchService.finishMatch(room.match.id, dbWinnerId, stats);

        this.logger.log(
            `Match ${room.match.id} in room ${roomId} ended. Winner(human or mapped): ${dbWinnerId}`,
        );
    }

    private broadcastState(roomId: string, room: GameRoom, now: number) {
        const state = {
            tanks: Array.from(room.tanks.values()),
            bullets: Array.from(room.bullets.values()),
            obstacles: Array.from(room.obstacles.values()),
            items: Array.from(room.items.values()),
            serverTime: now,
            map: {
                width: GAME_CONSTANTS.MAP_WIDTH,
                height: GAME_CONSTANTS.MAP_HEIGHT,
            },
            match: {
                id: room.match.id,
                isActive: room.match.isActive,
                targetScore: room.match.targetScore,
                startedAt: room.match.startedAt,
                finishedAt: room.match.finishedAt ?? null,
            },
        };

        for (const listener of room.listeners) {
            listener(state);
        }
    }

    // đổi súng
    async changeWeapon(roomId: string, userId: string, weaponCode: string) {
        const room = this.rooms.get(roomId);
        if (!room) return;

        const tank = room.tanks.get(userId);
        if (!tank) return;

        const weapon = this.weaponService.getByCode(weaponCode);
        if (!weapon) return;

        tank.weaponCode = weaponCode;

        tank.maxAmmo = weapon.maxAmmo;
        tank.ammo = weapon.maxAmmo;
        tank.isReloading = false;
        tank.reloadUntil = undefined;
        tank.lastShotAt = 0;

        this.logger.log(
            `User ${userId} in room ${roomId} switched weapon to ${weapon.code}`,
        );
    }
}
