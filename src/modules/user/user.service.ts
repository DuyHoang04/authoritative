import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from './entities/user.entity';

@Injectable()
export class UserService {
    constructor(@InjectRepository(User) private readonly repo: Repository<User>) { }

    findByGoogleId(googleId: string) {
        return this.repo.findOne({ where: { googleId } });
    }

    async findById(id: string) {
        var user = await this.repo.findOne({ where: { id } });
        if (user == null) {
            throw new Error('User not found');
        }
        return user;
    }

    async createUser(data: {
        googleId: string;
        email: string;
        name: string;
        avatar: string;
    }) {
        const user = this.repo.create(data);
        return this.repo.save(user);
    }
}
