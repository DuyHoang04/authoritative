import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    ManyToOne,
    OneToMany,
    CreateDateColumn,
} from 'typeorm';
import { Room } from '../../room/entities/room.entity';
import { User } from '../../user/entities/user.entity';

@Entity()
export class Match {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column({ nullable: true })
    roomId: string;

    @Column({ nullable: true })
    winnerId: string;

    @Column()
    targetScore: number;

    @CreateDateColumn({ type: 'timestamptz' })
    startedAt: Date;

    @Column({ type: 'timestamptz', nullable: true })
    finishedAt: Date | null;
}

@Entity()
export class MatchPlayer {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column()
    matchId: string;

    @Column()
    userId: string;

    @Column()
    kills: number;

    @Column()
    deaths: number;

    @Column()
    score: number;
}
