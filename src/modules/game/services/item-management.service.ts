import { Injectable } from '@nestjs/common';
import { Tank, Item, ItemType, GameRoom } from '../types/game.types';
import { GAME_CONSTANTS } from '../constants/game.constants';
import { CollisionService } from './collision.service';
import { randomUUID } from 'crypto';

@Injectable()
export class ItemManagementService {
    private lastItemSpawnAt: Map<string, number> = new Map();

    constructor(private readonly collisionService: CollisionService) { }

    // update items: cleanup expired + spawn new items
    updateItems(
        roomId: string,
        room: GameRoom,
        now: number,
        randomSpawnFn: () => { x: number; y: number }
    ): void {
        // delete các item hết time
        for (const [id, item] of room.items) {
            if (item.expiresAt && item.expiresAt <= now) {
                room.items.delete(id);
            }
        }

        // spawn item mới nếu thiếu
        const lastSpawn = this.lastItemSpawnAt.get(roomId) ?? 0;
        if (room.items.size >= GAME_CONSTANTS.MAX_ITEMS_PER_ROOM) return;
        if (now - lastSpawn < GAME_CONSTANTS.ITEM_RESPAWN_INTERVAL_MS) return;

        if (this.spawnRandomItem(room, now, randomSpawnFn)) {
            this.lastItemSpawnAt.set(roomId, now);
        }
    }

    // spawn 1 item random
    private spawnRandomItem(
        room: GameRoom,
        now: number,
        randomSpawnFn: () => { x: number; y: number }
    ): boolean {
        let attempts = 0;
        while (attempts < 20) {
            const pos = randomSpawnFn();
            const type = this.randomItemType();

            const item: Item = {
                id: randomUUID(),
                position: pos,
                radius: GAME_CONSTANTS.ITEM_RADIUS,
                type,
                expiresAt: now + GAME_CONSTANTS.ITEM_LIFETIME_MS,
            };

            if (this.collisionService.isItemColliding(room, item)) {
                attempts++;
                continue;
            }

            room.items.set(item.id, item);
            return true;
        }
        return false;
    }

    // random item type với tỷ lệ
    private randomItemType(): ItemType {
        const r = Math.random();
        if (r < 0.4) return 'health';  // 40% heal
        if (r < 0.8) return 'ammo';    // 40% đạn
        return 'shield';               // 20% shield
    }

    // xử lý tank nhặt item
    handleItemPickups(room: GameRoom, now: number): void {
        for (const tank of room.tanks.values()) {
            if (tank.isDead) continue;

            for (const [itemId, item] of room.items) {
                const isPickup = this.collisionService.checkCircleCollision(
                    item.position.x,
                    item.position.y,
                    item.radius,
                    tank.position.x,
                    tank.position.y,
                    GAME_CONSTANTS.TANK_RADIUS
                );

                if (isPickup) {
                    this.applyItemEffect(tank, item.type, now);
                    room.items.delete(itemId);
                }
            }
        }
    }

    // apply hiệu ứng item
    private applyItemEffect(tank: Tank, type: ItemType, now: number): void {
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
                tank.shieldUntil = now + GAME_CONSTANTS.SHIELD_DURATION_MS;
                break;
        }
    }

    // cleanup khi xóa room
    deleteRoomData(roomId: string): void {
        this.lastItemSpawnAt.delete(roomId);
    }
}
