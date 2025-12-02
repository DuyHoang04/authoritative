import { Injectable, Logger } from '@nestjs/common';
import { Socket } from 'socket.io';
import { GameService } from 'src/game/game.service';
import { RoomService } from 'src/room/room.service';

type Mode = "1v1";

interface PlayerInQueue {
    userId: string;
    socket: Socket;
    mode: Mode;
    joinedAt: number;
    name?: string;
    
}

@Injectable()
export class MatchmakingService {
    private readonly logger = new Logger(MatchmakingService.name);

    private queues: Map<Mode, PlayerInQueue[]> = new Map();

    constructor(private readonly roomService: RoomService, private readonly gameService: GameService) { }

    private requirePlayers(mode: Mode): number {
        switch (mode) {
            case '1v1':
            default:
                return 2;
        }
    }

    // find matcj
    async enqueue(player: PlayerInQueue) {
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

        queue.push(player);
        this.logger.log(
            `User ${userId} joined matchmaking queue (${mode}). Queue size=${queue.length}`,
        );

        await this.tryMatch(mode);
    }

    cancel(userId: string) {
        for (const [mode, queue] of this.queues) {
            const before = queue.length;

            const filtered = queue.filter(p => p.userId !== userId);
            this.queues.set(mode, filtered);
            if (filtered.length !== before) {
                this.queues.set(mode, filtered);
                this.logger.log(
                    `User ${userId} removed from queue (${mode}). Size=${filtered.length}`,
                );
            }
        }
    }

    // disconnect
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


}
