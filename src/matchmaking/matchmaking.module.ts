import { Module, forwardRef } from '@nestjs/common';
import { MatchmakingService } from './matchmaking.service';
import { RoomModule } from 'src/room/room.module';
import { GameModule } from 'src/game/game.module';

@Module({
  imports: [RoomModule, forwardRef(() => GameModule)],
  providers: [MatchmakingService],
  exports: [MatchmakingService],
})
export class MatchmakingModule { }
