import { Entity, PrimaryGeneratedColumn, ManyToOne, JoinColumn } from 'typeorm';
import { User } from 'src/modules/user/entities/user.entity';
import { Room } from './room.entity';

@Entity()
export class PlayerRoom {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @ManyToOne(() => Room, { eager: true })
    @JoinColumn({ name: 'roomId' })
    room: Room;

    @ManyToOne(() => User, { eager: true })
    @JoinColumn({ name: 'userId' })
    user: User;
}
