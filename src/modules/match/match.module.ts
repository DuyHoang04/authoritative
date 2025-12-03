import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MatchService } from './match.service';
import { Match, MatchPlayer } from './entities/match.entity';

@Module({
    imports: [TypeOrmModule.forFeature([Match, MatchPlayer])],
    providers: [MatchService],
    exports: [MatchService],
})
export class MatchModule { }
