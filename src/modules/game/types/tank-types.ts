export type TankTypeId = 'scout' | 'balanced' | 'heavy';

export interface TankTypeConfig {
    id: TankTypeId;
    name: string;
    maxHp: number;
    moveSpeed: number;
    defaultWeaponCode: string;
}

export const TANK_TYPES: Record<TankTypeId, TankTypeConfig> = {
    scout: {
        id: 'scout',
        name: 'Scout',
        maxHp: 80,
        moveSpeed: 130,
        defaultWeaponCode: 'basic_cannon',
    },
    balanced: {
        id: 'balanced',
        name: 'Balanced',
        maxHp: 100,
        moveSpeed: 100,
        defaultWeaponCode: 'basic_cannon',
    },
    heavy: {
        id: 'heavy',
        name: 'Heavy',
        maxHp: 140,
        moveSpeed: 60,
        defaultWeaponCode: 'shotgun',
    },
};