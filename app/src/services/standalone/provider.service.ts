import {ReadableGlobalContext} from "vue-mvvm";

import {ProviderService} from "@contracts/provider.contract";

import {ServiceDeclaration} from "@services/declaration";
import {DbSession} from "@services/utils/db";

import {DefaultProvider} from "@providers/default";
import {AniWorldProvider} from "@providers/aniworld";
import {StoProvider} from "@providers/sto";
import {FilmoProvider} from "@providers/filmo";

import {ProfileModel} from "@models/profile.model";

import * as AppEnv from "@AppEnv";
import {DbService} from "@contracts/standalone/db.contract";

class ProviderServiceImpl implements ProviderService {
    private static readonly SESSION_KEY: string = "active-provider";

    private readonly dbService: DbService;

    private provider: DefaultProvider | null;

    public readonly ANIWORLD: AniWorldProvider;
    public readonly STO: StoProvider;
    public readonly FILMO: FilmoProvider;

    public get ALL_PROVIDERS(): DefaultProvider[] {
        return [this.ANIWORLD, this.STO, this.FILMO];
    }

    public constructor(ctx: ReadableGlobalContext) {
        this.dbService = ctx.getService(DbService);

        this.provider = null;

        this.ANIWORLD = new AniWorldProvider();
        this.STO = new StoProvider();
        this.FILMO = new FilmoProvider();

        this.provider = null;
    }

    public async getProvider(): Promise<DefaultProvider> {
        if (this.provider) {
            return this.provider;
        }

        if (await this.loadCache()) {
            return this.provider!;
        }

        throw "No provider set and no provider was registered in the cache";
    }

    public async setProvider(provider: DefaultProvider): Promise<void> {
        if (this.provider) {
            await this.dbService.closeDatabase(this.provider);
        }
        this.provider = provider;

        if (!AppEnv.isTesting) {
            sessionStorage.setItem(ProviderServiceImpl.SESSION_KEY, provider.uniqueKey);
        }
    }

    public async deleteProfile(profile: ProfileModel): Promise<void> {
        for (const provider of this.ALL_PROVIDERS) {
            const db: DbSession = await this.dbService.getDatabase(provider);
            // language=SQLite
            await db.execute("DELETE FROM watchlist WHERE tenant_id = ?", profile.uuid);
            // language=SQLite
            await db.execute("DELETE FROM watchtime WHERE tenant_id = ?", profile.uuid);

            await this.dbService.closeDatabase(provider);
        }
    }

    private getProviderFromUniqueKey(key: string): DefaultProvider | null {
        for (const provider of this.ALL_PROVIDERS) {
            if (provider.uniqueKey == key) {
                return provider;
            }
        }

        return null;
    }

    private async loadCache(): Promise<boolean> {
        if (AppEnv.isTesting) {
            return false;
        }

        let value: string | null = sessionStorage.getItem(ProviderServiceImpl.SESSION_KEY);
        if (!value) {
            return false;
        }

        this.provider = this.getProviderFromUniqueKey(value);

        return !!this.provider;
    }
}

export default {
    key: ProviderService,
    ctor: ProviderServiceImpl
} satisfies ServiceDeclaration<ProviderService>;
