import { Injectable, Logger } from '@nestjs/common';
import { Socket } from 'socket.io';
import { GameService } from '../game/services/game.service';
import { RoomService } from '../room/room.service';

type Mode = "1v1";

interface PlayerInQueue {
    userId: string;
    socket: Socket;
    mode: Mode;
    joinedAt: number;
    name?: string;
    botTimeout?: NodeJS.Timeout;
}

@Injectable()
export class MatchmakingService {
    private readonly logger = new Logger(MatchmakingService.name);
    private readonly BOT_WAIT_MS = 10_000; // 10s ko kiếm dc thì cho bot vào

    private queues: Map<Mode, PlayerInQueue[]> = new Map();

    constructor(
        private readonly roomService: RoomService,
        private readonly gameService: GameService,
    ) { }

    private requirePlayers(mode: Mode): number {
        switch (mode) {
            case '1v1':
            default:
                return 2;
        }
    }

    // find match
    async enqueue(player: Omit<PlayerInQueue, 'botTimeout' | 'joinedAt'>) {
        const { mode, userId } = player;

        if (!this.queues.has(mode)) {
            this.queues.set(mode, []);
            this.logger.log(`Created queue for mode: ${mode}`);
        }
        const queue = this.queues.get(mode)!;

        if (queue.some((p) => p.userId === userId)) {
            this.logger.log(`User ${userId} already in queue (${mode})`);
            return;
        }

        const entry: PlayerInQueue = {
            ...player,
            joinedAt: Date.now(),
            botTimeout: undefined,
        };

        queue.push(entry);
        this.logger.log(
            `User ${userId} joined matchmaking queue (${mode}). Queue size=${queue.length}`,
        );

        await this.tryMatch(mode);

        if (queue.length === 1) {
            const p = queue[0];
            if (!p.botTimeout) {
                p.botTimeout = setTimeout(() => {
                    this.createBotMatch(mode, p.userId);
                }, this.BOT_WAIT_MS);
                this.logger.log(
                    `Scheduled bot match for ${p.userId} after ${this.BOT_WAIT_MS}ms`,
                );
            }
        }
    }

    cancel(userId: string) {
        for (const [mode, queue] of this.queues) {
            const idx = queue.findIndex((p) => p.userId === userId);
            if (idx !== -1) {
                const [p] = queue.splice(idx, 1);
                if (p.botTimeout) clearTimeout(p.botTimeout);
                this.logger.log(`User ${userId} canceled queue (${mode})`);
            }
        }
    }

    handleDisconnect(userId: string) {
        this.cancel(userId);
    }

    private async tryMatch(mode: Mode) {
        let queue = this.queues.get(mode);
        if (!queue) return;

        const needed = this.requirePlayers(mode);

        //ghép match khi có đủ người
        if (queue.length < needed) {
            return;
        }

        const players = queue.splice(0, needed);

        for (const p of players) {
            if (p.botTimeout) {
                clearTimeout(p.botTimeout);
                p.botTimeout = undefined;
            }
        }

        const roomName = `Ranked ${mode} ${new Date().toISOString()}`;

        // cho client đứng đầu queue vào trước
        const room = await this.roomService.createRoomForPlayers(
            roomName,
            players[0].userId
        );

        await this.gameService.createRoom(room.id);

        for (const player of players) {
            player.socket.join(room.id);

            this.gameService.joinRoom(room.id, player.userId);

            player.socket.emit('matchFound', {
                roomId: room.id,
                mode,
                roomName: room.name,
                isBotMatch: false,
            });
        }

        this.logger.log(
            `Created matched room ${room.id} for mode=${mode} players=${players
                .map((p) => p.userId)
                .join(',')}`,
        );

        // tiếp tục match nếu còn player trong queue
        queue = this.queues.get(mode)!;
        if (queue && queue.length >= needed) {
            await this.tryMatch(mode);
        }
    }

    private async createBotMatch(mode: Mode, userId: string) {
        const queue = this.queues.get(mode);
        if (!queue) return;

        // check xem user vẫn còn trong queue (có thể đã match/cancel)
        const idx = queue.findIndex((p) => p.userId === userId);
        if (idx === -1) return;

        const [player] = queue.splice(idx, 1);
        if (player.botTimeout) {
            clearTimeout(player.botTimeout);
            player.botTimeout = undefined;
        }

        const roomName = `BotMatch ${mode} ${new Date().toISOString()}`;
        const room = await this.roomService.createRoomForPlayers(
            roomName,
            player.userId,
        );

        await this.gameService.createRoom(room.id);

        // Join player thật
        this.gameService.joinRoom(room.id, player.userId);
        player.socket.join(room.id);

        // Tạo bot id
        const botId = `bot-${Date.now().toString(36)}`;
        this.gameService.joinRoom(room.id, botId); // không có socket

        // Thông báo client
        player.socket.emit('matchFound', {
            roomId: room.id,
            mode,
            roomName: room.name,
            isBotMatch: true,
            botId,
        });

        this.logger.log(
            `Created BOT match room ${room.id} for user ${player.userId} vs ${botId}`,
        );
    }
}
