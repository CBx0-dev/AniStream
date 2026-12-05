import {Provider} from "@contracts/fetch.contract";

import {FilmoProvider} from "@providers/filmo/provider";
import {EpisodeLanguage, IInformationFetcher} from "@providers/default";

import {SeriesFetchModel, SeriesModel} from "@models/series.model";
import {GenreFetchModel} from "@models/genre.model";
import {SeasonFetchModel} from "@models/season.model";
import {EpisodeFetchModel} from "@models/episode.model";

import * as http from "@utils/http";
import * as hash from "@utils/hash";
import {HTMLUListElement} from "linkedom";

export class FilmoFetcher implements IInformationFetcher {
    private readonly provider: FilmoProvider;
    private readonly parser: DOMParser;

    public constructor(provider: FilmoProvider) {
        this.provider = provider;
        this.parser = new DOMParser();
    }

    public async getCatalog(): Promise<string[]> {
        const guids: string[] = [];

        for (const url in this.provider.getCatalogURL()) {
            let maxPages: number = 1;
            for (let page: number = 1; page <= maxPages; page++) {
                const html: string = await http.get(`${url}?page=${page}`).text();
                const document: Document = this.parser.parseFromString(html, "text/html");
                const seriesLists: NodeListOf<HTMLDivElement> = document.querySelectorAll("body > main > div > div.row.g-4.mt-2 > div");
                if (seriesLists.length == 0) {

                    throw "failed to parse meta information: Failed to find series list";
                }

                for (const item of seriesLists.values()) {
                    if (item.children.length != 1 || item.children[0].tagName != "A") {
                        continue;
                    }

                    const seriesLink: HTMLAnchorElement = item.children[0] as HTMLAnchorElement;
                    const linkParts: string[] = seriesLink.href.split("/");
                    guids.push(linkParts[linkParts.length - 1]);
                }

                if (maxPages != 1) {
                    continue;
                }

                const pagination: Element | null = document.querySelector("body > main > div > div.d-flex.justify-content-center.mt-4 > nav > div.d-none.d-sm-flex.flex-column.align-items-center.text-center.site-pagination__desktop > ul");
                if (!pagination) {
                    continue;
                }

                if (pagination.children.length < 2) {
                    continue;
                }

                const lastNumberElement: HTMLElement = pagination.children[pagination.children.length - 2] as HTMLElement;

                let lastPage: number = parseInt(lastNumberElement.innerText);
                if (Number.isFinite(lastPage)) {
                    maxPages = lastPage;
                }
            }
        }

        return guids;
    }

    public async getSeries(guid: string): Promise<[model: SeriesFetchModel, genres: GenreFetchModel[], previewImage: Uint8Array | null> {
        const html: string = await http.get(this.provider.getStreamURL(guid)).text();
        const document: Document = this.parser.parseFromString(html, "text/html");

        const titleElement: HTMLElement | null = document.querySelector(("#section1 > div > div.primary-container.pt-5 > div > div > h1"));
        if (!titleElement) {
            throw "Cannot find title element";
        }
        const title: string = titleElement.textContent!.trim();

        const descriptionElement: HTMLElement | null = document.querySelector("#section1 > div > div.primary-container.pt-5 > div > div > div.row > div.col-12.col-md-8 > div > p");
        const description: string = descriptionElement?.innerText.trim() ?? "N/A";
        // const previewImageElement: HTMLElement | null = null;

        let previewImageHash: string | null = null;
        let previewImage: Uint8Array | null = null;
        // TODO extract preview image

        const genres: GenreFetchModel[] = [];
        const genreList: NodeListOf<HTMLAnchorElement> = document.querySelectorAll("#section1 > div > div.primary-container.pt-5 > div > div > div.text-secondary > div > span:nth-child(1) > a");
        if (!genreList) {
            throw "Failed to extract genre list";
        }
        const seenGenres: Set<string> = new Set<string>();
        for (let anchorElement of genreList.values()) {
            const genre: string = anchorElement.href.split("/").at(-1);
            if (seenGenres.has(genre)) {
                continue;
            }

            seenGenres.add(genre);
            genres.push({
                key: genre,
                main: false
            });
        }

        const model: SeriesModel = SeriesModel(guid, title, description, previewImage, previewImageHash);
        return [model, genres, previewImage];
    }

    public async getSeasons(series: SeriesModel): Promise<SeasonFetchModel[]> {
        return [
            {
                series_id: series.series_id,
                season_number: 0
            }
        ];
    }

    public async getEpisodes(_guid: string, _seasonNumber: number): Promise<EpisodeFetchModel[]> {
        return [
            {
                german_title: "Film",
                english_title: "Movie",
                description: "",
                episode_number: 1
            }
        ]
    }

    public async fetchProviders(guid: string, _seasonNumber: number, _episodeNumber: number): Promise<Provider[]> {
        const html: string = await http.get(this.provider.getStreamURL(guid)).text();
        const document: Document = this.parser.parseFromString(html, "text/html");

        const rows: HTMLDivElement = document.querySelector("#section1 > div > div.primary-container.pt-5 > div > div > section > div > div.col-12.col-sm-12.col-md-10.col-lg-10 > div.p-3 > div.provider-rows");
        for (const row in rows.children) {
            
        }
    }


}