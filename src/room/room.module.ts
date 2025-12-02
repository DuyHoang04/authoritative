import { Module } from '@nestjs/common';
import { RoomService } from './room.service';
import { PlayerRoom } from './player-room.entity';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Room } from './room.entity';
import { UserModule } from 'src/user/user.module';
import { User } from 'src/user/user.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Room, PlayerRoom, User]), RoomModule],
  providers: [RoomService],
  exports: [RoomService],
})
export class RoomModule { }
