import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { UserService } from '../user/user.service';
import { User } from '../user/entities/user.entity';
import { OAuth2Client } from 'google-auth-library';

@Injectable()
export class AuthService {
    private googleClient: OAuth2Client;
    constructor(
        private readonly userService: UserService,
        private readonly jwtService: JwtService,
    ) {
        this.googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);
    }

    async validateUser(googleId: string, profile: any) {
        let user = await this.userService.findByGoogleId(googleId);

        if (!user) {
            user = await this.userService.createUser({
                googleId,
                email: profile.emails?.[0]?.value || '',
                name: profile.displayName || '',
                avatar: profile.photos?.[0]?.value || '',
            });
        }

        return user;
    }

    async login(user: any) {
        const payload = { sub: user.id, email: user.email };
        return {
            access_token: this.jwtService.sign(payload),
        };
    }

    async validateUserById(userId: string) {
        return this.userService.findById(userId);
    }

    async verifyGoogleIdToken(idToken: string): Promise<User> {
        const ticket = await this.googleClient.verifyIdToken({
            idToken,
            audience: process.env.GOOGLE_CLIENT_ID,
        });

        const payload = ticket.getPayload();
        if (!payload) {
            throw new Error('Invalid Google token');
        }

        const googleId = payload.sub!;
        const email = payload.email!;
        const name = payload.name || email;
        const avatar = payload.picture || '';

        let user = await this.userService.findByGoogleId(googleId);
        if (!user) {
            user = await this.userService.createUser({
                googleId,
                email,
                name,
                avatar,
            });
        }

        return user;
    }
}
