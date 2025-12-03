
import { DataSource, DataSourceOptions } from 'typeorm';
import * as dotenv from 'dotenv';
import { User } from 'src/modules/user/entities/user.entity';
import { Room } from 'src/modules/room/entities/room.entity';
import { PlayerRoom } from 'src/modules/room/entities/player-room.entity';
import { Match, MatchPlayer } from 'src/modules/match/entities/match.entity';
import { Weapon } from 'src/modules/weapon/entities/weapon.entity';


dotenv.config();

export const typeOrmConfig: DataSourceOptions = {
    type: 'postgres',
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT),
    username: process.env.DB_USER,
    password: process.env.DB_PASS,
    database: process.env.DB_NAME,

    entities: [User, Room, PlayerRoom, Match, MatchPlayer, Weapon],

    synchronize: true,
    logging: true,

    ssl: process.env.NODE_ENV === 'production'
        ? { rejectUnauthorized: false }
        : false,

    extra: {
        connectionLimit: 10,
        max: 20,
    },
};

const dataSource = new DataSource(typeOrmConfig);
export default dataSource;