import { Body, Controller, Get, Post, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { AuthService } from './auth.service';

@Controller('auth')
export class AuthController {
    constructor(private auth: AuthService) { }

    // === FLOW GOOGLE IDENTITY (client HTML dùng cái này) ===
    // POST /auth/google  { idToken }
    @Post('google')
    async googleLoginIdentity(@Body('idToken') idToken: string) {
        var jwt = process.env.GAME_JWT_SECRET;
        const user = await this.auth.verifyGoogleIdToken(idToken);
        return this.auth.login(user); // trả { access_token }
    }

    // === FLOW REDIRECT TRUYỀN THỐNG (nếu bạn vẫn muốn giữ) ===

    // GET /auth/google -> redirect sang Google
    @Get('google/oauth')
    @UseGuards(AuthGuard('google'))
    async googleLoginRedirect() {
        console.log('Google redirect login initiated');
        return;
    }

    // Google gọi về /auth/google/callback sau khi user accept
    @Get('google/callback')
    @UseGuards(AuthGuard('google'))
    async googleCallback(@Req() req) {
        // req.user là User (từ GoogleStrategy.validate)
        return this.auth.login(req.user);
    }
}
