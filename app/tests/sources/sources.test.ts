import {describe, expect, it, vi} from "vitest";
import {getSource, getSourceKeyFromName, SupportedSource} from "@sources/index";
import * as doodstream from "@sources/doodstream";
import * as filemoon from "@sources/filemoon";
import * as gupload from "@sources/gupload";
import * as vidara from "@sources/vidara";
import * as vidmoly from "@sources/vidmoly";
import * as vidoza from "@sources/vidoza";
import * as voe from "@sources/voe";
import * as speedfiles from "@sources/speedfiles";
import * as http from "@utils/http";

describe("Stream Sources Registry", () => {
    const allExpectedSources: SupportedSource[] = [
        "voe",
        "vidoza",
        "vidmoly",
        "speedfiles",
        "luluvdo",
        "loadx",
        "doodstream",
        "filemoon",
        "gupload",
        "vidara"
    ];

    it("registers and retrieves all expected sources", () => {
        for (const sourceKey of allExpectedSources) {
            const source = getSource(sourceKey);
            expect(source).not.toBeNull();
            expect(typeof source?.getStream).toBe("function");
            expect(typeof source?.getPreviewImage).toBe("function");
            expect(typeof source?.getHeaders).toBe("function");
        }
    });

    it("maps source names case-insensitively and returns correct keys", () => {
        expect(getSourceKeyFromName("VOE")).toBe("voe");
        expect(getSourceKeyFromName("voe")).toBe("voe");
        expect(getSourceKeyFromName("Vidoza")).toBe("vidoza");
        expect(getSourceKeyFromName("Vidmoly")).toBe("vidmoly");
        expect(getSourceKeyFromName("SpeedFiles")).toBe("speedfiles");
        expect(getSourceKeyFromName("LuluVDO")).toBe("luluvdo");
        expect(getSourceKeyFromName("LoadX")).toBe("loadx");
        expect(getSourceKeyFromName("Doodstream")).toBe("doodstream");
        expect(getSourceKeyFromName("Filemoon")).toBe("filemoon");
        expect(getSourceKeyFromName("Gupload")).toBe("gupload");
        expect(getSourceKeyFromName("gupload")).toBe("gupload");
        expect(getSourceKeyFromName("Vidara")).toBe("vidara");
        expect(getSourceKeyFromName("vidara")).toBe("vidara");
        expect(getSourceKeyFromName("NonExistent")).toBeNull();
    });

    it("extracts direct stream link from Filemoon packed JS mock", async () => {
        const mockHtml = `
            <html>
                <script>
                    eval(function(p,a,c,k,e,d){return p}('sources:[{file:"https://filemoon.example/master.m3u8"}]',10,1,'filemoon'.split('|')))
                </script>
            </html>
        `;

        vi.spyOn(http, "get").mockImplementation(() => {
            return {
                text: async () => mockHtml
            } as any;
        });

        const streamUrl = await filemoon.getStream("https://filemoon.sx/e/test1234");
        expect(streamUrl).toBe("https://filemoon.example/master.m3u8");
        vi.restoreAllMocks();
    });

    it("extracts direct stream link from DoodStream page mock", async () => {
        const mockHtml = `<html><body><script>$.get('/pass_md5/sample123'); token=xyztoken123;</script></body></html>`;
        const mockMd5Html = `https://video.doodstream.example/play/`;

        vi.spyOn(http, "get").mockImplementation((url: string) => {
            return {
                text: async () => {
                    if (url.includes("pass_md5")) {
                        return mockMd5Html;
                    }
                    return mockHtml;
                }
            } as any;
        });

        const link = await doodstream.getStream("https://dood.li/e/sample");
        expect(link).toContain("https://video.doodstream.example/play/");
        expect(link).toContain("token=xyztoken123");
        expect(link).toContain("expiry=");
        vi.restoreAllMocks();
    });

    it("extracts direct stream link from Gupload player mock", async () => {
        // Prepare XOR encrypted config
        const key = "my_secret_key";
        const keyBytes = new TextEncoder().encode(key);
        const configJson = JSON.stringify({ videoUrl: "https://gupload.example/stream.mp4" });
        const configBytes = new TextEncoder().encode(configJson);

        const cipher = new Uint8Array(configBytes.length);
        for (let i = 0; i < configBytes.length; i++) {
            cipher[i] = configBytes[i] ^ keyBytes[i % keyBytes.length];
        }

        let cipherBinary = "";
        for (let i = 0; i < cipher.length; i++) {
            cipherBinary += String.fromCharCode(cipher[i]);
        }
        const b64Cipher = btoa(cipherBinary);

        const mockHtml = `
            var _p = ['my_', 'secret_', 'key'];
            var _cfg = _dp('dummy~${b64Cipher}');
        `;

        vi.spyOn(http, "get").mockImplementation(() => {
            return {
                text: async () => mockHtml
            } as any;
        });

        const streamUrl = await gupload.getStream("https://gupload.xyz/v/test1234");
        expect(streamUrl).toBe("https://gupload.example/stream.mp4");
        vi.restoreAllMocks();
    });

    it("extracts direct stream link from Vidara player mock", async () => {
        vi.spyOn(http, "get").mockImplementation(() => {
            return {
                text: async () => "<html></html>"
            } as any;
        });

        vi.spyOn(http, "post").mockImplementation(() => {
            return {
                json: async () => ({ streaming_url: "https://vidara.example/stream.m3u8" })
            } as any;
        });

        const streamUrl = await vidara.getStream("https://vidara.to/e/abcdef123");
        expect(streamUrl).toBe("https://vidara.example/stream.m3u8");
        vi.restoreAllMocks();
    });

    it("extracts direct link and preview image from Vidmoly mock", async () => {
        const mockHtml = `
            <html>
                <script>
                    var player = {
                        file: 'https://vidmoly.example/master.m3u8',
                        image: 'https://vidmoly.example/preview.jpg'
                    };
                </script>
            </html>
        `;

        vi.spyOn(http, "get").mockImplementation(() => {
            return {
                text: async () => mockHtml
            } as any;
        });

        const streamUrl = await vidmoly.getStream("https://vidmoly.biz/e/test");
        const previewUrl = await vidmoly.getPreviewImage("https://vidmoly.biz/e/test");

        expect(streamUrl).toBe("https://vidmoly.example/master.m3u8");
        expect(previewUrl).toBe("https://vidmoly.example/preview.jpg");
        expect(vidmoly.getHeaders()).toEqual([["Referer", "https://vidmoly.biz"]]);
        vi.restoreAllMocks();
    });

    it("extracts direct link and preview image from Vidoza mock", async () => {
        const mockHtml = `
            <html>
                sourcesCode:
                src: "https://vidoza.example/video.mp4"
                poster: "https://vidoza.example/poster.jpg"
            </html>
        `;

        vi.spyOn(http, "get").mockImplementation(() => {
            return {
                text: async () => mockHtml
            } as any;
        });

        const streamUrl = await vidoza.getStream("https://videzz.net/embed-test.html");
        const previewUrl = await vidoza.getPreviewImage("https://videzz.net/embed-test.html");

        expect(streamUrl).toBe("https://vidoza.example/video.mp4");
        expect(previewUrl).toBe("https://vidoza.example/poster.jpg");
        vi.restoreAllMocks();
    });

    it("extracts direct link from VOE encoded payload", async () => {
        // Test VOE multi-step encoding
        // step 5: btoa JSON -> step 4: reverse + shift(+3) -> step 3: btoa -> step 2: replace underscores -> step 1: rot13
        const originalJson = JSON.stringify({ source: "https://voe.example/playlist.m3u8" });
        const step5 = btoa(originalJson);
        const step4 = step5.split("").reverse().join("").shift(3);
        const step3 = btoa(step4);
        const step2 = step3;
        const step1 = step2.rot13();

        const mockHtml = `
            <html>
                <script type="application/json">
                    ["${step1}"]
                </script>
            </html>
        `;

        vi.spyOn(http, "get").mockImplementation(() => {
            return {
                text: async () => mockHtml
            } as any;
        });

        const streamUrl = await voe.getStream("https://voe.sx/e/test1234");
        expect(streamUrl).toBe("https://voe.example/playlist.m3u8");
        vi.restoreAllMocks();
    });

    it("extracts direct link from SpeedFiles encoded payload", async () => {
        const targetUrl = "https://speedfiles.example/video.mp4";
        // decode algorithm:
        // atob(shifted.swapCase().reverse()) = targetUrl
        // shifted = targetUrl.reverse().swapCase() (base64 encoded) -> shift(-3) was applied, so to encode we shift(+3)
        const b64Target = btoa(targetUrl).reverse().swapCase();
        const shifted = b64Target.shift(3);

        let hex = "";
        for (let i = 0; i < shifted.length; i++) {
            hex += shifted.charCodeAt(i).toString(16).padStart(2, "0");
        }

        const step2 = btoa(hex.reverse()).reverse().swapCase();
        const encodedData = btoa(step2);

        const mockHtml = `
            <html>
                var _0x5opu234 = "${encodedData}";
            </html>
        `;

        vi.spyOn(http, "get").mockImplementation(() => {
            return {
                text: async () => mockHtml
            } as any;
        });

        const streamUrl = await speedfiles.getStream("https://speedfiles.example/e/123");
        expect(streamUrl).toBe(targetUrl);
        vi.restoreAllMocks();
    });
});
