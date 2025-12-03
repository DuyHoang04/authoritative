import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm';

@Entity()
export class User {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column()
    googleId: string;

    @Column()
    name: string;

    @Column()
    avatar: string;

    @Column()
    email: string;

    @Column({ default: false })
    banned: boolean;
}
