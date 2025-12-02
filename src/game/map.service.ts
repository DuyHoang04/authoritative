// src/game/map.service.ts
import { Injectable, Logger } from '@nestjs/common';
import simpleMap from './maps/simple_map.json'; // import trực tiếp

export interface MapData {
    id: string;
    width: number;
    height: number;
    obstacles: {
        id: string;
        x: number;
        y: number;
        width: number;
        height: number;
        type: 'wall' | 'box';
    }[];
    spawnPoints: { x: number; y: number }[];
}

@Injectable()
export class MapService {
    private readonly logger = new Logger(MapService.name);
    private maps = new Map<string, MapData>();

    constructor() {
        const data = simpleMap as MapData;
        this.maps.set(data.id, data);
        this.logger.log(`Loaded map: ${data.id}`);
    }

    getDefaultMap(): MapData | undefined {
        return this.maps.get('simple_map');
    }
}
