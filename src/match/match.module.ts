// src/match/match.module.ts
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Match, MatchPlayer } from './match.entity';
import { MatchService } from './match.service';
import { RoomModule } from 'src/room/room.module';
import { UserModule } from 'src/user/user.module';

@Module({
    imports: [
        TypeOrmModule.forFeature([Match, MatchPlayer]),
        RoomModule,
        UserModule,
    ],
    providers: [MatchService],
    exports: [MatchService],
})
export class MatchModule { }
