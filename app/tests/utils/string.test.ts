import {describe, expect, it} from "vitest";
import {base64UrlDecode, decodeBaseN, unpackJS} from "@utils/string";

describe("String utilities", () => {
    it("reverses strings correctly", () => {
        expect("hello".reverse()).toBe("olleh");
        expect("AniStream".reverse()).toBe("maertSinA");
        expect("".reverse()).toBe("");
    });

    it("swaps letter case correctly", () => {
        expect("Hello World".swapCase()).toBe("hELLO wORLD");
        expect("AbCdEfG123!".swapCase()).toBe("aBcDeFg123!");
    });

    it("applies ROT13 correctly", () => {
        expect("Hello".rot13()).toBe("Uryyb");
        expect("Uryyb".rot13()).toBe("Hello");
        expect("The Quick Brown Fox 123!".rot13()).toBe("Gur Dhvpx Oebja Sbk 123!");
    });

    it("shifts character codes by given offset", () => {
        expect("def".shift(-3)).toBe("abc");
        expect("abc".shift(3)).toBe("def");
    });

    it("decodes base64url input into Uint8Array", () => {
        // Base64url with - and _
        const encoded = "AQID-_"; // 0x01, 0x02, 0x03, 0xfb, 0xef (with padding handled)
        const bytes = base64UrlDecode(encoded);
        expect(bytes).toBeInstanceOf(Uint8Array);
        expect(bytes.length).toBeGreaterThan(0);
    });

    it("decodes base-N numbers up to base 62", () => {
        expect(decodeBaseN("10", 10)).toBe(10);
        expect(decodeBaseN("10", 16)).toBe(16);
        expect(decodeBaseN("a", 16)).toBe(10);
        expect(decodeBaseN("z", 36)).toBe(35);
        expect(decodeBaseN("A", 62)).toBe(36);
        expect(decodeBaseN("Z", 62)).toBe(61);
        expect(decodeBaseN("!", 10)).toBe(-1);
    });

    it("unpacks Dean Edwards packed JavaScript", () => {
        const packed = "0 1 2";
        const radix = 10;
        const keywords = ["const", "x", "= 42;"];
        expect(unpackJS(packed, radix, keywords)).toBe("const x = 42;");
    });
});
