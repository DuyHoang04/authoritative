import { Injectable } from '@nestjs/common';
import { Tank, Bullet, GameRoom, Item } from '../types/game.types';
import { GAME_CONSTANTS } from '../constants/game.constants';

@Injectable()
export class CollisionService {
    // va cham tank vs obstacle
    checkTankObstacleCollision(room: GameRoom, tank: Tank): boolean {
        for (const obstacle of room.obstacles.values()) {
            if (this.circleRectCollision(
                tank.position.x,
                tank.position.y,
                GAME_CONSTANTS.TANK_RADIUS,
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

    // va cham bullet vs obstacle
    checkBulletObstacleCollision(room: GameRoom, bullet: Bullet): boolean {
        for (const obstacle of room.obstacles.values()) {
            if (this.circleRectCollision(
                bullet.position.x,
                bullet.position.y,
                GAME_CONSTANTS.BULLET_RADIUS,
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

    // check va cham item vs obstacle
    isItemColliding(room: GameRoom, item: Item): boolean {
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

    // check va cham circle vs circle
    checkCircleCollision(
        x1: number,
        y1: number,
        radius1: number,
        x2: number,
        y2: number,
        radius2: number
    ): boolean {
        const dx = x2 - x1;
        const dy = y2 - y1;
        const distSq = dx * dx + dy * dy;
        const hitDist = radius1 + radius2;
        return distSq <= hitDist * hitDist;
    }

    // va cham circle vs rect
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
}
