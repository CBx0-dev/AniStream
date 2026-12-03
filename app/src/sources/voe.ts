import * as http from "@utils/http";
import "@utils/string";

const HEADERS: [string, string][] = [];

const REDIRECT_PATTERN: RegExp = /['"](\s*https?:\/\/[^'"<>\s]+\/e\/[^'"<>\s]+)['"]/;
const LOCATION_REDIRECT_PATTERN: RegExp = /(?:location\.href|window\.location(?:\.href)?)\s*=\s*['"](https?:\/\/[^'"<>\s]+)['"]/;
const B64_PATTERN: RegExp = /var a168c='([^']+)'/;
const HLS_PATTERN: RegExp = /'hls': '(?<hls>[^']+)'/;
const VOE_SCRIPT_PATTERN: RegExp = /<script\b[^>]*\btype\s*=\s*["']application\/json["'][^>]*>(.*?)<\/script>/gis;
const JUNK_PARTS: string[] = ["@$", "^^", "~@", "%?", "*~", "!!", "#&"];

/**
 * Replace junk patterns with underscores.
 */
function replaceJunk(inputStr: string): string {
    for (const part of JUNK_PARTS) {
        inputStr = inputStr.split(part).join("_");
    }
    return inputStr;
}

/**
 * Decode VOE encoded string through multiple transformation steps.
 *
 * @throws Error: If decoding fails at any step
 */
function decodeVOEString(encoded: string): Record<string, any> {
    try {
        const step1: string = encoded.rot13();
        const step2: string = replaceJunk(step1).replace(/_/g, "");
        const step3: string = atob(step2);
        const step4: string = step3.shift(-3);
        const step5: string = atob(step4.reverse());
        return JSON.parse(step5);
    } catch (e) {
        throw "Failed to decode VOE string: " + e;
    }
}

/**
 * Extract VOE source from HTML - tries all known encoding variants.
 */
function extractVOESourceFromHtml(html: string): string | null {
    // Variant 1: JSON script tags
    const scriptMatches: RegExpStringIterator<RegExpExecArray> = html.matchAll(VOE_SCRIPT_PATTERN);
    for (const match of scriptMatches) {
        try {
            const rawContent: string = match[1].trim();
            const payload: any = JSON.parse(rawContent);
            const encodedStrings: any[] = Array.isArray(payload) ? payload : [payload];
            for (const encoded of encodedStrings) {
                if (typeof encoded != "string") continue;
                try {
                    const decoded: Record<string, any> = decodeVOEString(encoded);
                    if (decoded && typeof decoded.source == "string" && decoded.source) {
                        return decoded.source;
                    }
                } catch {
                }
            }
        } catch {
        }
    }

    // Variant 2: var a168c='<encoded>' pattern
    try {
        const m: RegExpMatchArray | null = html.match(B64_PATTERN);
        if (m) {
            const decoded: Record<string, any> = decodeVOEString(m[1]);
            if (decoded && typeof decoded.source === "string" && decoded.source) {
                return decoded.source;
            }
        }
    } catch {
    }

    // Variant 3: plain 'hls': '<url>' in page JS
    try {
        const m: RegExpMatchArray | null = html.match(HLS_PATTERN);
        if (m?.groups?.hls) {
            return m.groups.hls;
        }
    } catch {
    }

    return null;
}

/**
 * Extract direct video link from VOE embed page.
 *
 * @throws Error: If no direct link is found or processing fails
 * @throws Error: If the request fails
 */
export async function getStream(embeddedVOELink: string): Promise<string> {
    if (!embeddedVOELink || !embeddedVOELink.trim()) {
        throw "VOE URL cannot be empty";
    }

    try {
        const html: string = await http.get(embeddedVOELink, getHeaders()).text();

        // 1. Try extracting directly from embed page
        let source: string | null = extractVOESourceFromHtml(html);
        if (source) {
            return source;
        }

        // 2. Follow redirect embedded in page
        const redirectMatch: RegExpMatchArray | null = html.match(REDIRECT_PATTERN) || html.match(LOCATION_REDIRECT_PATTERN);
        if (redirectMatch) {
            const redirectUrl: string = redirectMatch[1].trim();
            try {
                const html2: string = await http.get(redirectUrl, getHeaders()).text();
                source = extractVOESourceFromHtml(html2);
                if (source) {
                    return source;
                }
                const m3u8Match2: RegExpMatchArray | null = html2.match(/https?:\/\/[^\s'\"<>]+?\.m3u8[^\s'\"<>]*/);
                if (m3u8Match2) {
                    return m3u8Match2[0];
                }
            } catch {
            }
        }

        // 3. Fallback: bare m3u8 in initial page
        const m3u8Match: RegExpMatchArray | null = html.match(/https?:\/\/[^\s'\"<>]+?\.m3u8[^\s'\"<>]*/);
        if (m3u8Match) {
            return m3u8Match[0];
        }

        throw "No video source found using any extraction methods.";
    } catch (e) {
        throw `Unable to process this VOE link: ${e}
        
        Try Using a different provider for now.
        If this issue persists and hasn't been reported yet, please consider creating a new issue.`;
    }
}

/**
 * Try to extract the preview image from a VOE embed page.
 *
 * @throws Error: If no redirect or image URL is found
 * @throws Error: If any request fails
 */
export async function getPreviewImage(embeddedVOELink: string): Promise<string> {
    try {
        let redirectURL: string = embeddedVOELink;
        if (!embeddedVOELink.includes("/e/")) {
            const html: string = await http.get(embeddedVOELink, getHeaders()).text();
            const redirectMatch = html.match(REDIRECT_PATTERN) || html.match(LOCATION_REDIRECT_PATTERN);
            if (!redirectMatch) {
                throw "No redirect URL found in VOE response.";
            }
            redirectURL = redirectMatch[1].trim();
        }

        const imageURL: string = `${redirectURL.replace("/e/", "/cache/")}_storyboard_L2.jpg`;
        return imageURL;
    } catch (e) {
        throw `Unable to process this VOE link: ${e}
        
        Try Using a different provider for now.
        If this issue persists and hasn't been reported yet, please consider creating a new issue.`;
    }
}

export function getHeaders(): [string, string][] {
    return HEADERS;
}