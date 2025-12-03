import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity("weapons")
export class Weapon {
    @PrimaryGeneratedColumn("uuid")
    id: string

    @Column({ unique: true })
    code: string

    @Column()
    name: string

    @Column({ nullable: true })
    description?: string;

    @Column({ type: "int", default: 25 })
    damage: number

    @Column({ type: "int", default: 200 })
    bulletSpeed: number

    @Column({ type: 'int', default: 200 })
    shotCooldownMs: number; // timedown giữa 2 lần bắn

    @Column({ type: 'int', default: 20 })
    maxAmmo: number;

    @Column({ type: "int", default: 3000 })
    realodTimeMs: number // time reload lại đạn

    @Column({ type: 'int', default: 1 })
    bulletsPerShot: number; // số đạn bắn trong 1 lần(shotgun = 3 viên)

    @Column({ type: 'float', default: 0 })
    spreadDeg: number; // độ lệch của đạn khi bắn nhiều

}