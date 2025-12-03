import { TANK_TYPES, TankTypeConfig } from "src/modules/game/types/tank-types";

export const getRandomTankType = (): TankTypeConfig => {
    const values = Object.values(TANK_TYPES);
    const idx = Math.floor(Math.random() * values.length);
    return values[idx];
}
