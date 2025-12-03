// src/game/game.service.ts
import { Injectable, Logger } from '@nestjs/common';
import { Bullet, Obstacle, PlayerInput, Tank, Item, ItemType } from './game.types';
import { randomUUID } from 'crypto';
import { MatchService } from 'src/match/match.service';
import { MapService } from './map.service';

interface GameRoom {
    tanks: Map<string, Tank>;
    bullets: Map<string, Bullet>;
    obstacles: Map<string, Obstacle>;
    items: Map<string, Item>;
    inputs: Map<string, PlayerInput>;
    listeners: ((state: any) => void)[];
    match: MatchState;
}

interface MatchState {
    id: string;
    isActive: boolean;
    startedAt: number;
    finishedAt?: number;
    targetScore: number;
}

@Injectable()
export class GameService {
    private readonly logger = new Logger(GameService.name);
    private rooms: Map<string, GameRoom> = new Map();
    private lastSnapshotAt: Map<string, number> = new Map();
    private lastItemSpawnAt: Map<string, number> = new Map(); // check item

    private readonly TICK_RATE = 30;
    private readonly MAP_WIDTH = 800;
    private readonly MAP_HEIGHT = 380;
    private readonly TANK_RADIUS = 18;
    private readonly TANK_SPEED = 100;
    private readonly BULLET_RADIUS = 4;
    private readonly BULLET_DAMAGE = 25;
    private readonly SNAPSHOT_INTERVAL_MS = 1000 / 20;
    private readonly RESPAWN_DELAY_MS = 10_000;
    private readonly SHOT_COOLDOWN_MS = 400;
    private readonly MAX_AMMO = 20;
    private readonly RELOAD_TIME_MS = 3_000;

    private readonly MAX_ITEMS_PER_ROOM = 4;
    private readonly ITEM_RADIUS = 12;
    private readonly ITEM_RESPAWN_INTERVAL_MS = 5_000;   // 5s spawn 1 cái nếu thiếu
    private readonly ITEM_LIFETIME_MS = 25_000;          // 25s tự biến mất
    private readonly SHIELD_DURATION_MS = 5_000;

    private readonly DASH_SPEED_MULTIPLIER = 2.5;  // tốc độ tăng 2.5 lần
    private readonly DASH_DURATION_MS = 300;        // dash trong 300ms
    private readonly DASH_COOLDOWN_MS = 3_000;      // cooldown 3 giây

    constructor(private matchService: MatchService, private mapService: MapService) {
        const tickMs = 1000 / this.TICK_RATE;
        setInterval(() => this.tickAllRooms(), tickMs);
        this.logger.log(`Game loop started at ${this.TICK_RATE} ticks per second`);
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
        this.lastItemSpawnAt.set(roomId, Date.now());
        this.logger.log(`Created game room: ${roomId}`);
    }

    deleteRoom(roomId: string) {
        this.rooms.delete(roomId);
        this.lastSnapshotAt.delete(roomId);
        this.lastItemSpawnAt.delete(roomId);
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

        const tank: Tank = {
            id: userId,
            position: this.randomSpawnPosition(),
            direction: 0,
            speed: this.TANK_SPEED,
            hp: 100,
            lastUpdateTime: Date.now(),
            score: 0,
            kills: 0,
            deaths: 0,
            isDead: false,
            respawnAt: undefined,
            maxAmmo: this.MAX_AMMO,
            ammo: this.MAX_AMMO,
            isReloading: false,
            reloadUntil: undefined,
            lastShotAt: 0,

            shieldUntil: undefined, // shield

            isDashing: false,
            dashUntil: undefined,
            dashCooldownUntil: undefined,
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
        const dt = 1 / this.TICK_RATE;
        const now = Date.now();

        for (const [roomId, room] of this.rooms) {
            this.updateRoom(roomId, room, dt, now);
        }
    }

     private updateRoom(roomId: string, room: GameRoom, dt: number, now: number) {
        if (!room.match.isActive) {
            const lastSnap = this.lastSnapshotAt.get(roomId) ?? 0;
            if (now - lastSnap >= this.SNAPSHOT_INTERVAL_MS) {
                this.broadcastState(roomId, room, now);
                this.lastSnapshotAt.set(roomId, now);
            }
            return;
        }

        // hồi sinh
        for (const tank of room.tanks.values()) {
            if (tank.isDead && tank.respawnAt && now >= tank.respawnAt) {
                tank.position = this.randomSpawnPosition();
                tank.hp = 100;
                tank.isDead = false;
                tank.respawnAt = undefined;
                tank.ammo = tank.maxAmmo;
                tank.isReloading = false;
                tank.reloadUntil = undefined;
                tank.shieldUntil = undefined;
            }
        }

        // nạp đạn
        for (const tank of room.tanks.values()) {
            if (tank.isReloading && tank.reloadUntil && now >= tank.reloadUntil) {
                tank.isReloading = false;
                tank.reloadUntil = undefined;
                tank.ammo = tank.maxAmmo;
            }
        }

        // kết thúc dash
        for (const tank of room.tanks.values()) {
            if (tank.isDashing && tank.dashUntil && now >= tank.dashUntil) {
                tank.isDashing = false;
                tank.dashUntil = undefined;
            }
        }

        // di chuyển + bắn
        for (const [userId, tank] of room.tanks) {
            if (tank.isDead) continue;
            const input = room.inputs.get(userId);
            if (!input) continue;
            this.applyInputToTank(room, tank, input, dt, now);
        }

        // bắn(có vật cản...)
        for (const [id, bullet] of room.bullets) {
            bullet.position.x += Math.cos(bullet.direction) * bullet.speed * dt;
            bullet.position.y += Math.sin(bullet.direction) * bullet.speed * dt;

            if (
                bullet.position.x < 0 ||
                bullet.position.y < 0 ||
                bullet.position.x > this.MAP_WIDTH ||
                bullet.position.y > this.MAP_HEIGHT
            ) {
                room.bullets.delete(id);
            }

            if (this.checkBulletObstacleCollision(room, bullet)) {
                room.bullets.delete(id);
            }
        }

        // đạn bắn trúng tank
        this.handleBulletCollisions(room, now, roomId);

        // tank nhặt item
        this.handleItemPickups(room, now);

        // check item
        this.updateItems(roomId, room, now);

        const lastSnap = this.lastSnapshotAt.get(roomId) ?? 0;
        if (now - lastSnap >= this.SNAPSHOT_INTERVAL_MS) {
            this.broadcastState(roomId, room, now);
            this.lastSnapshotAt.set(roomId, now);
        }

        for (const [userId, tank] of room.tanks) {
            if (this.isBot(userId) && !tank.isDead && room.match.isActive) {
                const botInput = this.computeBotInput(room, tank, dt, now);
                room.inputs.set(userId, botInput);
            }
        }

        // xử lý applyInput cho  tank (người + bot)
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
        // Xử lý dash
        if (input.dash && !tank.isDashing && (!tank.dashCooldownUntil || now >= tank.dashCooldownUntil)) {
            tank.isDashing = true;
            tank.dashUntil = now + this.DASH_DURATION_MS;
            tank.dashCooldownUntil = now + this.DASH_COOLDOWN_MS;
        }

        let dx = 0, dy = 0;

        if (input.up) dy -= 1;
        if (input.down) dy += 1;
        if (input.left) dx -= 1;
        if (input.right) dx += 1;

        const len = Math.hypot(dx, dy);
        if (len > 0) {
            dx /= len;
            dy /= len;
        }

        const oldX = tank.position.x;
        const oldY = tank.position.y;

        // Áp dụng tốc độ (có dash thì tăng lên)
        const speedMultiplier = tank.isDashing ? this.DASH_SPEED_MULTIPLIER : 1;
        tank.position.x += dx * tank.speed * speedMultiplier * dt;
        tank.position.y += dy * tank.speed * speedMultiplier * dt;

        tank.position.x = Math.max(this.TANK_RADIUS, Math.min(this.MAP_WIDTH - this.TANK_RADIUS, tank.position.x));
        tank.position.y = Math.max(this.TANK_RADIUS, Math.min(this.MAP_HEIGHT - this.TANK_RADIUS, tank.position.y));

        if (this.checkTankObstacleCollision(room, tank)) {
            tank.position.x = oldX;
            tank.position.y = oldY;
        }

        const ROT_SPEED = Math.PI;
        if (input.rotateLeft) tank.direction -= ROT_SPEED * dt;
        if (input.rotateRight) tank.direction += ROT_SPEED * dt;

        if (input.shoot && !tank.isDead) {
            const nowMs = now;
            const sinceLastShot = nowMs - (tank.lastShotAt ?? 0);

            if (
                !tank.isReloading &&
                tank.ammo > 0 &&
                sinceLastShot >= this.SHOT_COOLDOWN_MS
            ) {
                this.spawnBullet(room, tank);
                tank.ammo -= 1;
                tank.lastShotAt = nowMs;

                if (tank.ammo <= 0) {
                    tank.isReloading = true;
                    tank.reloadUntil = nowMs + this.RELOAD_TIME_MS;
                }
            }
        }

        tank.lastUpdateTime = now;
    }

    private spawnBullet(room: GameRoom, tank: Tank) {
        const bulletId = randomUUID();
        const offset = this.TANK_RADIUS + 8;

        const bullet: Bullet = {
            id: bulletId,
            ownerId: tank.id,
            direction: tank.direction,
            position: {
                x: tank.position.x + Math.cos(tank.direction) * offset,
                y: tank.position.y + Math.sin(tank.direction) * offset,
            },
            speed: 200,
            createdAt: Date.now(),
        };

        room.bullets.set(bulletId, bullet);
    }

    private handleBulletCollisions(room: GameRoom, now: number, roomId: string) {
        for (const [bulletId, bullet] of room.bullets) {
            for (const [userId, tank] of room.tanks) {
                if (bullet.ownerId === userId) continue;
                if (tank.isDead) continue;

                const dx = bullet.position.x - tank.position.x;
                const dy = bullet.position.y - tank.position.y;
                const distSq = dx * dx + dy * dy;
                const hitDist = this.TANK_RADIUS + this.BULLET_RADIUS;

                // bắn trúng
                if (distSq <= hitDist * hitDist) {
                    // bắn trúng bay khiên
                    if (tank.shieldUntil && now <= tank.shieldUntil) {
                        tank.shieldUntil = undefined;
                        room.bullets.delete(bulletId);
                        break;
                    }
                    tank.hp -= this.BULLET_DAMAGE;
                    room.bullets.delete(bulletId);

                    if (tank.hp <= 0 && !tank.isDead) {
                        tank.hp = 0;
                        tank.isDead = true;
                        tank.deaths++;
                        tank.respawnAt = now + this.RESPAWN_DELAY_MS;
                        tank.ammo = 0;
                        tank.isReloading = false;
                        tank.reloadUntil = undefined;

                        const killer = room.tanks.get(bullet.ownerId);
                        if (killer) {
                            killer.kills++;
                            killer.score++;

                            if (killer.score >= room.match.targetScore && room.match.isActive) {
                                this.finishMatch(roomId, room, killer.id, now);
                            }
                        }
                    }
                    break;
                }
            }
        }
    }

    private randomSpawnPosition() {
        const map = this.mapService.getDefaultMap();
        if (map && map.spawnPoints.length > 0) {
            const idx = Math.floor(Math.random() * map.spawnPoints.length);
            return { ...map.spawnPoints[idx] };
        }

        const m = this.TANK_RADIUS + 10;
        return {
            x: m + Math.random() * (this.MAP_WIDTH - m * 2),
            y: m + Math.random() * (this.MAP_HEIGHT - m * 2),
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
            .filter((t) => !this.isBot(t.id))         // 👈 bỏ bot
            .map((t) => ({
                userId: t.id,
                kills: t.kills,
                deaths: t.deaths,
                score: t.score,
            }));

        // Nếu winner là bot thì chọn human có score cao nhất để ghi vào DB
        let dbWinnerId = winnerUserId;
        if (this.isBot(winnerUserId)) {
            let best: Tank | null = null;
            for (const [uid, t] of room.tanks) {
                if (this.isBot(uid)) continue;
                if (!best || (t.score ?? 0) > (best.score ?? 0)) best = t;
            }
            if (best) dbWinnerId = best.id;
        }

        await this.matchService.finishMatch(room.match.id, dbWinnerId, stats);

        this.logger.log(
            `Match ${room.match.id} in room ${roomId} ended. Winner(human or mapped): ${dbWinnerId}`,
        );
    }


    // cập nhật state trận
    private broadcastState(roomId: string, room: GameRoom, now: number) {
        const state = {
            tanks: Array.from(room.tanks.values()),
            bullets: Array.from(room.bullets.values()),
            obstacles: Array.from(room.obstacles.values()),
            items: Array.from(room.items.values()),
            serverTime: now,
            map: {
                width: this.MAP_WIDTH,
                height: this.MAP_HEIGHT,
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

    private checkTankObstacleCollision(room: GameRoom, tank: Tank): boolean {
        for (const obstacle of room.obstacles.values()) {
            if (this.circleRectCollision(
                tank.position.x,
                tank.position.y,
                this.TANK_RADIUS,
                obstacle.position.x,
                obstacle.position.y,
                obstacle.width,
                obstacle.height
            )) {
                return true;
            }
        }
        return false;
    }

    private checkBulletObstacleCollision(room: GameRoom, bullet: Bullet): boolean {
        for (const obstacle of room.obstacles.values()) {
            if (this.circleRectCollision(
                bullet.position.x,
                bullet.position.y,
                this.BULLET_RADIUS,
                obstacle.position.x,
                obstacle.position.y,
                obstacle.width,
                obstacle.height
            )) {
                return true;
            }
        }
        return false;
    }

    private circleRectCollision(
        cx: number,
        cy: number,
        radius: number,
        rectX: number,
        rectY: number,
        rectWidth: number,
        rectHeight: number
    ): boolean {
        const halfWidth = rectWidth / 2;
        const halfHeight = rectHeight / 2;

        const closestX = Math.max(rectX - halfWidth, Math.min(cx, rectX + halfWidth));
        const closestY = Math.max(rectY - halfHeight, Math.min(cy, rectY + halfHeight));

        const dx = cx - closestX;
        const dy = cy - closestY;
        const distanceSquared = dx * dx + dy * dy;

        return distanceSquared <= radius * radius;
    }

    private isBot(userId: string) {
        return userId.startsWith('bot-');
    }


    private computeBotInput(
        room: GameRoom,
        bot: Tank,
        dt: number,
        now: number,
    ): PlayerInput {
        // Tìm player người thật gần nhất
        let target: Tank | null = null;
        let bestDistSq = Infinity;

        for (const [uid, t] of room.tanks) {
            if (this.isBot(uid) || t.isDead) continue;
            const dx = t.position.x - bot.position.x;
            const dy = t.position.y - bot.position.y;
            const d2 = dx * dx + dy * dy;
            if (d2 < bestDistSq) {
                bestDistSq = d2;
                target = t;
            }
        }

        const input: PlayerInput = {
            up: false,
            down: false,
            left: false,
            right: false,
            rotateLeft: false,
            rotateRight: false,
            shoot: false,
            dash: false,
        };

        if (!target) return input; // không có ai → đứng im

        const dx = target.position.x - bot.position.x;
        const dy = target.position.y - bot.position.y;
        const dist = Math.sqrt(bestDistSq);

        // khoảng cách với tank player
        const IDEAL_DIST = 180;
        const DIST_TOL = 40; // cho phép dao động ±40

        // di chuyển
        if (dist > IDEAL_DIST + DIST_TOL) {
            // xa ⇒ tiến lại gần (đuổi nhẹ thôi)
            if (Math.abs(dx) > 5) {
                if (dx > 0) input.right = true;
                else input.left = true;
            }
            if (Math.abs(dy) > 5) {
                if (dy > 0) input.down = true;
                else input.up = true;
            }
        } else if (dist < IDEAL_DIST - DIST_TOL) {
            // gần ⇒ lùi ra xa
            if (Math.abs(dx) > 5) {
                if (dx > 0) input.left = true;
                else input.right = true;
            }
            if (Math.abs(dy) > 5) {
                if (dy > 0) input.up = true;
                else input.down = true;
            }
        } else {
            // Đang trong khoảng đẹp ⇒ thỉnh thoảng mới nhúc nhích
            if (Math.random() < 0.02) {
                // 2% tick random i chuyển
                if (Math.random() < 0.5) input.left = true;
                else input.right = true;
            }
        }

        // xoay pháo
        const desiredAngle = Math.atan2(dy, dx);
        let diff = desiredAngle - bot.direction;
        while (diff > Math.PI) diff -= 2 * Math.PI;
        while (diff < -Math.PI) diff += 2 * Math.PI;

        const ROT_EPS = 0.15; // cho xoay chậm hơn
        if (diff > ROT_EPS) input.rotateRight = true;
        else if (diff < -ROT_EPS) input.rotateLeft = true;

        // ========== BẮN ==========
        // Bot chỉ bắn khi:
        //  - Hướng tương đối đúng
        //  - Khoảng cách trong range đẹp
        //  - Và có random để nó bắn hụt / không bắn
        const AIM_EPS = 0.25;
        const MIN_SHOOT_DIST = 120;
        const MAX_SHOOT_DIST = 260;

        if (
            Math.abs(diff) < AIM_EPS &&
            dist > MIN_SHOOT_DIST &&
            dist < MAX_SHOOT_DIST
        ) {
            // 50% tick mới bắn ⇒ ngu hơn
            if (Math.random() < 0.5) {
                input.shoot = true;
            }
        }

        return input;
    }


    // ITEM

    private updateItems(roomId: string, room: GameRoom, now: number) {
        // delete các item hết time
        for (const [id, item] of room.items) {
            if (item.expiresAt && item.expiresAt <= now) {
                room.items.delete(id);
            }
        }

        const lastSpawn = this.lastItemSpawnAt.get(roomId) ?? 0;
        if (room.items.size >= this.MAX_ITEMS_PER_ROOM) return;
        if (now - lastSpawn < this.ITEM_RESPAWN_INTERVAL_MS) return;

        if (this.spawnRandomItem(room, now)) {
            this.lastItemSpawnAt.set(roomId, now);
        }
    }

    private spawnRandomItem(room: GameRoom, now: number): boolean {
        let attempts = 0;
        while (attempts < 20) {
            const pos = this.randomSpawnPosition();
            const type = this.randomItemType();

            const item: Item = {
                id: randomUUID(),
                position: pos,
                radius: this.ITEM_RADIUS,
                type,
                expiresAt: now + this.ITEM_LIFETIME_MS,
            };

            if (this.isItemColliding(room, item)) {
                attempts++;
                continue;
            }

            room.items.set(item.id, item);
            return true;
        }
        return false;
    }

    private randomItemType(): ItemType {
        const r = Math.random();
        if (r < 0.4) return 'health';  // 40% heal
        if (r < 0.8) return 'ammo';    // 40% đạn
        return 'shield';              // 20% shield
    }


    private isItemColliding(room: GameRoom, item: Item): boolean {
        // tránh ko gen ở chỗ vật cản
        for (const obstacle of room.obstacles.values()) {
            if (
                this.circleRectCollision(
                    item.position.x,
                    item.position.y,
                    item.radius,
                    obstacle.position.x,
                    obstacle.position.y,
                    obstacle.width,
                    obstacle.height,
                )
            ) {
                return true;
            }
        }
        return false;
    }

    // nhặt item
    private handleItemPickups(room: GameRoom, now: number) {
        for (const tank of room.tanks.values()) {
            if (tank.isDead) continue;

            for (const [itemId, item] of room.items) {
                const dx = item.position.x - tank.position.x;
                const dy = item.position.y - tank.position.y;
                const distSq = dx * dx + dy * dy;
                const pickDist = this.TANK_RADIUS + item.radius;

                if (distSq <= pickDist * pickDist) {
                    this.applyItemEffect(tank, item.type, now);
                    room.items.delete(itemId);
                }
            }
        }
    }

    // acive hiệu ứng
    private applyItemEffect(tank: Tank, type: ItemType, now: number) {
        switch (type) {
            case 'health':
                tank.hp = Math.min(100, tank.hp + 40);
                break;
            case 'ammo':
                tank.ammo = tank.maxAmmo;
                tank.isReloading = false;
                tank.reloadUntil = undefined;
                break;
            case 'shield':
                tank.shieldUntil = now + this.SHIELD_DURATION_MS;
                break;
        }
    }

}
