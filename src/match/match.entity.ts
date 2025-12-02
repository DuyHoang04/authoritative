import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    ManyToOne,
    OneToMany,
    CreateDateColumn,
} from 'typeorm';
import { Room } from 'src/room/room.entity';
import { User } from 'src/user/user.entity';

@Entity()
export class Match {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @ManyToOne(() => Room, { eager: true })
    room: Room;

    @ManyToOne(() => User, { eager: true, nullable: true })
    winner: User | null;

    @Column()
    targetScore: number;

    @CreateDateColumn({ type: 'timestamptz' })
    startedAt: Date;

    @Column({ type: 'timestamptz', nullable: true })
    finishedAt: Date | null;

    @OneToMany(() => MatchPlayer, (mp) => mp.match, { cascade: true })
    players: MatchPlayer[];
}

@Entity()
export class MatchPlayer {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @ManyToOne(() => Match, (m) => m.players)
    match: Match;

    @ManyToOne(() => User, { eager: true })
    user: User;

    @Column()
    kills: number;

    @Column()
    deaths: number;

    @Column()
    score: number;
}
