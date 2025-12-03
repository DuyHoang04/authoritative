import {
    WebSocketGateway,
    WebSocketServer,
    SubscribeMessage,
    ConnectedSocket,
    MessageBody,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { UseGuards } from '@nestjs/common';
import { WsJwtGuard } from '../../auth/guards/ws-jwt.guard';
import { RoomService } from '../../room/room.service';
import { UserService } from '../../user/user.service';
import { GameService } from '../services/game.service';
import { PlayerInput } from '../types/game.types';
import { MatchmakingService } from '../../matchmaking/matchmaking.service';

@UseGuards(WsJwtGuard)
@WebSocketGateway({
    cors: {
        origin: '*',
    },
    namespace: '/game',
})
export class GameGateway {
    @WebSocketServer()
    server: Server;

    constructor(
        private roomService: RoomService,
        private userService: UserService,
        private gameService: GameService,
        private readonly matchmaking: MatchmakingService,
    ) { }

    // tạo phòng
    @SubscribeMessage('createRoom')
    async onCreateRoom(
        @ConnectedSocket() client: Socket,
        @MessageBody() data: { name: string },
    ) {
        const userId = client.user!.id;
        const user = await this.userService.findById(userId);

        const room = await this.roomService.createRoom(data.name, user);
        this.gameService.createRoom(room.id);

        client.emit('roomCreated', room);
    }

    // join phòng
    @SubscribeMessage('joinRoom')
    async onJoinRoom(
        @ConnectedSocket() client: Socket,
        @MessageBody() data: { roomId: string },
    ) {
        const userId = client.user!.id;
        const user = await this.userService.findById(userId);

        await this.roomService.joinRoom(data.roomId, user);
        client.join(data.roomId);
        this.gameService.joinRoom(data.roomId, userId);

        client.emit('joinedRoom', { roomId: data.roomId });

        const players = await this.roomService.getPlayers(data.roomId);
        this.server.to(data.roomId).emit('playersUpdate', players);
    }

    // chat trong phòng
    @SubscribeMessage('chat')
    async onChat(
        @ConnectedSocket() client: Socket,
        @MessageBody() data: { roomId: string; message: string },
    ) {
        this.server.to(data.roomId).emit('chatMessage', {
            userId: client.user!.id,
            name: client.user!.name,
            message: data.message,
            timestamp: Date.now(),
        });
    }

    // kick player (chỉ owner)
    @SubscribeMessage('kick')
    async onKick(
        @ConnectedSocket() client: Socket,
        @MessageBody() data: { roomId: string; targetUserId: string },
    ) {
        const isOwner = await this.roomService.isOwner(data.roomId, client.user!.id);
        if (!isOwner) {
            return client.emit('errorMessage', 'Bạn không phải chủ phòng');
        }

        const success = await this.roomService.kickPlayer(data.roomId, data.targetUserId);
        if (success) {
            this.server.to(data.roomId).emit('playerKicked', { userId: data.targetUserId });
        }
    }

    // subscribe nhận state game
    @SubscribeMessage('subscribeState')
    async onSubscribeState(
        @ConnectedSocket() client: Socket,
        @MessageBody() data: { roomId: string },
    ) {
        this.gameService.addListener(data.roomId, (state) => {
            client.emit('state', state);
        });
    }

    // input điều khiển tank
    @SubscribeMessage('input')
    async onInput(
        @ConnectedSocket() client: Socket,
        @MessageBody() data: { roomId: string; input: PlayerInput },
    ) {
        this.gameService.updateInput(data.roomId, client.user!.id, data.input);
    }

    @SubscribeMessage('findMatch')
    async handleFindMatch(
        @ConnectedSocket() client: Socket,
        @MessageBody() data: { mode?: string },
    ) {
        const user = (client as any).user;
        if (!user) {
            client.emit('errorMessage', 'Not authenticated');
            return;
        }

        const mode = (data.mode as any) || '1v1';

        await this.matchmaking.enqueue({
            userId: user.id,
            name: user.name,
            socket: client,
            mode,
        });

        client.emit('matchSearching', { mode });
    }

    @SubscribeMessage('cancelMatch')
    handleCancelMatch(@ConnectedSocket() client: Socket) {
        const user = (client as any).user;
        if (!user) return;
        this.matchmaking.cancel(user.id);
        client.emit('matchCanceled');
    }

    handleDisconnect(client: Socket) {
        const user = (client as any).user;
        if (user) {
            this.matchmaking.handleDisconnect(user.id);
        }
    }

    @SubscribeMessage('changeWeapon')
    async handleChangeWeapon(@ConnectedSocket() client: Socket, @MessageBody() data: { roomId: string; weaponCode: string }) {
        const user = client.user;
        if (!user) {
            client.emit('errorMessage', 'Not authenticated');
            return;
        }

        if (!data?.roomId || !data?.weaponCode) {
            client.emit('errorMessage', 'Thiếu roomId hoặc weaponCode');
            return;
        }

        await this.gameService.changeWeapon(data.roomId, user.id, data.weaponCode);
    }
}
