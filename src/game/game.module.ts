// src/game/game.module.ts
import { Module, forwardRef } from '@nestjs/common';
import { GameGateway } from './game.gateway';
import { GameService } from './game.service';
import { RoomModule } from 'src/room/room.module';
import { UserModule } from 'src/user/user.module';
import { AuthModule } from 'src/auth/auth.module';
import { WsJwtGuard } from 'src/auth/ws-jwt.guard';
import { JwtModule } from '@nestjs/jwt';
import { MatchModule } from 'src/match/match.module';
import { MatchmakingModule } from 'src/matchmaking/matchmaking.module';
import { MapService } from './map.service';

@Module({
  imports: [RoomModule, UserModule, AuthModule, JwtModule, MatchModule, forwardRef(() => MatchmakingModule)],
  providers: [GameGateway, GameService, WsJwtGuard, MapService],
  exports: [GameService],
})
export class GameModule { }
