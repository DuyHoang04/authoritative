import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Match, MatchPlayer } from './match.entity';
import { Repository } from 'typeorm';
import { RoomService } from 'src/room/room.service';
import { UserService } from 'src/user/user.service';

@Injectable()
export class MatchService {

    constructor(
        @InjectRepository(Match)
        private matchRepo: Repository<Match>,

        @InjectRepository(MatchPlayer)
        private mpRepo: Repository<MatchPlayer>,

        private roomService: RoomService,
        private userService: UserService,
    ) { }

    async createMatch(roomId: string, targetScore: number): Promise<Match> {
        const room = await this.roomService.findRoomById(roomId);
        if (!room) throw new Error('Room not found');

        const match = this.matchRepo.create({
            room,
            winner: null,
            targetScore,
            startedAt: new Date(),
            finishedAt: null,
        })
        return this.matchRepo.save(match);
    }

    async finishMatch(matchId: string, winnerUserId: string,
        stats: { userId: string; kills: number; deaths: number; score: number }[]) {
        const match = await this.matchRepo.findOne({ where: { id: matchId } });
        if (!match) throw new Error('Match not found');

        match.finishedAt = new Date();

        if (winnerUserId) {
            const winner = await this.userService.findById(winnerUserId);
            if (!winner) throw new Error('Winner user not found');

            match.winner = winner;
        }

        await this.matchRepo.save(match);

        for (const stat of stats) {
            const user = await this.userService.findById(stat.userId);
            if (!user) throw new Error('User not found: ' + stat.userId);

            const mp = this.mpRepo.create({
                match,
                user,
                kills: stat.kills,
                deaths: stat.deaths,
                score: stat.score,
            })
            await this.mpRepo.save(mp);
        }
    }

}
