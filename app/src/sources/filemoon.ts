import * as http from "@utils/http";
import {base64UrlDecode, unpackJS} from "@utils/string";

const FILE_CODE_PATTERN: RegExp = /\/[de]\/(?<code>[a-zA-Z0-9]+)/;
const PACKED_JS_PATTERN: RegExp = /eval\(function\(p,a,c,k,e,d\)\{.*?\}\('(?<p>[^']+)',\s*(?<a>\d+),\s*(?<c>\d+),\s*'(?<k>[^']+)'\.split\('\|'\)/s;
const SOURCE_PATTERN: RegExp = /sources\s*:\s*\[\s*\{[^}]*file:\s*['"](?<url>[^'"]+)['"]/s;
const HLS_PATTERN: RegExp = /['"](?<url>https?:\/\/[^'"]+\.m3u8[^'"]*)['"]/;
const FILE_URL_PATTERN: RegExp = /file\s*:\s*['"](?<url>https?:\/\/[^'"]+)['"]/;

function extractFileCode(url: string): string | null {
    const match: RegExpExecArray | null = FILE_CODE_PATTERN.exec(url);
    return match?.groups?.code ?? null;
}

async function decryptPayload(
    playback: any,
    keyBytes: Uint8Array,
    ivProp: string,
    payloadProp: string
): Promise<any | null> {
    const ivStr: string = playback[ivProp];
    const payloadStr: string = playback[payloadProp];

    if (!ivStr || !payloadStr) {
        return null;
    }

    const iv: Uint8Array = base64UrlDecode(ivStr);
    const ciphertext: Uint8Array = base64UrlDecode(payloadStr);

    if (ciphertext.length <= 16) {
        return null;
    }

    try {
        const cryptoKey: CryptoKey = await crypto.subtle.importKey(
            "raw",
            keyBytes as BufferSource,
            {name: "AES-GCM"},
            false,
            ["decrypt"]
        );

        const decrypted: ArrayBuffer = await crypto.subtle.decrypt(
            {
                name: "AES-GCM",
                iv: iv as BufferSource,
            },
            cryptoKey,
            ciphertext as BufferSource
        );

        const text: string = new TextDecoder().decode(decrypted);
        return JSON.parse(text);
    } catch {
        return null;
    }
}

async function decryptPlaybackData(playback: any): Promise<any | null> {
    const keyParts: any = playback?.key_parts;
    if (!Array.isArray(keyParts)) return null;

    let keyBytes: Uint8Array = new Uint8Array();

    for (const part of keyParts) {
        if (!part) continue;
        const decoded: Uint8Array = base64UrlDecode(part);
        if (decoded.length == 16) {
            const merged = new Uint8Array(keyBytes.length + decoded.length);
            merged.set(keyBytes);
            merged.set(decoded, keyBytes.length);
            keyBytes = merged;
        }
    }

    if (keyBytes.length == 0) {
        return null;
    }

    let result: any = await decryptPayload(playback, keyBytes, "iv", "payload");
    if (result) {
        return result;
    }

    return decryptPayload(playback, keyBytes, "iv2", "payload2");
}

function extractBestSourceUrl(data: any): string | null {
    if (Array.isArray(data?.sources)) {
        let bestUrl: string | null = null;
        let bestHeight: number = 0;

        for (const source of data.sources) {
            const url: any = source?.url;
            const height: any = source?.height ?? 0;

            if (url && height >= bestHeight) {
                bestUrl = url;
                bestHeight = height;
            }
        }
        if (bestUrl) {
            return bestUrl;
        }
    }

    if (typeof data?.source == "string" && data.source) {
        return data.source;
    }

    if (typeof data?.file == "string" && data.file) {
        return data.file;
    }

    return null;
}

async function tryByseApi(
    embedUrl: string,
    fileCode: string
): Promise<string | null> {
    try {
        const parsed = new URL(embedUrl);
        const baseUrl = `${parsed.protocol}//${parsed.host}`;
        const apiUrl = `${baseUrl}/api/videos/${fileCode}`;

        const content: string = await http.get(apiUrl, getHeaders()).text();
        const data: any = JSON.parse(content);
        const playback: any = data?.playback;
        if (!playback) {
            return null;
        }

        const decrypted: any = await decryptPlaybackData(playback);
        if (!decrypted) {
            return null;
        }

        return extractBestSourceUrl(decrypted);
    } catch {
        return null;
    }
}

function extractUrlFromString(text: string): string | null {
    if (!text) return null;
    const hlsMatch: RegExpExecArray | null = HLS_PATTERN.exec(text);
    if (hlsMatch?.groups?.url) {
        return hlsMatch.groups.url;
    }

    const srcMatch: RegExpExecArray | null = SOURCE_PATTERN.exec(text);
    if (srcMatch?.groups?.url) {
        return srcMatch.groups.url;
    }

    const fileMatch: RegExpExecArray | null = FILE_URL_PATTERN.exec(text);
    if (fileMatch?.groups?.url) {
        const url: string = fileMatch.groups.url;
        if (url.toLowerCase().includes(".m3u8") || url.toLowerCase().includes(".mp4")) {
            return url;
        }
    }
    return null;
}

function tryExtractFromHtml(html: string): string | null {
    const match: RegExpExecArray | null = PACKED_JS_PATTERN.exec(html);

    if (match?.groups) {
        const packed: string = match.groups.p;
        const radix: number = parseInt(match.groups.a);
        const keywords: string[] = match.groups.k.split("|");

        const unpacked: string = unpackJS(packed, radix, keywords);
        const url: string | null = extractUrlFromString(unpacked);
        if (url) {
            return url;
        }
    }

    return extractUrlFromString(html);
}

export function getHeaders(): [string, string][] {
    return [];
}

export async function getStream(embedUrl: string): Promise<string> {
    const fileCode: string | null = extractFileCode(embedUrl);

    if (fileCode) {
        const apiUrl: string | null = await tryByseApi(embedUrl, fileCode);
        if (apiUrl) {
            return apiUrl;
        }
    }

    const html: string = await http.get(embedUrl, getHeaders()).text();
    const url: string | null = tryExtractFromHtml(html);

    if (url) {
        return url;
    }

    throw new Error("No Filemoon video source found.");
}

export async function getPreviewImage(_embeddedURL: string): Promise<string> {
    throw "No preview image found in FileMoon page.";
}