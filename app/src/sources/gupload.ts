import * as http from "@utils/http";

const HEADERS: [string, string][] = [
    ["Referer", "https://gupload.xyz/"]
];

const KEY_PARTS_PATTERN: RegExp = /var\s+_p\s*=\s*\[(?<parts>(?:\s*'[^']+'\s*,?)+)\]/;
const CONFIG_PATTERN: RegExp = /var\s+_cfg\s*=\s*_dp\('(?<config>[^']+)'\)/;

function validateUrl(url: string): URL {
    if (!url || !url.trim()) {
        throw "Invalid Gupload embed URL";
    }

    const parsed = new URL(url.trim());
    if (parsed.protocol !== "https:" || parsed.hostname !== "gupload.xyz") {
        throw "Invalid Gupload embed URL";
    }

    return parsed;
}

export async function getStream(embedUrl: string): Promise<string> {
    validateUrl(embedUrl);

    const html: string = await http.get(embedUrl, getHeaders()).text();
    const keyMatch: RegExpExecArray | null = KEY_PARTS_PATTERN.exec(html);
    const configMatch: RegExpExecArray | null = CONFIG_PATTERN.exec(html);

    if (!keyMatch?.groups?.parts || !configMatch?.groups?.config) {
        throw "Gupload player configuration not found";
    }

    const partsMatches: RegExpExecArray[] = Array.from(keyMatch.groups.parts.matchAll(/'([^']+)'/g));
    const keyString: string = partsMatches.map(m => m[1]).join("");
    if (!keyString) {
        throw "Gupload player key is empty";
    }

    const encoded: string[] = configMatch.groups.config.split("~");
    if (encoded.length != 2) {
        throw "Gupload player configuration is invalid";
    }

    const cipherBinary: string = atob(encoded[1]);
    const cipher = new Uint8Array(cipherBinary.length);
    for (let i: number = 0; i < cipherBinary.length; i++) {
        cipher[i] = cipherBinary.charCodeAt(i);
    }

    const keyBytes: Uint8Array = new TextEncoder().encode(keyString);
    const plain = new Uint8Array(cipher.length);
    for (let i: number = 0; i < cipher.length; i++) {
        plain[i] = cipher[i] ^ keyBytes[i % keyBytes.length];
    }

    const plainText: string = new TextDecoder().decode(plain);
    const config: any = JSON.parse(plainText);
    const streamUrl: any = config?.videoUrl;

    if (typeof streamUrl !== "string" || !streamUrl.startsWith("https://")) {
        throw "Gupload did not return a usable stream URL";
    }

    return streamUrl;
}

export async function getPreviewImage(_embeddedURL: string): Promise<string> {
    throw "No preview image found in Gupload page.";
}

export function getHeaders(): [string, string][] {
    return HEADERS;
}
