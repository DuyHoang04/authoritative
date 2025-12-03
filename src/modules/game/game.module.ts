import { Module, forwardRef } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { GameGateway } from './gateways/game.gateway';
import { GameService } from './services/game.service';
import { CollisionService } from './services/collision.service';
import { BotAIService } from './services/bot-ai.service';
import { MovementService } from './services/movement.service';
import { CombatService } from './services/combat.service';
import { ItemManagementService } from './services/item-management.service';
import { MapService } from './services/map.service';
import { RoomModule } from '../room/room.module';
import { UserModule } from '../user/user.module';
import { AuthModule } from '../auth/auth.module';
import { MatchModule } from '../match/match.module';
import { MatchmakingModule } from '../matchmaking/matchmaking.module';
import { WeaponModule } from '../weapon/weapon.module';
import { WsJwtGuard } from '../auth/guards/ws-jwt.guard';

@Module({
  imports: [
    RoomModule,
    UserModule,
    AuthModule,
    MatchModule,
    forwardRef(() => MatchmakingModule),
    WeaponModule,
  ],
  providers: [
    GameGateway,
    GameService,
    CollisionService,
    BotAIService,
    MovementService,
    CombatService,
    ItemManagementService,
    MapService,
    WsJwtGuard,
  ],
  exports: [GameService],
})
export class GameModule { }
