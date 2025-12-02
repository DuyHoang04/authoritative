import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Room } from './room.entity';
import { Repository } from 'typeorm';
import { PlayerRoom } from './player-room.entity';
import { User } from 'src/user/user.entity';

@Injectable()
export class RoomService {

    constructor(
        @InjectRepository(Room) private readonly roomRepo: Repository<Room>,
        @InjectRepository(PlayerRoom) private readonly playerRoomRepo: Repository<PlayerRoom>,
        @InjectRepository(User) private readonly userRepo: Repository<User>
    ) { }

    async createRoom(name: string, owner: User) {
        const room = this.roomRepo.create({ name, owner });
        return this.roomRepo.save(room);
    }

    async joinRoom(roomId: string, user: User) {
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
        const playerRoom = await this.playerRoomRepo.find({ where: { room: { id: roomId } as any } });
        return playerRoom.map((pr) => pr.user);
    }

    findRoomById(roomId: string) {
        return this.roomRepo.findOne({ where: { id: roomId } });
    }

    async isOwner(roomId: string, userId: string) {
        const room = await this.roomRepo.findOne({ where: { id: roomId } });
        return room?.owner?.id === userId;
    }

    async kickPlayer(roomId: string, targetUserId: string) {
        const result = await this.playerRoomRepo.delete({
            room: { id: roomId } as any,
            user: { id: targetUserId } as any,
        }) as any;
        return result.affected > 0;
    }

    // src/room/room.service.ts (ví dụ)
    async createRoomForPlayers(
        name: string,
        ownerId: string,
    ) {
        const owner = await this.userRepo.findOne({ where: { id: ownerId } });
        if (!owner) {
            throw new Error('Owner not found');
        }
        const room = this.roomRepo.create({
            name,
            owner,
        });

        const saved = await this.roomRepo.save(room);
        return saved;
    }

}
