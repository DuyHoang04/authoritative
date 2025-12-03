import { Injectable, Logger } from '@nestjs/common';
import { Tank, Bullet, GameRoom, PlayerInput } from '../types/game.types';
import { GAME_CONSTANTS } from '../constants/game.constants';
import { CollisionService } from './collision.service';
import { WeaponService } from '../../weapon/weapon.service';
import { randomUUID } from 'crypto';
import { Weapon } from 'src/modules/weapon/entities/weapon.entity';


@Injectable()
export class CombatService {
    private readonly logger = new Logger(CombatService.name);

    constructor(
        private readonly collisionService: CollisionService,
        private readonly weaponService: WeaponService,
    ) { }

    // spawn tank
    handleRespawn(tank: Tank, now: number, randomSpawnFn: () => { x: number; y: number }): void {
        const weapon = this.weaponService.getByCode(tank.weaponCode);
        const maxAmmo = weapon?.maxAmmo ?? tank.maxAmmo;

        if (tank.isDead && tank.respawnAt && now >= tank.respawnAt) {
            tank.position = randomSpawnFn();
            tank.hp
            tank.isDead = false;
            tank.respawnAt = undefined;
            tank.ammo = maxAmmo;
            tank.isReloading = false;
            tank.reloadUntil = undefined;
            tank.shieldUntil = undefined;
        }
    }

    // reload đạn
    handleReload(tank: Tank, now: number): void {
        if (tank.isReloading && tank.reloadUntil && now >= tank.reloadUntil) {
            tank.isReloading = false;
            tank.reloadUntil = undefined;
            tank.ammo = tank.maxAmmo;
        }
    }

    // bắn đạn
    handleShooting(room: GameRoom, tank: Tank, input: PlayerInput, now: number): void {
        if (!input.shoot || tank.isDead) return;

        const weapon = this.weaponService.getByCode(tank.weaponCode);
        const shotCooldown = weapon?.shotCooldownMs ?? 200;
        const reloadTime = weapon?.realodTimeMs ?? 3000;
        const sinceLastShot = now - (tank.lastShotAt ?? 0);

        if (!tank.isReloading && tank.ammo > 0 && sinceLastShot >= shotCooldown) {
            this.spawnBulletsForWeapon(room, tank, weapon!);
            tank.ammo -= 1;
            tank.lastShotAt = now;

            if (tank.ammo <= 0) {
                tank.isReloading = true;
                tank.reloadUntil = now + reloadTime;
            }
        }
    }

    // spawn bullet từ tank
    private spawnBullet(room: GameRoom, tank: Tank, weapon: any): void {
        const bulletId = randomUUID();
        const offset = GAME_CONSTANTS.TANK_RADIUS + 8;

        const bullet: Bullet = {
            id: bulletId,
            ownerId: tank.id,
            direction: tank.direction,
            position: {
                x: tank.position.x + Math.cos(tank.direction) * offset,
                y: tank.position.y + Math.sin(tank.direction) * offset,
            },
            speed: GAME_CONSTANTS.BULLET_SPEED,
            createdAt: Date.now(),
            damage: weapon?.damage ?? 10,
        };

        room.bullets.set(bulletId, bullet);
    }

    // update bullets (di chuyển, xóa nếu ra ngoài map hoặc va chạm obstacle)
    updateBullets(room: GameRoom, dt: number): void {
        for (const [id, bullet] of room.bullets) {
            bullet.position.x += Math.cos(bullet.direction) * bullet.speed * dt;
            bullet.position.y += Math.sin(bullet.direction) * bullet.speed * dt;

            if (
                bullet.position.x < 0 ||
                bullet.position.y < 0 ||
                bullet.position.x > GAME_CONSTANTS.MAP_WIDTH ||
                bullet.position.y > GAME_CONSTANTS.MAP_HEIGHT
            ) {
                room.bullets.delete(id);
            }

            if (this.collisionService.checkBulletObstacleCollision(room, bullet)) {
                room.bullets.delete(id);
            }
        }
    }

    // va cham bullets vs tanks
    handleBulletCollisions(
        room: GameRoom,
        now: number,
        targetScore: number,
    ): string | null {
        let winnerId: string | null = null;

        for (const [bulletId, bullet] of room.bullets) {
            for (const [userId, tank] of room.tanks) {
                if (bullet.ownerId === userId) continue;
                if (tank.isDead) continue;

                const isHit = this.collisionService.checkCircleCollision(
                    bullet.position.x,
                    bullet.position.y,
                    GAME_CONSTANTS.BULLET_RADIUS,
                    tank.position.x,
                    tank.position.y,
                    GAME_CONSTANTS.TANK_RADIUS
                );

                if (isHit) {
                    // nếu tank có shield → phá shield
                    if (tank.shieldUntil && now <= tank.shieldUntil) {
                        tank.shieldUntil = undefined;
                        room.bullets.delete(bulletId);
                        break;
                    }

                    tank.hp -= bullet.damage;
                    room.bullets.delete(bulletId);

                    // chết
                    if (tank.hp <= 0 && !tank.isDead) {
                        tank.hp = 0;
                        tank.isDead = true;
                        tank.deaths++;
                        tank.respawnAt = now + GAME_CONSTANTS.RESPAWN_DELAY_MS;
                        tank.ammo = 0;
                        tank.isReloading = false;
                        tank.reloadUntil = undefined;

                        const killer = room.tanks.get(bullet.ownerId);
                        if (killer) {
                            killer.kills++;
                            killer.score++;

                            // Check win condition
                            if (killer.score >= targetScore) {
                                winnerId = killer.id;
                            }
                        }
                    }
                    break;
                }
            }
        }

        return winnerId;
    }


    //SwapWeapon
    spawnBulletsForWeapon(room: GameRoom, tank: Tank, weapon: Weapon) {
        const baseDir = tank.direction;
        const bulletSpeed = weapon.bulletSpeed;
        const bulletDamage = weapon.damage;

        const pellets = weapon?.bulletsPerShot ?? 1;
        const spreadDeg = weapon?.spreadDeg ?? 0;
        const spreadRad = (spreadDeg * Math.PI) / 180;

        if (pellets <= 1 || spreadRad <= 0) {
            // basic -> 1 vieen
            this.spawnSingleBullet(room, tank, baseDir, bulletSpeed, bulletDamage);
            return;
        }

        for (let i = 0; i < pellets; i++) {
            const t = pellets === 1 ? 0 : i / (pellets - 1);
            const offset = t - 0.5;
            const angle = baseDir + offset * spreadRad;
            this.spawnSingleBullet(room, tank, angle, bulletSpeed, bulletDamage);
        }
    }

    private spawnSingleBullet(
        room: GameRoom,
        tank: Tank,
        direction: number,
        speed: number,
        damage: number,
    ) {
        const bulletId = randomUUID();
        const offset = GAME_CONSTANTS.TANK_RADIUS + 8

        const bullet: Bullet = {
            id: bulletId,
            ownerId: tank.id,
            direction,
            position: {
                x: tank.position.x + Math.cos(direction) * offset,
                y: tank.position.y + Math.sin(direction) * offset,
            },
            speed,
            createdAt: Date.now(),
            damage,
        };

        room.bullets.set(bulletId, bullet);
    }
}

