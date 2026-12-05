import {Provider} from "@contracts/fetch.contract";

import type {AniWorldProvider} from "@providers/aniworld/provider";
import {EpisodeLanguage, IInformationFetcher} from "@providers/default";

import {SeriesFetchModel, SeriesModel} from "@models/series.model";
import {GenreFetchModel} from "@models/genre.model";
import {SeasonFetchModel} from "@models/season.model";
import {EpisodeFetchModel} from "@models/episode.model";

import * as http from "@utils/http";
import * as hash from "@utils/hash";

export class AniWorldFetcher implements IInformationFetcher {
    private readonly provider: AniWorldProvider;
    private readonly parser: DOMParser;

    public constructor(provider: AniWorldProvider) {
        this.provider = provider;
        this.parser = new DOMParser();
    }

    public async getCatalog(collectUpdate: (incr: number) => void): Promise<string[]> {
        const html: string = await http.get(this.provider.catalogURL).text();
        const document: Document = this.parser.parseFromString(html, "text/html");
        const seriesList: HTMLUListElement | null = document.querySelector("#seriesContainer ul");
        if (!seriesList) {
            throw "Failed to parse meta information: Failed to find series list";
        }

        const guids: string[] = [];

        for (const series of seriesList.children) {
            if (series.children.length != 1 || series.children[0].tagName != "A") {
                continue;
            }

            const seriesLink: HTMLAnchorElement = series.children[0] as HTMLAnchorElement;
            const linkParts: string[] = seriesLink.href.split("/");
            guids.push(linkParts[linkParts.length - 1]);
        }

        collectUpdate(guids.length);
        return guids;
    }

    public async getSeries(guid: string): Promise<[model: SeriesFetchModel, genres: GenreFetchModel[], previewImage: Uint8Array | null]> {
        const html: string = await http.get(this.provider.streamURL(guid)).text();
        const document: Document = this.parser.parseFromString(html, "text/html");

        const informationPanel: HTMLElement | null = document.querySelector("#series");
        if (!informationPanel) {
            throw "Failed to extract meta information: Failed to find series panel";
        }

        const titleElement: HTMLElement | null = informationPanel.querySelector(".series-title h1");
        const title: string = titleElement ? titleElement.textContent ?? "N/A" : "N/A";

        const descriptionElement: HTMLElement | null = informationPanel.querySelector(".seri_des");
        const description: string = descriptionElement && descriptionElement.hasAttribute("data-full-description")
            ? descriptionElement.getAttribute("data-full-description")!
            : "N/A";

        const previewImageElement: HTMLImageElement | null = informationPanel.querySelector(".seriesCoverBox img");

        let previewImageHash: string | null = null;
        let previewImage: Uint8Array | null = null;
        if (previewImageElement && previewImageElement.hasAttribute("data-src")) {
            const url: string = previewImageElement.getAttribute("data-src")!.substring(1);
            previewImage = await http.get(`${this.provider.baseURL}/${url}`).uint8Array();
            previewImageHash = hash.fnv1a(guid);
        }

        const genres: GenreFetchModel[] = [];
        let genreList: HTMLUListElement | null = document.querySelector(".genres ul");
        if (!genreList) {
            throw "Failed to extract genre list";
        }

        let mainGenreKey: string = genreList.getAttribute("data-main-genre") ?? "";
        const seenGenres: Set<string> = new Set<string>();
        for (let i: number = 0; i < genreList.children.length; i++) {
            const liElement: HTMLLIElement = genreList.children[i] as HTMLLIElement;
            const anchor: HTMLAnchorElement | null = liElement.children.item(0) as HTMLAnchorElement | null;
            if (!anchor || anchor.tagName != "A") {
                continue;
            }

            const genre: string = anchor.href.split("/").at(-1);
            if (seenGenres.has(genre)) {
                continue;
            }
            seenGenres.add(genre);
            genres.push({key: genre, main: genre == mainGenreKey});
        }

        const model: SeriesModel = SeriesModel(guid, title, description, previewImageHash);
        return [model, genres, previewImage]
    }

    public async getSeasons(series: SeriesModel): Promise<SeasonFetchModel[]> {
        const html: string = await http.get(this.provider.streamURL(series.guid)).text();
        const document: Document = this.parser.parseFromString(html, "text/html");
        const streamPanel: HTMLElement | null = document.querySelector("#stream");
        if (!streamPanel) {
            throw "Failed to extract meta information: Failed to find stream panel";
        }

        const lists: HTMLUListElement[] = Array.from(streamPanel.querySelectorAll("ul"));
        if (lists.length != 2) {
            throw "Failed to parse meta information: Failed to find list items";
        }

        const seasons: SeasonFetchModel[] = [];

        for (let i: number = 1; i < lists[0].children.length; i++) {
            const li: HTMLLIElement = lists[0].children[i] as HTMLLIElement;
            if (li.children.length != 1 || li.children[0].tagName != "A") {
                continue;
            }

            const a: HTMLAnchorElement = li.children[0] as HTMLAnchorElement;
            const seasonNumber: number = a.innerText == "Filme"
                ? 0
                : parseInt(a.innerText);

            seasons.push({
                series_id: series.series_id,
                season_number: seasonNumber
            });
        }

        return seasons;
    }

    public async getEpisodes(guid: string, seasonNumber: number): Promise<EpisodeFetchModel[]> {
        const html: string = await http.get(this.provider.seasonURL(guid, seasonNumber)).text();
        const document: Document = this.parser.parseFromString(html, "text/html");
        const tableBody: HTMLTableSectionElement | null = document.querySelector(`#season${seasonNumber}`);

        if (!tableBody) {
            throw "Failed to extract meta information: Failed to find episode table";
        }

        const episodes: EpisodeFetchModel[] = [];
        for (const row of tableBody.children) {
            if (!row.hasAttribute("data-episode-season-id")) {
                continue;
            }

            const episodeNumber: number = parseInt(row.getAttribute("data-episode-season-id")!);

            const germanTitleElement: HTMLElement | null = row.querySelector(".seasonEpisodeTitle > a > strong");
            const germanTitle: string = germanTitleElement ? germanTitleElement.textContent ?? "N/A" : "N/A";

            const englishTitleElement: HTMLElement | null = row.querySelector(".seasonEpisodeTitle > a > span");
            const englishTitle: string = englishTitleElement ? englishTitleElement.textContent ?? "N/A" : "N/A";

            const description: string = await this.fetchDescription(guid, seasonNumber, episodeNumber);

            episodes.push({
                episode_number: episodeNumber,
                german_title: germanTitle.trim(),
                english_title: englishTitle.trim(),
                description: description.trim(),
            });
        }

        return episodes;
    }

    private async fetchDescription(guid: string, seasonNumber: number, episodeNumber: number): Promise<string> {
        const html: string = await http.get(this.provider.episodeURL(guid, seasonNumber, episodeNumber)).text();
        const document: Document = this.parser.parseFromString(html, "text/html");
        const descriptionPanel: HTMLElement | null = document.querySelector("#wrapper div.hosterSiteTitle p.descriptionSpoiler");
        if (!descriptionPanel) {
            return "";
        }

        return descriptionPanel.textContent ?? "";
    }

    public async fetchProviders(guid: string, seasonNumber: number, episodeNumber: number): Promise<Provider[]> {
        const html: string = await http.get(this.provider.episodeURL(guid, seasonNumber, episodeNumber)).text();
        const document: Document = this.parser.parseFromString(html, "text/html");

        const row: HTMLUListElement | null = document.querySelector(".hosterSiteVideo ul.row");
        if (!row) {
            throw "Failed to extract meta information: Failed to find provider row";
        }

        const providers: Provider[] = [];
        for (const child of row.children) {
            if (!child.hasAttribute("data-link-target") || !child.hasAttribute("data-lang-key")) {
                continue;
            }

            const languageId: number = parseInt(child.getAttribute("data-lang-key")!);
            const language: EpisodeLanguage = this.provider.encodeLanguageNumber(languageId);
            if (language == EpisodeLanguage.UNKNOWN) {
                continue;
            }
            const embeddedPath: string = child.getAttribute("data-link-target")!;
            const embeddedURL: string = this.provider.baseURL + "/" + embeddedPath.substring(1);

            const providerNameElement: HTMLHeadingElement | null = child.querySelector("h4");
            if (providerNameElement == null) {
                continue;
            }

            const name: string = providerNameElement.textContent!;

            providers.push({
                name,
                language,
                embeddedURL
            });
        }

        return providers;
    }
}
