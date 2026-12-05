import {Provider} from "@contracts/fetch.contract";

import {FilmoProvider} from "@providers/filmo/provider";
import {EpisodeLanguage, IInformationFetcher} from "@providers/default";

import {SeriesFetchModel, SeriesModel} from "@models/series.model";
import {GenreFetchModel} from "@models/genre.model";
import {SeasonFetchModel} from "@models/season.model";
import {EpisodeFetchModel} from "@models/episode.model";

import * as http from "@utils/http";
import * as hash from "@utils/hash";

export class FilmoFetcher implements IInformationFetcher {
    private readonly provider: FilmoProvider;
    private readonly parser: DOMParser;

    public constructor(provider: FilmoProvider) {
        this.provider = provider;
        this.parser = new DOMParser();
    }

    public async getCatalog(collectUpdate: (incr: number) => void): Promise<string[]> {
        const result: string[][] = await Promise.all(
            this.provider.getCatalogURL().map(async (url: string): Promise<string[]> => {
                const guids: string[] = [];

                let maxPages: number = 1;
                for (let page: number = 1; page <= maxPages; page++) {
                    const html: string = await http.get(`${url}?page=${page}`).text();
                    const document: Document = this.parser.parseFromString(html, "text/html");
                    const seriesLists: NodeListOf<HTMLDivElement> = document.querySelectorAll("body > main > div > div.row.g-4.mt-2 > div");
                    if (seriesLists.length == 0) {

                        throw "failed to parse meta information: Failed to find series list";
                    }

                    let newGuids: number = 0;
                    for (const item of seriesLists.values()) {
                        if (item.children.length != 1 || item.children[0].tagName != "A") {
                            continue;
                        }

                        const seriesLink: HTMLAnchorElement = item.children[0] as HTMLAnchorElement;
                        const linkParts: string[] = seriesLink.href.split("/");
                        newGuids++;
                        guids.push(linkParts[linkParts.length - 1]);
                    }

                    collectUpdate(newGuids);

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

                return guids;
            })
        );

        return result.flat();
    }

    public async getSeries(guid: string): Promise<[model: SeriesFetchModel, genres: GenreFetchModel[], previewImage: Uint8Array | null]> {
        const html: string = await http.get(this.provider.getStreamURL(guid)).text();
        const document: Document = this.parser.parseFromString(html, "text/html");

        const titleElement: HTMLElement | null = document.querySelector(("#section1 > div > div.primary-container.pt-5 > div > div > h1"));
        if (!titleElement) {
            throw "Cannot find title element";
        }
        const title: string = titleElement.textContent!.trim();

        const descriptionElement: HTMLElement | null = document.querySelector("#section1 > div > div.primary-container.pt-5 > div > div > div.row > div.col-12.col-md-8 > div > p");
        const description: string = descriptionElement?.innerText.trim() ?? "N/A";
        const previewImageElement: HTMLImageElement | null = document.querySelector("#movie-poster-modal > div > div > div.modal-body.movie-poster-modal__body.pt-3.d-flex.justify-content-center > picture > img");

        let previewImageHash: string | null = null;
        let previewImage: Uint8Array | null = null;
        if (previewImageElement && previewImageElement.hasAttribute("data-src")) {
            let url: string = previewImageElement.getAttribute("data-src")!;
            if (!url.startsWith("http")) {
                if (!url.startsWith("/")) {
                    url = "/" + url;
                }
                url = `${this.provider.baseURL}${url}`;
            }
            previewImage = await http.get(url).uint8Array();
            previewImageHash = hash.fnv1a(guid);
        }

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

        const model: SeriesModel = SeriesModel(guid, title, description, previewImageHash);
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
        const streamURL: string = this.provider.getStreamURL(guid);
        const htmlHeaders: [string, string][] = [];
        const html: string = await http.get(streamURL).text(htmlHeaders);
        const document: Document = this.parser.parseFromString(html, "text/html");

        const csrfElement: HTMLMetaElement | null = document.querySelector("meta[name=csrf-token]");
        if (!csrfElement) {
            throw "Could not find CSRF-Token";
        }
        const csrf: string = csrfElement.content;

        let session: string | null = null;
        let xsrf: string | null = null;
        for (const [key, value] of htmlHeaders) {
            if (key.toLowerCase() != "set-cookie") {
                continue;
            }
            if (value.startsWith("XSRF-TOKEN=")) {
                const parts: string[] = value.slice("XSRF-TOKEN=".length).split(" ");
                xsrf = decodeURIComponent(parts[0]);
            } else if (value.startsWith("filmo-session=")) {
                const parts: string[] = value.slice("filmo-session=".length).split(" ");
                session = decodeURIComponent(parts[0]);
            }
        }

        if (!xsrf) {
            throw "Could not find XSRF-Token";
        }
        if (!session) {
            throw "Could not find filmo-session";
        }

        const rows: HTMLDivElement | null = document.querySelector("#section1 > div > div.primary-container.pt-5 > div > div > section > div > div.col-12.col-sm-12.col-md-10.col-lg-10 > div.p-3 > div.provider-rows");
        if (!rows) {
            return [];
        }

        const providers: Provider[] = [];
        for (const row of rows.children) {
            if (row.children.length != 2) {
                continue;
            }

            const head: HTMLDivElement = row.children.item(0) as HTMLDivElement;
            const body: HTMLDivElement = row.children.item(1) as HTMLDivElement;

            const languageText = head.innerText.trim().split("\n")[0];
            let language: EpisodeLanguage;
            switch (languageText) {
                case "Dansk":
                    language = EpisodeLanguage.DA_DUB;
                    break;
                case "Deutsch":
                    language = EpisodeLanguage.DE_DUB;
                    break;
                case "Magyar":
                    language = EpisodeLanguage.HU_DUB;
                    break;
                case "Suomi":
                    language = EpisodeLanguage.FI_DUB;
                    break;
                case "Nederlands":
                    language = EpisodeLanguage.NL_DUB;
                    break;
                case "Svenska":
                    language = EpisodeLanguage.SV_DUB;
                    break;
                case "English":
                    language = EpisodeLanguage.EN_DUB;
                    break;
                case "Norsk":
                    language = EpisodeLanguage.NO_DUB;
                    break;
                case "Türkçe":
                    language = EpisodeLanguage.TR_DUB;
                    break;
                case "Español":
                    language = EpisodeLanguage.ES_DUB;
                    break;
                case "Polski":
                    language = EpisodeLanguage.PL_DUB;
                    break;
                case "Čeština":
                    language = EpisodeLanguage.CS_DUB;
                    break;
                case "Français":
                    language = EpisodeLanguage.FR_DUB;
                    break;
                case "Português":
                    language = EpisodeLanguage.PT_DUB;
                    break;
                case "Ελληνικά":
                    language = EpisodeLanguage.EL_DUB;
                    break;
                case "Italiano":
                    language = EpisodeLanguage.IT_DUB;
                    break;
                case "Română":
                    language = EpisodeLanguage.RO_DUB;
                    break;
                default:
                    language = EpisodeLanguage.UNKNOWN;
                    break;
            }

            const sources: NodeListOf<HTMLElement> = body.querySelectorAll(".provider-chip");

            for (const source of sources) {
                const embeddedHash: string | null = source.getAttribute("data-p");
                if (!embeddedHash) {
                    continue;
                }
                const name: string = source.innerText
                    .trim()
                    .split(" ")[0]
                    .trim();

                const res: { x: string } = await http.post(this.provider.getHashURL(), JSON.stringify({
                    p: embeddedHash
                }), [
                    ["content-type", "application/json"],
                    ["accept", "application/json"],
                    ["x-requested-with", "XMLHttpRequest"],
                    ["X-CSRF-TOKEN", csrf],
                    ["X-XSRF-TOKEN", xsrf],
                    ["Referer", streamURL],
                    ["Cookie", `XSRF-TOKEN=${encodeURIComponent(xsrf)}; filmo-session=${encodeURIComponent(session)}`]
                ]).json();

                providers.push({
                    name,
                    language,
                    embeddedURL: this.provider.getEmbeddedURL(res.x)
                });
            }
        }

        return providers;
    }
}