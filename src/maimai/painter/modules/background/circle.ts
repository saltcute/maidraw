import type { DrawLayout } from "@common/painter/painter";
import type { Theme } from "@common/painter/theme";
import type { CanvasRenderingContext2D } from "canvas";
import z from "zod/v4";
import { CircleSeriesBackgroundModule } from "./circleSeries";

/**
 * Background of the official website of maimai DX CiRCLE, recreated from its layers.
 */
export class CircleBackgroundModule extends CircleSeriesBackgroundModule {
    private static readonly GRADIENT = [
        [0.4, "#ffb7cd"],
        [1, "#ff4799"],
    ] as const;

    public static readonly SCHEMA = CircleSeriesBackgroundModule.ELEMENT.extend({
        type: z.literal("background-circle"),
        /**
         * Size of a CSS pixel of the website on the canvas.
         */
        pixelRatio: z.number().positive().default(1),
        sprites: CircleSeriesBackgroundModule.SPRITES,
    });

    public async draw(
        ctx: CanvasRenderingContext2D,
        theme: Theme<unknown>,
        element: z.infer<typeof CircleBackgroundModule.SCHEMA>,
        _painterCtx?: unknown,
        layout?: DrawLayout,
    ) {
        const region = this.getRegion(element, layout);
        if (region.width <= 0 || region.height <= 0) return;
        const { sprites, pixelRatio } = element;
        const [drawPattern, drawSprites] = await Promise.all([
            this.loadPattern(theme, region, sprites.pattern),
            this.loadPlaced(theme, region, pixelRatio, [
                ...this.getTiles(sprites),
                [sprites.stars.pink, { left: 268, top: 562, width: 90, height: 306, translate: { y: 0.9 } }],
                [sprites.stars.pink, { right: 300, top: 402, width: 52, height: 174, translate: { y: -1.1 } }],
                ...this.getYellowStars(sprites),
                ...this.getCircles(sprites, 898),
                ...this.getFloating(sprites),
                [sprites.corners.topLeft, CircleSeriesBackgroundModule.CORNERS.topLeft],
                [sprites.corners.topRight, { right: 0, top: 0, width: 316, height: 382 }],
                [sprites.corners.bottomLeft, { left: 0, bottom: 0, width: 231, height: 429 }],
                [sprites.corners.bottomRight, CircleSeriesBackgroundModule.CORNERS.bottomRight],
            ]),
        ]);

        this.wrapRegion(ctx, region, () => {
            this.fillRadialGradient(ctx, region, CircleBackgroundModule.GRADIENT);
            drawPattern(ctx);
            drawSprites(ctx);
        });
    }
}
