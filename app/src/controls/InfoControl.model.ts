import {arch as getArch, platform as getPlatform} from "@tauri-apps/plugin-os";
import * as fs from "@tauri-apps/plugin-fs";

import {UserControl} from "vue-mvvm";

import {ProviderService} from "@contracts/provider.contract";

import * as path from "@utils/path";

import * as AppEnv from "@AppEnv";

import * as packageJSON from "@/../package.json";

export class InfoControlModel extends UserControl {
    private readonly providerService: ProviderService;

    public readonly version: string = this.computed(() => packageJSON.version);
    public readonly platform: string = this.computed(() => `${getPlatform()} ${getArch()}`);
    public readonly config: string = this.computed(() => AppEnv.modeName);
    public aniworldMetadataUsage: number = this.ref(0);
    public readonly aniworldMetadataUsagePercentage: number = this.computed(() => this.aniworldMetadataUsage / this.totalUsage * 100);
    public aniworldAssetsUsage: number = this.ref(0)
    public readonly aniworldAssetsUsagePercentage: number = this.computed(() => this.aniworldAssetsUsage / this.totalUsage * 100);
    public stoMetadataUsage: number = this.ref(0);
    public readonly stoMetadataUsagePercentage: number = this.computed(() => this.stoMetadataUsage / this.totalUsage * 100);
    public stoAssetsUsage: number = this.ref(0);
    public readonly stoAssetsUsagePercentage: number = this.computed(() => this.stoAssetsUsage / this.totalUsage * 100);
    public filmoMetadataUsage: number = this.ref(0);
    public readonly filmoMetadataUsagePercentage: number = this.computed(() => this.filmoMetadataUsage / this.totalUsage * 100);
    public filmoAssetsUsage: number = this.ref(0);
    public readonly filmoAssetsUsagePercentage: number = this.computed(() => this.filmoAssetsUsage / this.totalUsage * 100);

    public readonly totalUsage: number = this.computed(() => (
        this.aniworldMetadataUsage +
        this.aniworldAssetsUsage +
        this.stoMetadataUsage +
        this.stoAssetsUsage +
        this.filmoMetadataUsage +
        this.filmoAssetsUsage
    ));

    public constructor() {
        super();

        this.providerService = this.ctx.getService(ProviderService);
    }

    public async mounted(): Promise<void> {
        if (AppEnv.isStandaloneMode) {
            this.analyzeSpaceUsage()
        }
    }

    public formatBytes(bytes: number, postPoints: number = 2): string {
        if (!Number.isFinite(bytes)) {
            return "N/A";
        }

        const units: string[] = ["B", "KB", "MB", "GB"];


        let value: number = Math.abs(bytes);
        let index: number = 0;

        while (value >= 1000 && index < units.length - 1) {
            value /= 1000;
            index++;
        }

        const rounded: number = this.round(value, postPoints);

        return `${rounded} ${units[index]}`;
    }

    private async analyzeSpaceUsage(): Promise<void> {
        this.aniworldMetadataUsage = 0;
        this.aniworldAssetsUsage = 0;
        this.stoAssetsUsage = 0;
        this.stoMetadataUsage = 0;
        this.filmoAssetsUsage = 0;
        this.filmoMetadataUsage = 0;
        const [aniworldLocation, stoLocation, filmoLocation] = await Promise.all([
            this.providerService.ANIWORLD.getStorageLocation(),
            this.providerService.STO.getStorageLocation(),
            this.providerService.FILMO.getStorageLocation()
        ]);

        const aniworldWalker: Promise<void> = this.walkTree(aniworldLocation, async (entry: fs.DirEntry, stat: fs.FileInfo): Promise<void> => {
            if (this.isMetadata(this.providerService.ANIWORLD.uniqueKey, entry)) {
                this.aniworldMetadataUsage += stat.size;
            } else {
                this.aniworldAssetsUsage += stat.size;
            }
        });

        const stoWalker: Promise<void> = this.walkTree(stoLocation, async (entry: fs.DirEntry, stat: fs.FileInfo): Promise<void> => {
            if (this.isMetadata(this.providerService.STO.uniqueKey, entry)) {
                this.stoMetadataUsage += stat.size;
            } else {
                this.stoAssetsUsage += stat.size;
            }
        });

        const filmoWalker: Promise<void> = this.walkTree(filmoLocation, async (entry: fs.DirEntry, stat: fs.FileInfo): Promise<void> => {
            if (this.isMetadata(this.providerService.FILMO.uniqueKey, entry)) {
                this.filmoMetadataUsage += stat.size;
            } else {
                this.filmoAssetsUsage += stat.size;
            }
        });

        await Promise.allSettled([aniworldWalker, stoWalker, filmoWalker]);
    }

    private round(value: number, postPoints: number): number {
        const factor: number = Math.pow(10, postPoints);
        return Math.round(value * factor) / factor;
    }

    private async walkTree(startFolder: string, cb: (entry: fs.DirEntry, stat: fs.FileInfo) => Promise<void>): Promise<void> {
        const entries: fs.DirEntry[] = await fs.readDir(startFolder);
        for (const entry of entries) {
            const fullPath: string = path.join(startFolder, entry.name);

            if (entry.isDirectory) {
                await this.walkTree(fullPath, cb);
                continue;
            }

            const stat: fs.FileInfo = await fs.lstat(fullPath);
            await cb(entry, stat);
        }
    }

    private isMetadata(_providerKey: string, entry: fs.DirEntry): boolean {
        return entry.name == "metadata.db" || entry.name == "metadata.db-wal" || entry.name == "metadata.db-shm";
    }
}