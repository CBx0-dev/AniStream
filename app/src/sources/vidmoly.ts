import * as http from "@utils/http";

const HEADERS: [string, string][] = [["Referer", "https://vidmoly.biz"]];

const FILE_LINK_PATTERN: RegExp = /file\s*:\s*['"]([^'"]+?\.m3u8[^'"]*)['"]/;
const PREVIEW_IMAGE_PATTERN: RegExp = /image\s*:\s*['"]([^'"]+\.(?:jpg|jpeg|png|webp))['"]/;

function extractScriptContent(html: string): string {
    const scriptMatches: RegExpStringIterator<RegExpExecArray> = html.matchAll(/<script[^>]*>(.*?)<\/script>/gis);
    const scripts: string[] = [];
    for (const match of scriptMatches) {
        if (match[1]) {
            scripts.push(match[1]);
        }
    }
    return scripts.join("\n");
}

/**
 * Extract direct video link from Vidmoly embed page.
 *
 * @throws Error: If no direct link is found
 * @throws Error: If the request fails
 */
export async function getStream(embeddedVidmolyLink: string): Promise<string> {
    if (!embeddedVidmolyLink) {
        throw "Embed URL cannot be empty";
    }

    try {
        const html: string = await http.get(embeddedVidmolyLink, getHeaders()).text();
        const scriptContent: string = extractScriptContent(html);

        const match: RegExpMatchArray | null = scriptContent.match(FILE_LINK_PATTERN) || html.match(FILE_LINK_PATTERN);
        if (match) {
            return match[1];
        }
    } catch (error) {
        throw "Failed to fetch Vidmoly page: " + error;
    }

    throw "No direct link found in Vidmoly page";
}

/**
 * Extract preview image URL from Vidmoly embed page.
 *
 * @throws Error: If no preview image is found
 * @throws Error: If the request fails
 */
export async function getPreviewImage(embeddedVidmolyLink: string): Promise<string> {
    if (!embeddedVidmolyLink) {
        throw "Embed URL cannot be empty";
    }

    try {
        const html: string = await http.get(embeddedVidmolyLink, getHeaders()).text();
        const scriptContent: string = extractScriptContent(html);

        const match: RegExpMatchArray | null = scriptContent.match(PREVIEW_IMAGE_PATTERN) || html.match(PREVIEW_IMAGE_PATTERN);
        if (match) {
            return match[1];
        }
    } catch (error) {
        throw "Failed to fetch Vidmoly page: " + error;
    }

    throw "No preview image found in Vidmoly page.";
}

export function getHeaders(): [string, string][] {
    return HEADERS;
}