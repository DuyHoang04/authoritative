import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { GameModule } from './game/game.module';
import { AuthModule } from './auth/auth.module';
import { RoomModule } from './room/room.module';
import { UserModule } from './user/user.module';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from './user/user.entity';
import { Room } from './room/room.entity';
import { PlayerRoom } from './room/player-room.entity';
import { ConfigModule } from '@nestjs/config';
import { MatchModule } from './match/match.module';
import { Match, MatchPlayer } from './match/match.entity';
import { MatchmakingModule } from './matchmaking/matchmaking.module';


const typeORM = TypeOrmModule.forRootAsync({
  useFactory: () => ({
    type: 'postgres',
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT),
    username: process.env.DB_USER,
    password: process.env.DB_PASS,
    database: process.env.DB_NAME,
    entities: [User, Room, PlayerRoom, Match, MatchPlayer],
    synchronize: true, // dev: true, prod: false
  }),
});

@Module({
  imports: [ConfigModule.forRoot(), GameModule, AuthModule, RoomModule, UserModule, typeORM, MatchModule, MatchmakingModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule { }
