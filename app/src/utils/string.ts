declare global {
    interface String {
        reverse(): string;

        swapCase(): string;

        rot13(): string;

        shift(offset: number): string;
    }
}

String.prototype.reverse = function (): string {
    return this
        .valueOf()
        .split("")
        .reverse()
        .join("");
}

String.prototype.swapCase = function (): string {
    return this
        .valueOf()
        .split("")
        .map(char => char == char.toUpperCase()
            ? char.toLowerCase()
            : char.toUpperCase())
        .join("");
}

String.prototype.rot13 = function (): string {
    return this
        .valueOf()
        .replace(/[a-zA-Z]/g, (char) => {
            const code = char.charCodeAt(0);
            if (code >= 65 && code <= 90) {
                return String.fromCharCode(((code - 65 + 13) % 26) + 65);
            }
            return String.fromCharCode(((code - 97 + 13) % 26) + 97);
        });
}

String.prototype.shift = function (offset: number): string {
    return this
        .valueOf()
        .split("")
        .map(char => String.fromCharCode(char.charCodeAt(0) + offset))
        .join("");
}

export function base64UrlDecode(input: string): Uint8Array {
    let s: string = input.replace(/-/g, "+").replace(/_/g, "/");
    const pad: number = s.length % 4;
    if (pad) {
        s += "=".repeat(4 - pad);
    }

    const binary: string = atob(s);
    const bytes: Uint8Array = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
}

export function decodeBaseN(token: string, radix: number): number {
    const alphabet = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
    let result = 0;
    for (const c of token) {
        const digit = alphabet.indexOf(c);
        if (digit < 0 || digit >= radix) {
            return -1;
        }
        result = result * radix + digit;
    }
    return result;
}

export function unpackJS(packed: string, radix: number, keywords: string[]): string {
    return packed.replace(/\b(\w+)\b/g, (match) => {
        const index = decodeBaseN(match, radix);
        if (index >= 0 && index < keywords.length && keywords[index]) {
            return keywords[index];
        }
        return match;
    });
}

export {};