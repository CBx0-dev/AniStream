import * as AppEnv from "@AppEnv";

let fetch: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

if (AppEnv.isWorkerMode) {
    fetch = globalThis.fetch;
} else {
    const tauri = await import("@tauri-apps/plugin-http");
    fetch = tauri.fetch;
}

export class HTTPError extends Error {
    public readonly response: Response;
    public readonly status: number;
    public readonly statusText: string;
    public readonly url: string;
    public readonly body: any;

    private constructor(
        message: string,
        response: Response
    ) {
        super(message);
        this.name = "HTTPError";

        this.response = response;
        this.status = response.status;
        this.statusText = response.statusText;
        this.url = response.url;
    }

    public static async create(response: Response): Promise<HTTPError> {
        let message: string = `HTTP ${response.status}: ${response.statusText} (${response.url})`;

        try {
            let body: string;
            const contentType: string | null = response.headers.get("content-type");
            if (contentType && contentType.includes("application/json")) {
                body = JSON.stringify(await response.json(), null, 4);
            } else {
                body = await response.text();
            }

            message += "\n\n" + body;
        } catch {
            // If body parsing fails, we skip appending it
        }


        return new HTTPError(message, response);
    }

    public [Symbol.toPrimitive](hint: string): string | number {
        if (hint === 'number') return this.status;
        return this.message;
    }

    public toString(): string {
        return this.message;
    }
}

class HTTPResponse {
    private readonly promise: Promise<Response>;

    public constructor(promise: Promise<Response>) {
        this.promise = promise;
    }

    public async text(headers: [string, string][] | null = null): Promise<string> {
        return (await this.getResponse(headers)).text();
    }

    public async json<T extends object>(headers: [string, string][] | null = null): Promise<T> {
        return (await this.getResponse(headers)).json();
    }

    public async arrayBuffer(headers: [string, string][] | null = null): Promise<ArrayBuffer> {
        return (await this.getResponse(headers)).arrayBuffer();
    }

    public async uint8Array(): Promise<Uint8Array> {
        return new Uint8Array(await this.arrayBuffer());
    }

    public async blob(headers: [string, string][] | null = null): Promise<Blob> {
        return (await this.getResponse(headers)).blob();
    }

    public async wait(headers: [string, string][] | null = null): Promise<void> {
        await this.getResponse(headers);
    }

    private async getResponse(headers: [string, string][] | null): Promise<Response> {
        const response: Response = await this.promise;
        if (!response.ok) {
            throw await HTTPError.create(response);
        }

        if (headers) {
            headers.push(...response.headers.entries());
        }

        return response;
    }
}

export function get(url: string, headers: [string, string][] = [], cancellationToken: AbortSignal | null = null): HTTPResponse {
    return new HTTPResponse(fetch(url, {
        method: "GET",
        headers: headers,
        signal: cancellationToken
    }));
}

export function post(url: string, body: RequestInit["body"], headers: [string, string][] = [], cancellationToken: AbortSignal | null = null): HTTPResponse {
    return new HTTPResponse(fetch(url, {
        method: "POST",
        body: body,
        headers: headers,
        signal: cancellationToken
    }));
}

export function put(url: string, body: RequestInit["body"], headers: [string, string][] = [], cancellationToken: AbortSignal | null = null): HTTPResponse {
    return new HTTPResponse(fetch(url, {
        method: "PUT",
        body: body,
        headers: headers,
        signal: cancellationToken
    }));
}

export function delete$(url: string, headers: [string, string][] = [], cancellationToken: AbortSignal | null = null): HTTPResponse {
    return new HTTPResponse(fetch(url, {
        method: "DELETE",
        headers: headers,
        signal: cancellationToken
    }));
}

export async function head(url: string, headers: [string, string][], followRedirect: boolean = true, cancellationToken: AbortSignal | null = null): Promise<Response> {
    const response: Response = await fetch(url, {
        method: "HEAD",
        headers: headers,
        redirect: followRedirect ? "follow" : undefined,
        signal: cancellationToken
    });

    if (!response.ok) {
        throw await HTTPError.create(response);
    }

    return response;
}

export async function runHealthz(healthzUrl: string): Promise<boolean> {
    try {
        await get(healthzUrl).wait();
        return true;
    } catch {
        return false;
    }
}