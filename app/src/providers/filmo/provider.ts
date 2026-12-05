import * as fs from "@tauri-apps/plugin-fs";

import {FilmoFetcher} from "@providers/filmo/fetcher";
import {DefaultProvider, IInformationFetcher} from "@providers/default";

import * as path from "@utils/path";

import * as AppEnv from "@AppEnv";

export class FilmoProvider extends DefaultProvider {
    public static readonly UNIQUE_KEY: string = "filmo";
    private fetcher: IInformationFetcher | null;

    public readonly baseURL: string = "http://45.10.243.23";

    public get uniqueKey(): string {
        return FilmoProvider.UNIQUE_KEY;
    }

    public constructor() {
        super();

        this.fetcher = null;
    }

    public getCatalogURL(): string[] {
        const suffixes: string[] = [
            "other",
            "0-9",
            ...Array.from({length: 26}, (_, i: number) => String.fromCodePoint(97 + i))
        ];

        return suffixes.map(suffix => `${this.baseURL}/letters/${suffix}`);
    }

    public getStreamURL(guid: string): string {
        return `${this.baseURL}/movies/${guid}`;
    }

    public getHashURL(): string {
        return `${this.baseURL}/n`;
    }

    public getEmbeddedURL(hash: string): string {
        return `${this.baseURL}/n/${hash}`;
    }

    public async getStorageLocation(): Promise<string> {
        const appDir: string = await path.appDataDir()
        const dataDir: string = path.join(appDir, "filmo");

        if (!AppEnv.isTesting) {
            if (!await fs.exists(dataDir)) {
                await fs.mkdir(dataDir, {
                    recursive: true
                });
            }
        }


        return dataDir;
    }

    public getFetcher(): IInformationFetcher {
        if (!this.fetcher) {
            this.fetcher = new FilmoFetcher(this);
        }
        return this.fetcher;
    }
}