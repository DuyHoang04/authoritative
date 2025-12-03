import { Body, Controller, Get, Post, Req, Res, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import type { Response } from 'express';
import { AuthService } from './auth.service';

@Controller('auth')
export class AuthController {
    constructor(private readonly authService: AuthService) { }

    @Post('google')
    async googleLoginIdentity(@Body('idToken') idToken: string) {
        var jwt = process.env.GAME_JWT_SECRET;
        const user = await this.authService.verifyGoogleIdToken(idToken);
        return this.authService.login(user); // trả { access_token }
    }

    @Get('google')
    @UseGuards(AuthGuard('google'))
    async googleAuth() {
        // Initiates Google OAuth flow
    }

    @Get('google/callback')
    @UseGuards(AuthGuard('google'))
    async googleCallback(@Req() req) {
        // req.user là User (từ GoogleStrategy.validate)
        return this.authService.login(req.user);
    }
}
