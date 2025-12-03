import { Injectable } from '@nestjs/common';
import { Tank, PlayerInput, GameRoom } from '../types/game.types';
import { GAME_CONSTANTS } from '../constants/game.constants';
import { CollisionService } from './collision.service';

@Injectable()
export class MovementService {
    constructor(private readonly collisionService: CollisionService) { }

    // dash
    handleDash(tank: Tank, input: PlayerInput, now: number): void {
        if (input.dash && !tank.isDashing && (!tank.dashCooldownUntil || now >= tank.dashCooldownUntil)) {
            tank.isDashing = true;
            tank.dashUntil = now + GAME_CONSTANTS.DASH_DURATION_MS;
            tank.dashCooldownUntil = now + GAME_CONSTANTS.DASH_COOLDOWN_MS;
        }
    }

    // reload dasg
    updateDashStatus(tank: Tank, now: number): void {
        if (tank.isDashing && tank.dashUntil && now >= tank.dashUntil) {
            tank.isDashing = false;
            tank.dashUntil = undefined;
        }
    }

    // di chuyen 
    applyMovement(room: GameRoom, tank: Tank, input: PlayerInput, dt: number): void {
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

        // có dash -> tăng tốc
        const speedMultiplier = tank.isDashing ? GAME_CONSTANTS.DASH_SPEED_MULTIPLIER : 1;
        tank.position.x += dx * tank.speed * speedMultiplier * dt;
        tank.position.y += dy * tank.speed * speedMultiplier * dt;

        // ko vượt biên
        tank.position.x = Math.max(
            GAME_CONSTANTS.TANK_RADIUS,
            Math.min(GAME_CONSTANTS.MAP_WIDTH - GAME_CONSTANTS.TANK_RADIUS, tank.position.x)
        );
        tank.position.y = Math.max(
            GAME_CONSTANTS.TANK_RADIUS,
            Math.min(GAME_CONSTANTS.MAP_HEIGHT - GAME_CONSTANTS.TANK_RADIUS, tank.position.y)
        );

        // va cham obstacle
        if (this.collisionService.checkTankObstacleCollision(room, tank)) {
            tank.position.x = oldX;
            tank.position.y = oldY;
        }
    }

    // xoay pháo
    applyRotation(tank: Tank, input: PlayerInput, dt: number): void {
        const ROT_SPEED = Math.PI;
        if (input.rotateLeft) tank.direction -= ROT_SPEED * dt;
        if (input.rotateRight) tank.direction += ROT_SPEED * dt;
    }

    // apply tất cả movement input
    applyMovementInput(
        room: GameRoom,
        tank: Tank,
        input: PlayerInput,
        dt: number,
        now: number,
    ): void {
        this.handleDash(tank, input, now);
        this.applyMovement(room, tank, input, dt);
        this.applyRotation(tank, input, dt);
    }
}
