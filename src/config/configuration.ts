export default () => ({
    port: parseInt(process.env.PORT ?? '3000', 10),

    db: {
        host: process.env.DB_HOST ?? 'localhost',
        port: parseInt(process.env.DB_PORT ?? '5432', 10),
        user: process.env.DB_USER ?? 'postgres',
        pass: process.env.DB_PASS ?? '123456',
        name: process.env.DB_NAME ?? 'tank_battle',
    },

    jwt: {
        secret: process.env.JWT_SECRET ?? 'dev-secret',
        expiresIn: '1d',
    },

    google: {
        clientId: process.env.GOOGLE_CLIENT_ID ?? '',
    },
});
