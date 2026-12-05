import {Provider} from "@contracts/fetch.contract";

import {SeriesFetchModel, SeriesModel} from "@models/series.model";
import {SeasonFetchModel} from "@models/season.model";
import {EpisodeFetchModel} from "@models/episode.model";
import {GenreFetchModel} from "@models/genre.model";

import * as path from "@utils/path";

export enum EpisodeLanguage {
    DE_DUB,
    DE_SUP,
    EN_DUB,
    EN_SUP,
    DA_DUB,
    HU_DUB,
    FI_DUB,
    NL_DUB,
    SV_DUB,
    NO_DUB,
    TR_DUB,
    ES_DUB,
    PL_DUB,
    CS_DUB,
    FR_DUB,
    PT_DUB,
    EL_DUB,
    IT_DUB,
    RO_DUB,

    UNKNOWN
}

export interface IInformationFetcher {
    getCatalog(collectUpdate: (incr: number) => void): Promise<string[]>;

    getSeries(guid: string): Promise<[model: SeriesFetchModel, genres: GenreFetchModel[], previewImage: Uint8Array | null]>;

    getSeasons(series: SeriesModel): Promise<SeasonFetchModel[]>;

    getEpisodes(guid: string, seasonNumber: number): Promise<EpisodeFetchModel[]>;

    fetchProviders(guid: string, seasonNumber: number, episodeNumber: number): Promise<Provider[]>;
}


export abstract class DefaultProvider {
    public abstract get baseURL(): string;

    public abstract get uniqueKey(): string;

    protected constructor() {
    }

    public async getDatabaseFile(): Promise<string> {
        const dataDir: string = await this.getStorageLocation();

        return path.join(dataDir, "metadata.db");
    }

    public abstract getStorageLocation(): Promise<string>;

    public abstract getFetcher(): IInformationFetcher;
}
