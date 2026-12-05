import * as http from "@utils/http";

const HEADERS: [string, string][] = [];

const ALLOWED_HOSTS = new Set(["vidara.to", "vidara.so"]);

function validateUrl(url: string): [parsed: URL, filecode: string] {
    if (!url || !url.trim()) {
        throw "Invalid Vidara embed URL";
    }

    const parsed = new URL(url.trim());
    if (parsed.protocol !== "https:" || !ALLOWED_HOSTS.has(parsed.hostname)) {
        throw "Invalid Vidara embed URL";
    }

    const pathSegments: string[] = parsed.pathname.replace(/\/+$/, "").split("/");
    const filecode: string = pathSegments[pathSegments.length - 1];

    if (!filecode || !/^[a-zA-Z0-9]+$/.test(filecode)) {
        throw "Invalid Vidara file code";
    }

    return [parsed, filecode];
}

export async function getStream(embedUrl: string): Promise<string> {
    const [parsed, filecode] = validateUrl(embedUrl);

    // Warm up / visit embed page
    await http.get(embedUrl, getHeaders()).text();

    const origin: string = `${parsed.protocol}//${parsed.host}`;
    const apiUrl: string = `${origin}/api/stream`;
    const body: string = JSON.stringify({ filecode, device: "web" });
    const requestHeaders: [string, string][] = [
        ["Origin", origin],
        ["Referer", embedUrl],
        ["Content-Type", "application/json"]
    ];

    const response: { streaming_url?: string } = await http.post(apiUrl, body, requestHeaders).json<{ streaming_url?: string }>();
    const streamUrl: string | undefined = response?.streaming_url;

    if (typeof streamUrl != "string" || !streamUrl.startsWith("https://")) {
        throw "Vidara did not return a usable stream URL";
    }

    return streamUrl;
}

export async function getPreviewImage(_embeddedURL: string): Promise<string> {
    throw "No preview image found in Vidara page.";
}

export function getHeaders(): [string, string][] {
    return HEADERS;
}
