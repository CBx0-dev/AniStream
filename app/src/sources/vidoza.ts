import * as http from "@utils/http";

const HEADERS: [string, string][] = [];

const SOURCE_LINK_PART: RegExp = /src:\s*"([^"]+)"/;
const IMAGE_LINK_PART: RegExp = /poster:\s*"([^"]+)"/;

/**
 * Extract direct video link from Vidoza embed page.
 *
 * @throws Error: If no direct link is found
 * @throws Error: If the request fails
 */
export async function getStream(embeddedVidozaLink: string): Promise<string> {
    try {
        const html: string = await http.get(embeddedVidozaLink, getHeaders()).text();
        if (html.includes("sourcesCode:")) {
            const match: RegExpMatchArray | null = html.match(SOURCE_LINK_PART);
            if (match) {
                return match[1];
            }
        }
    } catch (error) {
        throw "Failed to fetch Vidoza page: " + error;
    }

    throw "No direct link found in Vidoza page.";
}

/**
 * Extract preview image URL from Vidoza embed page.
 *
 * @throws Error: If no preview image is found
 * @throws Error: If the request fails
 */
export async function getPreviewImage(embeddedVidozaLink: string): Promise<string> {
    try {
        const html: string = await http.get(embeddedVidozaLink, getHeaders()).text();
        if (html.includes("sourcesCode:")) {
            const match: RegExpMatchArray | null = html.match(IMAGE_LINK_PART);
            if (match) {
                return match[1];
            }
        }
    } catch (error) {
        throw "Failed to fetch Vidoza page: " + error;
    }

    throw "No preview image found in Vidoza page.";
}

export function getHeaders(): [string, string][] {
    return HEADERS;
}