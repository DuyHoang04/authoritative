import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Room } from './entities/room.entity';
import { PlayerRoom } from './entities/player-room.entity';

@Injectable()
export class RoomService {
    constructor(
        @InjectRepository(Room) private readonly roomRepo: Repository<Room>,
        @InjectRepository(PlayerRoom) private readonly playerRoomRepo: Repository<PlayerRoom>,
    ) { }

    async createRoom(name: string, owner: any) {
        const room = this.roomRepo.create({ name, owner });
        return this.roomRepo.save(room);
    }

    async createRoomForPlayers(name: string, ownerId: string) {
        const room = this.roomRepo.create({ name, owner: { id: ownerId } as any });
        return this.roomRepo.save(room);
    }

    async joinRoom(roomId: string, user: any) {
        const room = await this.roomRepo.findOne({ where: { id: roomId } });
        if (!room) {
            throw new Error('Room not found');
        }

        const pr = this.playerRoomRepo.create({ room, user });
        return this.playerRoomRepo.save(pr);
    }

    async leaveAllRooms(userId: string) {
        await this.playerRoomRepo.delete({ user: { id: userId } as any });
    }

    async getPlayers(roomId: string) {
        const playerRoom = await this.playerRoomRepo.find({
            where: { room: { id: roomId } as any },
            relations: ['user']
        });
        return playerRoom.map((pr) => pr.user);
    }

    async findById(id: string) {
        return this.roomRepo.findOne({ where: { id } });
    }

    async findRoomById(roomId: string) {
        return this.roomRepo.findOne({ where: { id: roomId } });
    }

    async isOwner(roomId: string, userId: string) {
        const room = await this.roomRepo.findOne({
            where: { id: roomId },
            relations: ['owner']
        });
        return room?.owner?.id === userId;
    }

    async kickPlayer(roomId: string, targetUserId: string) {
        const result = await this.playerRoomRepo.delete({
            room: { id: roomId } as any,
            user: { id: targetUserId } as any,
        }) as any;
        return result.affected > 0;
    }
}
