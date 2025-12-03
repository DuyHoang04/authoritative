import { Injectable } from '@nestjs/common';
import { Tank, PlayerInput, GameRoom } from '../types/game.types';

@Injectable()
export class BotAIService {
    // kiểm tra xem userId có phải là bot không
    isBot(userId: string): boolean {
        return userId.startsWith('bot-');
    }

    // tính toán input cho bot dựa trên AI logic
    computeBotInput(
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
            // đang trong khoảng đẹp ⇒ thỉnh thoảng mới nhúc nhích
            if (Math.random() < 0.02) {
                // 2% tick random di chuyển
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
        // bot chỉ bắn khi:
        //  - hướng tương đối đúng
        //  - khoảng cách trong range đẹp
        //  - và có random để nó bắn hụt / không bắn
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
}
