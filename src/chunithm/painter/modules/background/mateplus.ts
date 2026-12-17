import { BACKGROUND_FIT, BackgroundModule } from "@common/painter/modules/background";
import type { DrawLayout } from "@common/painter/painter";
import type { Theme } from "@common/painter/theme";
import type { CanvasRenderingContext2D } from "canvas";
import z from "zod/v4";

/**
 * Background of the official website of CHUNITHM Mate PLUS, recreated from its layers.
 *
 * The layers are laid out like the website, for a viewport as wide as the region.
 * With the `extend` fit, a region taller than the website splits the layers at the middle,
 * so the decorations stay in the corners while the large circle stretches into a stadium.
 */
export class MatePlusBackgroundModule extends BackgroundModule {
    /**
     * Viewport of the website the layers are designed for, in CSS pixels. Fixed sizes of the website are relative to its width.
     */
    private static readonly VIEWPORT = { width: 1400, height: 788 };
    /**
     * Row the layers split at. Only the outline of the circle crosses this row of the frame.
     */
    private static readonly SPLIT_ROW = 435;

    public static readonly SCHEMA = BackgroundModule.ELEMENT.extend({
        type: z.literal("background-mateplus"),
        fit: BACKGROUND_FIT.default("extend"),
        /**
         * Column of chat lines on the left.
         */
        comments: z.boolean().default(true),
        /**
         * Speech bubbles on the right, centered on the region.
         */
        bubbles: z.boolean().default(true),
        /**
         * Scrolling text along the top and bottom edges.
         */
        ticker: z.boolean().default(true),
        sprites: z.object({
            base: z.string(),
            frame: z.string(),
            /**
             * Scattered shapes, separated into the shapes anchored to the top and the ones anchored to the bottom.
             */
            shapes: z.object({
                top: z.string(),
                bottom: z.string(),
            }),
            scribbles: z.string(),
            comments: z.string(),
            bubbles: z.string(),
            ticker: z.string(),
        }),
    });

    public async draw(
        ctx: CanvasRenderingContext2D,
        theme: Theme<unknown>,
        element: z.infer<typeof MatePlusBackgroundModule.SCHEMA>,
        _painterCtx?: unknown,
        layout?: DrawLayout,
    ) {
        const region = this.getRegion(element, layout);
        if (region.width <= 0 || region.height <= 0) return;
        const { sprites } = element;
        const [base, frame, shapesTop, shapesBottom, scribbles, comments, bubbles, ticker] = await Promise.all(
            [
                sprites.base,
                sprites.frame,
                sprites.shapes.top,
                sprites.shapes.bottom,
                sprites.scribbles,
                element.comments ? sprites.comments : undefined,
                element.bubbles ? sprites.bubbles : undefined,
                element.ticker ? sprites.ticker : undefined,
            ].map((path) => (path === undefined ? undefined : this.loadSprite(theme, path))),
        );
        if (!base || !frame || !shapesTop || !shapesBottom || !scribbles) return;

        // Size of a CSS pixel of the website.
        const unit = region.width / MatePlusBackgroundModule.VIEWPORT.width;

        await this.wrapRegion(ctx, region, () => {
            this.drawSplit(ctx, base, this.getPlacement(base, region, element.fit), { row: MatePlusBackgroundModule.SPLIT_ROW, band: 60 });
            if (comments) {
                const tile = { width: 500 * unit, height: 1088 * unit };
                this.drawTiled(ctx, comments, { x: region.x + region.width * 0.2, y: region.y, width: tile.width, height: region.height }, tile);
            }
            this.drawSplit(ctx, frame, this.getPlacement(frame, region, element.fit), { row: MatePlusBackgroundModule.SPLIT_ROW, band: 16 });
            if (ticker) {
                const tile = { width: (ticker.width / ticker.height) * 10 * unit, height: 10 * unit };
                this.drawTiled(ctx, ticker, { x: region.x, y: region.y + 2 * unit, width: region.width, height: tile.height }, tile);
                this.drawTiled(ctx, ticker, { x: region.x, y: region.y + region.height - 12 * unit, width: region.width, height: tile.height }, tile);
            }
            if (bubbles) {
                const box = { width: region.width * 0.4, height: region.height * 0.5 };
                this.drawContained(ctx, bubbles, {
                    x: region.x + region.width * 0.65 - box.width / 2,
                    y: region.y + region.height * 0.45 - box.height / 2,
                    ...box,
                });
            }
            const shapes = this.getPlacement(shapesTop, region, element.fit);
            this.drawAnchored(ctx, shapesTop, shapes, "top");
            this.drawAnchored(ctx, shapesBottom, shapes, "bottom");
            this.drawSplit(ctx, scribbles, this.getPlacement(scribbles, region, element.fit), { row: MatePlusBackgroundModule.SPLIT_ROW, band: 16 });
        });
    }
}
