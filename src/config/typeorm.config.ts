import { TypeOrmModuleAsyncOptions } from '@nestjs/typeorm';
import { ConfigService } from '@nestjs/config';

export const typeOrmConfig: TypeOrmModuleAsyncOptions = {
    useFactory: async (config: ConfigService) => {
        const db = config.get('db');
        return {
            type: 'postgres',
            host: db.host,
            port: db.port,
            username: db.user,
            password: db.pass,
            database: db.name,
            autoLoadEntities: true,
            synchronize: true,
            logging: true,
        };
    },
    inject: [ConfigService],
};
