import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RoomService } from './room.service';
import { Room } from './entities/room.entity';
import { PlayerRoom } from './entities/player-room.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Room, PlayerRoom])],
  providers: [RoomService],
  exports: [RoomService],
})
export class RoomModule { }
