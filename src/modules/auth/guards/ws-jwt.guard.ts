import { CanActivate, ExecutionContext, Inject, Injectable } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { Observable } from "rxjs";

@Injectable()
export class WsJwtGuard implements CanActivate {
    constructor(private jwt: JwtService) { }

    canActivate(context: any): boolean {
        const client = context.switchToWs().getClient();
        const token = client.handshake.query.token as string;

        if (!token) return false;

        try {
            const payload = this.jwt.verify(token, {
                secret: process.env.GAME_JWT_SECRET,
            });
            client.user = {
                id: payload.sub,
                email: payload.email,
                name: payload.name,
            };
            return true;
        } catch (err) {
            console.log(err);
            return false;
        }
    }
}