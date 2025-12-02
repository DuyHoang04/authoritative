import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { UserService } from 'src/user/user.service';
import { OAuth2Client } from 'google-auth-library';
import { User } from 'src/user/user.entity';

@Injectable()
export class AuthService {
    private googleClient: OAuth2Client;

    constructor(
        private users: UserService,
        private jwt: JwtService,
    ) {
        this.googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);
    }

    // === DÙNG CHO FLOW REDIRECT (passport-google) ===
    async validateGoogleUser(profile: any): Promise<User> {
        const { id, displayName, emails, photos } = profile;

        let user = await this.users.findByGoogleId(id);
        if (!user) {
            user = await this.users.createUser({
                googleId: id,
                email: emails[0].value,
                name: displayName,
                avatar: photos?.[0]?.value ?? '',
            });
        }
        return user;
    }

    // === DÙNG CHO FLOW GOOGLE IDENTITY (idToken từ client) ===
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

        let user = await this.users.findByGoogleId(googleId);
        if (!user) {
            user = await this.users.createUser({
                googleId,
                email,
                name,
                avatar,
            });
        }

        return user;
    }

    // Tạo JWT game cho cả 2 kiểu login
    login(user: User) {
        const payload = {
            sub: user.id,
            email: user.email,
            name: user.name,
        };
        return {
            access_token: this.jwt.sign(payload),
        };
    }
}
