import { BackgroundModule } from "@common/painter/modules/background";
import type { DrawLayout } from "@common/painter/painter";
import type { Theme } from "@common/painter/theme";
import type { CanvasRenderingContext2D } from "canvas";
import z from "zod/v4";

/**
 * Background of the official website of CHUNITHM Mate PLUS, recreated from its layers.
 *
 * Laid out like the website does for a viewport of the size of the region: every illustrated layer scales to cover the region,
 * the bubbles are placed relative to its size, and the comments and the ticker have a fixed size.
 */
export class MatePlusBackgroundModule extends BackgroundModule {
    /**
     * Size of a CSS pixel of the website, as on a high density display.
     */
    private static readonly PIXEL_RATIO = 2;

    public static readonly SCHEMA = BackgroundModule.ELEMENT.extend({
        type: z.literal("background-mateplus"),
        /**
         * Column of chat lines on the left.
         */
        comments: z.boolean().default(true),
        /**
         * Speech bubbles on the right.
         */
        bubbles: z.boolean().default(true),
        /**
         * Scrolling text along the top and bottom edges.
         */
        ticker: z.boolean().default(true),
        sprites: z.object({
            base: z.string(),
            frame: z.string(),
            shapes: z.string(),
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
        const load = (path: string) => this.loadSprite(theme, path);
        const [base, frame, shapes, scribbles] = await Promise.all([
            load(sprites.base),
            load(sprites.frame),
            load(sprites.shapes),
            load(sprites.scribbles),
        ]);
        const comments = element.comments ? await load(sprites.comments) : undefined;
        const bubbles = element.bubbles ? await load(sprites.bubbles) : undefined;
        const ticker = element.ticker ? await load(sprites.ticker) : undefined;

        const unit = MatePlusBackgroundModule.PIXEL_RATIO;

        this.wrapRegion(ctx, region, () => {
            this.drawCovered(ctx, base, region);
            if (comments) {
                const tile = { width: 500 * unit, height: 1088 * unit };
                this.drawTiled(ctx, comments, { x: region.x + region.width * 0.2, y: region.y, width: tile.width, height: region.height }, tile);
            }
            this.drawCovered(ctx, frame, region);
            if (ticker) {
                const height = 10 * unit;
                const scale = Math.max(region.width / ticker.width, height / ticker.height);
                const tile = { width: ticker.width * scale, height: ticker.height * scale };
                this.drawTiled(ctx, ticker, { x: region.x, y: region.y + 2 * unit, width: region.width, height }, tile);
                this.drawTiled(ctx, ticker, { x: region.x, y: region.y + region.height - 2 * unit - height, width: region.width, height }, tile);
            }
            if (bubbles) {
                this.drawContained(ctx, bubbles, {
                    x: region.x + region.width * 0.45,
                    y: region.y + region.height * 0.2,
                    width: region.width * 0.4,
                    height: region.height * 0.5,
                });
            }
            this.drawCovered(ctx, shapes, region);
            this.drawCovered(ctx, scribbles, region);
        });
    }
}
