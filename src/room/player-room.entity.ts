import { Entity, PrimaryGeneratedColumn, ManyToOne } from 'typeorm';
import { Room } from './room.entity';
import { User } from 'src/user/user.entity';

@Entity()
export class PlayerRoom {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @ManyToOne(() => Room, { eager: true })
    room: Room;

    @ManyToOne(() => User, { eager: true })
    user: User;
}
