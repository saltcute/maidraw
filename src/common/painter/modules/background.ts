import { wrapClip } from "@common/utils/ctxWrapper";
import { safeLoadImage } from "@common/utils/loadImage";
import type { Canvas, CanvasRenderingContext2D, Image } from "canvas";
import z from "zod/v4";
import { EXTENT, resolveExtent } from "../extent";
import { type Bounds, type DrawLayout, PainterModule } from "../painter";
import { type Theme, ThemeManager } from "../theme";

/**
 * Position and size of a box in CSS pixels, with the meaning of the CSS properties of the same name.
 */
export interface Placement {
    width: number;
    height: number;
    left?: number;
    right?: number;
    top?: number;
    bottom?: number;
    /**
     * Offset relative to the size of the box, like `translate` with percentages.
     */
    translate?: { x?: number; y?: number };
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

    /**
     * Bounds of an image scaled to cover a region while keeping its aspect ratio, like `background-size: cover`.
     *
     * @param align Position of the image in the region, from 0 (left or top) to 1 (right or bottom). Centered by default.
     */
    protected getCover(image: Image, region: Bounds, align: { x?: number; y?: number } = {}): Bounds & { scale: number } {
        const scale = Math.max(region.width / image.width, region.height / image.height);
        const width = image.width * scale;
        const height = image.height * scale;
        return {
            x: region.x + (region.width - width) * (align.x ?? 0.5),
            y: region.y + (region.height - height) * (align.y ?? 0.5),
            width,
            height,
            scale,
        };
    }
    protected drawCovered(ctx: CanvasRenderingContext2D, image: Image, region: Bounds) {
        const { x, y, width, height } = this.getCover(image, region);
        ctx.drawImage(image, x, y, width, height);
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
     * Bounds of a box placed in a region like CSS does for an absolutely positioned element.
     * The box is centered along an axis without an offset.
     *
     * @param pixelRatio Size of a CSS pixel on the canvas.
     */
    protected place(region: Bounds, placement: Placement, pixelRatio: number): Bounds {
        const width = placement.width * pixelRatio;
        const height = placement.height * pixelRatio;
        const offset = (extent: number, size: number, start?: number, end?: number) => {
            if (start !== undefined) return start * pixelRatio;
            if (end !== undefined) return extent - end * pixelRatio - size;
            return (extent - size) / 2;
        };
        return {
            x: region.x + offset(region.width, width, placement.left, placement.right) + width * (placement.translate?.x ?? 0),
            y: region.y + offset(region.height, height, placement.top, placement.bottom) + height * (placement.translate?.y ?? 0),
            width,
            height,
        };
    }
    /**
     * Load sprites, and return a function that draws them in order, each contained in the top left corner of its box like a background image in CSS.
     */
    protected async loadPlaced(theme: Theme<unknown>, region: Bounds, pixelRatio: number, sprites: readonly (readonly [string, Placement])[]) {
        const images = await Promise.all(sprites.map(([path]) => this.loadSprite(theme, path)));
        return (ctx: CanvasRenderingContext2D) => {
            for (const [index, [, placement]] of sprites.entries()) {
                this.drawContained(ctx, images[index], this.place(region, placement, pixelRatio), { x: 0, y: 0 });
            }
        };
    }
    /**
     * Fill a region with a vertical gradient, with the stops going from the bottom to the top like `linear-gradient(0deg, ...)`.
     */
    protected fillLinearGradient(ctx: CanvasRenderingContext2D, region: Bounds, stops: readonly (readonly [number, string])[]) {
        const gradient = ctx.createLinearGradient(0, region.y + region.height, 0, region.y);
        for (const [offset, color] of stops) gradient.addColorStop(offset, color);
        ctx.fillStyle = gradient;
        ctx.fillRect(region.x, region.y, region.width, region.height);
    }
    /**
     * Fill a region with a centered circular gradient that ends at the corners like `radial-gradient(circle, ...)`.
     */
    protected fillRadialGradient(ctx: CanvasRenderingContext2D, region: Bounds, stops: readonly (readonly [number, string])[]) {
        const x = region.x + region.width / 2;
        const y = region.y + region.height / 2;
        const gradient = ctx.createRadialGradient(x, y, 0, x, y, Math.hypot(region.width, region.height) / 2);
        for (const [offset, color] of stops) gradient.addColorStop(offset, color);
        ctx.fillStyle = gradient;
        ctx.fillRect(region.x, region.y, region.width, region.height);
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
