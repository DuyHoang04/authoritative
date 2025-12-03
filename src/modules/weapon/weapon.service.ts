import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DeepPartial } from 'typeorm';
import { Weapon } from './entities/weapon.entity';

@Injectable()
export class WeaponService implements OnModuleInit {
    private readonly logger = new Logger(WeaponService.name);
    private weapons: Map<string, Weapon> = new Map();

    constructor(@InjectRepository(Weapon) private readonly repo: Repository<Weapon>) { }

    async onModuleInit() {
        const weapons = await this.repo.find();
        for (const weapon of weapons) {
            this.weapons.set(weapon.code, weapon);
        }
        this.logger.log(`Loaded ${weapons.length} weapons`);
    }

    getByCode(code: string): Weapon | undefined {
        return this.weapons.get(code);
    }

    getDefaultWeapon(): Weapon | undefined {
        return this.weapons.get('basic_cannon');
    }

    getAllWeapons(): Weapon[] {
        return Array.from(this.weapons.values());
    }

    async createWeapon(weapon: DeepPartial<Weapon>) {
        const newWeapon = this.repo.create(weapon);
        await this.repo.save(newWeapon);
        this.weapons.set(newWeapon.code, newWeapon);
        this.logger.log(`Created weapon: ${newWeapon.code}`);
    }


}
