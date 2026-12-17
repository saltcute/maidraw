import { wrapClip, wrapContext, wrapTranslate } from "@common/utils/ctxWrapper";
import { safeLoadImage } from "@common/utils/loadImage";
import { Canvas, type CanvasRenderingContext2D, type Image } from "canvas";
import z from "zod/v4";
import { EXTENT, resolveExtent } from "../extent";
import { type Bounds, type DrawLayout, PainterModule } from "../painter";
import { type Theme, ThemeManager } from "../theme";

/**
 * How a layer designed for a fixed viewport fills a region of another size.
 *
 * - `cover`: scale the layer to cover the region and crop the overflow, like `background-size: cover`.
 * - `extend`: scale the layer to the width of the region. A region taller than the layer
 *   splits the layer at a row and fills the gap between both halves, instead of enlarging it.
 */
export const BACKGROUND_FIT = z.literal(["extend", "cover"]);

/**
 * Position of a layer in the region of a background.
 */
export interface LayerPlacement {
    x: number;
    width: number;
    height: number;
    scale: number;
    /**
     * Vertical position of the layer when it is anchored to the top of the region.
     */
    top: number;
    /**
     * Vertical position of the layer when it is anchored to the bottom of the region.
     * Equal to {@link LayerPlacement.top} when the layer covers the whole height of the region.
     */
    bottom: number;
}

/**
 * Row a layer is split at when it is extended, in the pixels of the layer.
 */
export interface LayerSplit {
    row: number;
    /**
     * Height of the band of rows around the split that is averaged to fill the gap.
     * Averaging smooths textures such as halftone dots, which would otherwise streak.
     */
    band: number;
}

/**
 * Base of the modules that recreate the background of a version from its layers.
 *
 * The background fills the region from the position of the element, by default up to the edges of the canvas,
 * so a background always matches the final size of a canvas that grows with its layout contributors.
 * It must not be a layout contributor itself.
 */
export abstract class BackgroundModule extends PainterModule {
    public static readonly ELEMENT = ThemeManager.ELEMENT.extend({
        x: z.number().default(0),
        y: z.number().default(0),
        width: EXTENT.default("canvas"),
        height: EXTENT.default("canvas"),
    });

    protected getRegion(element: z.infer<typeof BackgroundModule.ELEMENT>, layout?: DrawLayout): Bounds {
        return {
            x: element.x,
            y: element.y,
            width: resolveExtent(element.width, element.x, layout?.offset.x, layout?.canvas.width),
            height: resolveExtent(element.height, element.y, layout?.offset.y, layout?.canvas.height),
        };
    }
    protected async loadSprite(theme: Theme<unknown>, path: string) {
        return safeLoadImage(theme.getFile(path));
    }
    protected wrapRegion<T>(ctx: CanvasRenderingContext2D, region: Bounds, callback: () => T) {
        return wrapClip(ctx, callback, region.x, region.y, region.width, region.height, 0);
    }

    protected getPlacement(size: { width: number; height: number }, region: Bounds, fit: z.infer<typeof BACKGROUND_FIT>): LayerPlacement {
        const scale = fit === "cover" ? Math.max(region.width / size.width, region.height / size.height) : region.width / size.width;
        const width = size.width * scale;
        const height = size.height * scale;
        const x = region.x + (region.width - width) / 2;
        if (fit === "cover" || height >= region.height) {
            const y = region.y + (region.height - height) / 2;
            return { x, width, height, scale, top: y, bottom: y };
        }
        return { x, width, height, scale, top: region.y, bottom: region.y + region.height - height };
    }
    /**
     * Draw the whole layer anchored to the top or the bottom of the region,
     * for layers already split in two, such as scattered decorations.
     */
    protected drawAnchored(ctx: CanvasRenderingContext2D, image: Image, placement: LayerPlacement, edge: "top" | "bottom") {
        ctx.drawImage(image, placement.x, edge === "top" ? placement.top : placement.bottom, placement.width, placement.height);
    }
    /**
     * Draw a layer, splitting it at a row when the region is taller than the layer.
     * The upper half is anchored to the top, the lower half to the bottom, and the gap is filled with the averaged band around the split.
     */
    protected drawSplit(ctx: CanvasRenderingContext2D, image: Image, placement: LayerPlacement, split: LayerSplit) {
        const { x, width, height, scale, top, bottom } = placement;
        if (top === bottom) {
            ctx.drawImage(image, x, top, width, height);
            return;
        }
        // Integer boundaries keep the halves and the gap from blending into a visible seam.
        const topEnd = Math.round(top + split.row * scale);
        const bottomStart = Math.round(bottom + split.row * scale);
        wrapClip(ctx, () => ctx.drawImage(image, x, top, width, height), x, top, width, topEnd - top, 0);
        wrapClip(ctx, () => ctx.drawImage(image, x, bottom, width, height), x, bottomStart, width, bottom + height - bottomStart, 0);

        const row = this.getAveragedRow(image, split, Math.max(1, Math.round(width)));
        // `repeat-y` of node-canvas stops short of rectangles that do not start at the origin.
        // The fill is exactly one row wide, so repeating horizontally as well changes nothing.
        const pattern = ctx.createPattern(row, "repeat");
        if (!pattern) return;
        wrapContext(ctx, () => {
            ctx.translate(x, 0);
            ctx.fillStyle = pattern;
            ctx.fillRect(0, topEnd, row.width, bottomStart - topEnd);
        });

        // Fade the texture of both halves into the gap instead of cutting it off at the split.
        const feather = Math.round(split.band * scale);
        if (feather <= 0) return;
        const fade = new Canvas(row.width, feather);
        const fadeCtx = fade.getContext("2d");
        const fadePattern = fadeCtx.createPattern(row, "repeat");
        if (!fadePattern) return;
        fadeCtx.fillStyle = fadePattern;
        fadeCtx.fillRect(0, 0, fade.width, fade.height);
        const gradient = fadeCtx.createLinearGradient(0, 0, 0, feather);
        gradient.addColorStop(0, "rgba(0, 0, 0, 0)");
        gradient.addColorStop(1, "rgba(0, 0, 0, 1)");
        fadeCtx.globalCompositeOperation = "destination-in";
        fadeCtx.fillStyle = gradient;
        fadeCtx.fillRect(0, 0, fade.width, fade.height);
        // The fade becomes opaque toward the gap, above the top half and mirrored below the bottom half.
        ctx.drawImage(fade, x, topEnd - feather);
        wrapTranslate(ctx, x, bottomStart + feather, () => {
            ctx.scale(1, -1);
            ctx.drawImage(fade, 0, 0);
        });
    }
    /**
     * Average the band of rows around a split into a single row, resampled to the given width.
     * Colors are averaged with premultiplied alpha, so transparent pixels do not darken their neighbors.
     */
    private getAveragedRow(image: Image, split: LayerSplit, targetWidth: number) {
        const sourceWidth = image.width;
        const start = Math.min(Math.max(0, Math.round(split.row - split.band / 2)), image.height - 1);
        const end = Math.min(image.height, start + Math.max(1, Math.round(split.band)));
        const rows = end - start;

        const source = new Canvas(sourceWidth, rows);
        const sourceCtx = source.getContext("2d");
        sourceCtx.drawImage(image, 0, -start);
        const pixels = sourceCtx.getImageData(0, 0, sourceWidth, rows).data;

        const sums = new Float64Array(sourceWidth * 4);
        for (let y = 0; y < rows; ++y) {
            for (let x = 0; x < sourceWidth; ++x) {
                const index = (y * sourceWidth + x) * 4;
                const alpha = pixels[index + 3];
                sums[x * 4 + 0] += pixels[index + 0] * alpha;
                sums[x * 4 + 1] += pixels[index + 1] * alpha;
                sums[x * 4 + 2] += pixels[index + 2] * alpha;
                sums[x * 4 + 3] += alpha;
            }
        }

        const row = new Canvas(targetWidth, 1);
        const rowCtx = row.getContext("2d");
        const output = rowCtx.createImageData(targetWidth, 1);
        for (let x = 0; x < targetWidth; ++x) {
            const sourceX = Math.min(Math.max(0, ((x + 0.5) * sourceWidth) / targetWidth - 0.5), sourceWidth - 1);
            const left = Math.floor(sourceX);
            const right = Math.min(left + 1, sourceWidth - 1);
            const t = sourceX - left;
            const sample = (channel: number) => sums[left * 4 + channel] * (1 - t) + sums[right * 4 + channel] * t;
            const alpha = sample(3);
            if (alpha <= 0) continue;
            output.data[x * 4 + 0] = Math.round(sample(0) / alpha);
            output.data[x * 4 + 1] = Math.round(sample(1) / alpha);
            output.data[x * 4 + 2] = Math.round(sample(2) / alpha);
            output.data[x * 4 + 3] = Math.round(alpha / rows);
        }
        rowCtx.putImageData(output, 0, 0);
        return row;
    }
    /**
     * Repeat an image over an area, starting from the top left corner of the area.
     */
    protected drawTiled(ctx: CanvasRenderingContext2D, image: Image, area: Bounds, tile: { width: number; height: number }) {
        // Integer tiles keep neighboring tiles from blending into a visible seam.
        const tileWidth = Math.max(1, Math.round(tile.width));
        const tileHeight = Math.max(1, Math.round(tile.height));
        const left = Math.round(area.x);
        const top = Math.round(area.y);
        wrapClip(
            ctx,
            () => {
                for (let y = top; y < area.y + area.height; y += tileHeight) {
                    for (let x = left; x < area.x + area.width; x += tileWidth) {
                        ctx.drawImage(image, x, y, tileWidth, tileHeight);
                    }
                }
            },
            area.x,
            area.y,
            area.width,
            area.height,
            0,
        );
    }
    /**
     * Draw an image as large as it fits in a box while keeping its aspect ratio.
     *
     * @param align Position of the image in the box, from 0 (left or top) to 1 (right or bottom). Centered by default.
     */
    protected drawContained(ctx: CanvasRenderingContext2D, image: Image | Canvas, box: Bounds, align: { x?: number; y?: number } = {}) {
        const scale = Math.min(box.width / image.width, box.height / image.height);
        const width = image.width * scale;
        const height = image.height * scale;
        ctx.drawImage(image, box.x + (box.width - width) * (align.x ?? 0.5), box.y + (box.height - height) * (align.y ?? 0.5), width, height);
    }
    /**
     * Continue a layer below its bottom edge, by repeating its lowest rows mirrored back and forth.
     * Every repetition meets the previous one at the same row, so organic textures such as water continue without a seam.
     *
     * @param band Amount of rows to repeat, in the pixels of the layer.
     * @param bottom Vertical position to continue the layer to.
     */
    protected drawMirroredBelow(
        ctx: CanvasRenderingContext2D,
        image: Image,
        layer: { x: number; y: number; scale: number },
        band: number,
        bottom: number,
    ) {
        const width = image.width * layer.scale;
        const start = Math.round(layer.y + image.height * layer.scale);
        const height = Math.max(1, Math.round(band * layer.scale));
        const strip = new Canvas(Math.max(1, Math.round(width)), height);
        strip.getContext("2d").drawImage(image, 0, height - image.height * layer.scale, strip.width, image.height * layer.scale);
        for (let y = start, mirrored = true; y < bottom; y += height, mirrored = !mirrored) {
            wrapTranslate(ctx, layer.x, mirrored ? y + height : y, () => {
                if (mirrored) ctx.scale(1, -1);
                ctx.drawImage(strip, 0, 0, width, height);
            });
        }
    }

    /**
     * An extent of `canvas` is measured as 0, the canvas is not resolved yet while measuring.
     */
    public async getBounds(
        _ctx: CanvasRenderingContext2D,
        _theme: Theme<unknown>,
        element: z.infer<typeof BackgroundModule.ELEMENT>,
        _painterCtx?: unknown,
    ): Promise<Bounds> {
        return this.getRegion(element);
    }
    public async getMinimumBounds(
        ctx: CanvasRenderingContext2D,
        theme: Theme<unknown>,
        element: z.infer<typeof BackgroundModule.ELEMENT>,
        painterCtx?: unknown,
    ): Promise<Bounds> {
        return this.getBounds(ctx, theme, element, painterCtx);
    }
}
