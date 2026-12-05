import * as voe from "@sources/voe";
import * as vidoza from "@sources/vidoza";
import * as vidmoly from "@sources/vidmoly";
import * as speedfiles from "@sources/speedfiles";
import * as luluvdo from "@sources/luluvdo";
import * as loadx from "@sources/loadx";
import * as doodstream from "@sources/doodstream";
import * as filemoon from "@sources/filemoon";
import * as gupload from "@sources/gupload";
import * as vidara from "@sources/vidara";

export interface IStreamSource {
    getStream(embeddedURL: string): Promise<string>;

    getPreviewImage(embeddedURL: string): Promise<string>;

    getHeaders(): [string, string][];
}

export type SupportedSource =
    | "voe"
    | "vidoza"
    | "vidmoly"
    | "speedfiles"
    | "luluvdo"
    | "loadx"
    | "doodstream"
    | "filemoon"
    | "gupload"
    | "vidara";

const supportedSources: Record<SupportedSource, IStreamSource> = {
    voe: voe,
    vidoza: vidoza,
    vidmoly: vidmoly,
    speedfiles: speedfiles,
    luluvdo: luluvdo,
    loadx: loadx,
    doodstream: doodstream,
    filemoon: filemoon,
    gupload: gupload,
    vidara: vidara,
};

export function getSource(name: string | SupportedSource): IStreamSource | null {
    if (!(name in supportedSources)) {
        let key: string | null = getSourceKeyFromName(name);
        if (!key) {
            return null;
        }
        name = key;
    }

    return supportedSources[name as SupportedSource];
}

export function getSourceKeyFromName(name: string): SupportedSource | null {
    switch (name.toLowerCase()) {
        case "voe":
            return "voe";
        case "vidoza":
            return "vidoza";
        case "vidmoly":
            return "vidmoly";
        case "speedfiles":
            return "speedfiles";
        case "luluvdo":
            return "luluvdo";
        case "loadx":
            return "loadx";
        case "doodstream":
            return "doodstream";
        case "filemoon":
            return "filemoon";
        case "gupload":
            return "gupload";
        case "vidara":
            return "vidara";
        default:
            return null;
    }
}