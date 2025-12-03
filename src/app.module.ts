
import { Module } from '@nestjs/common';
import { CommonModule } from './common/common.module';
import { ConfigModule } from './config/config.module';
import { DatabaseModule } from './database/database.module';
import { AuthModule } from './modules/auth/auth.module';
import { UserModule } from './modules/user/user.module';
import { RoomModule } from './modules/room/room.module';
import { GameModule } from './modules/game/game.module';
import { MatchModule } from './modules/match/match.module';
import { MatchmakingModule } from './modules/matchmaking/matchmaking.module';
import { WeaponModule } from './modules/weapon/weapon.module';

@Module({
  imports: [
    // Core modules
    CommonModule,
    ConfigModule,
    DatabaseModule,

    // Feature modules
    AuthModule,
    UserModule,
    RoomModule,
    GameModule,
    MatchModule,
    MatchmakingModule,
    WeaponModule,
  ],
})
export class AppModule { }