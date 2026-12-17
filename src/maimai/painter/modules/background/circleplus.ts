import type { DrawLayout } from "@common/painter/painter";
import type { Theme } from "@common/painter/theme";
import type { CanvasRenderingContext2D } from "canvas";
import z from "zod/v4";
import { CircleSeriesBackgroundModule } from "./circleSeries";

/**
 * Background of the official website of maimai DX CiRCLE PLUS, recreated from its layers.
 *
 * The region is the rounded panel of the website, the frame around the panel is left out.
 */
export class CirclePlusBackgroundModule extends CircleSeriesBackgroundModule {
    private static readonly GRADIENT = [
        [0.27, "#ffbcd7"],
        [0.35, "#fc9ccc"],
        [0.56, "#ff97ef"],
        [0.77, "#bf9cff"],
        [0.98, "#55e5fd"],
    ] as const;

    public static readonly SCHEMA = CircleSeriesBackgroundModule.ELEMENT.extend({
        type: z.literal("background-circleplus"),
        /**
         * Size of a CSS pixel of the website on the canvas.
         */
        pixelRatio: z.number().positive().default(2),
        sprites: CircleSeriesBackgroundModule.SPRITES.extend({
            floating: CircleSeriesBackgroundModule.SPRITES.shape.floating.extend({ ringPink: z.string(), ringOrange: z.string() }),
        }),
    });

    public async draw(
        ctx: CanvasRenderingContext2D,
        theme: Theme<unknown>,
        element: z.infer<typeof CirclePlusBackgroundModule.SCHEMA>,
        _painterCtx?: unknown,
        layout?: DrawLayout,
    ) {
        const region = this.getRegion(element, layout);
        if (region.width <= 0 || region.height <= 0) return;
        const { sprites, pixelRatio } = element;
        const [drawPattern, drawSprites] = await Promise.all([
            this.loadPattern(theme, region, sprites.pattern),
            this.loadPlaced(theme, region, pixelRatio, [
                // Unlike in CiRCLE, these corners are behind the other elements.
                [sprites.corners.topRight, { right: 0, top: 0, width: 568, height: 1155 }],
                [sprites.corners.bottomLeft, { left: 0, bottom: 0, width: 280, height: 911 }],
                ...this.getTiles(sprites),
                [sprites.stars.pink, { left: 268, top: 562, width: 90, height: 306, translate: { y: -0.2 } }],
                [sprites.stars.pink, { right: 300, top: 402, width: 52, height: 174, translate: { y: 0.75 } }],
                ...this.getYellowStars(sprites),
                ...this.getCircles(sprites, 530),
                ...this.getFloating(sprites),
                [sprites.floating.ringPink, { left: 200, top: 500, width: 120, height: 120 }],
                [sprites.floating.ringOrange, { right: 200, top: 600, width: 120, height: 120 }],
                [sprites.corners.topLeft, CircleSeriesBackgroundModule.CORNERS.topLeft],
                [sprites.corners.bottomRight, CircleSeriesBackgroundModule.CORNERS.bottomRight],
            ]),
        ]);

        this.wrapRegion(ctx, region, () => {
            this.fillRadialGradient(ctx, region, CirclePlusBackgroundModule.GRADIENT);
            drawPattern(ctx);
            drawSprites(ctx);
        });
    }
}
