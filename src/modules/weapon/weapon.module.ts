import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { WeaponService } from './weapon.service';
import { Weapon } from './entities/weapon.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Weapon])],
  providers: [WeaponService],
  exports: [WeaponService],
})
export class WeaponModule { }
