import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Match, MatchPlayer } from './entities/match.entity';

@Injectable()
export class MatchService {
    constructor(
        @InjectRepository(Match) private readonly matchRepo: Repository<Match>,
        @InjectRepository(MatchPlayer) private readonly matchPlayerRepo: Repository<MatchPlayer>,
    ) { }

    async createMatch(roomId: string, targetScore: number) {
        const match = this.matchRepo.create({
            roomId,
            targetScore,
            startedAt: new Date(),
        });
        return this.matchRepo.save(match);
    }

    async finishMatch(
        matchId: string,
        winnerId: string,
        stats: Array<{ userId: string; kills: number; deaths: number; score: number }>,
    ) {
        const match = await this.matchRepo.findOne({ where: { id: matchId } });
        if (!match) throw new Error('Match not found');

        match.winnerId = winnerId;
        match.finishedAt = new Date();
        await this.matchRepo.save(match);

        // Save player stats
        for (const stat of stats) {
            const playerMatch = this.matchPlayerRepo.create({
                matchId,
                userId: stat.userId,
                kills: stat.kills,
                deaths: stat.deaths,
                score: stat.score,
            });
            await this.matchPlayerRepo.save(playerMatch);
        }
    }
}
