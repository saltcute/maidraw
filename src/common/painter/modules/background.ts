import { wrapClip } from "@common/utils/ctxWrapper";
import { safeLoadImage } from "@common/utils/loadImage";
import type { Canvas, CanvasRenderingContext2D, Image } from "canvas";
import z from "zod/v4";
import { EXTENT, resolveExtent } from "../extent";
import { type Bounds, type DrawLayout, PainterModule } from "../painter";
import { type Theme, ThemeManager } from "../theme";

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
