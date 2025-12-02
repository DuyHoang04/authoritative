import { Module } from '@nestjs/common';
import { AuthService } from './auth.service';
import { PassportModule } from '@nestjs/passport';
import { UserModule } from 'src/user/user.module';
import { JwtModule } from '@nestjs/jwt';
import { GoogleStrategy } from './google.strategy';
import { JwtStrategy } from './jwt.strategy';
import { AuthController } from './auth.controller';

@Module({
    imports: [
        PassportModule,
        UserModule,
        JwtModule.register({
            secret: process.env.GAME_JWT_SECRET || "5k6odssyFyhARRpQ1siGfGiy3v5d2JzX",
            signOptions: { expiresIn: '7d' },
        }),
    ],
    providers: [GoogleStrategy, JwtStrategy, AuthService],
    exports: [AuthService, JwtModule],
    controllers: [AuthController],
})
export class AuthModule { }
