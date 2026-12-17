import type { DrawLayout } from "@common/painter/painter";
import type { Theme } from "@common/painter/theme";
import type { CanvasRenderingContext2D } from "canvas";
import z from "zod/v4";
import { PrismSeriesBackgroundModule } from "./prismSeries";

/**
 * Background of the official website of maimai DX PRiSM, recreated from its layers.
 */
export class PrismBackgroundModule extends PrismSeriesBackgroundModule {
    private static readonly GRADIENT = [
        [0, "#fff"],
        [0.4, "#c1f7e1"],
        [1, "#7c81ff"],
    ] as const;

    public static readonly SCHEMA = PrismSeriesBackgroundModule.ELEMENT.extend({
        type: z.literal("background-prism"),
        /**
         * Size of a CSS pixel of the website on the canvas.
         */
        pixelRatio: z.number().positive().default(1.25),
        sprites: PrismSeriesBackgroundModule.SPRITES.extend({
            shootingStar: PrismSeriesBackgroundModule.SHOOTING_STAR,
        }),
    });

    public async draw(
        ctx: CanvasRenderingContext2D,
        theme: Theme<unknown>,
        element: z.infer<typeof PrismBackgroundModule.SCHEMA>,
        _painterCtx?: unknown,
        layout?: DrawLayout,
    ) {
        const region = this.getRegion(element, layout);
        if (region.width <= 0 || region.height <= 0) return;
        const { sprites, pixelRatio } = element;
        const { clouds } = sprites;
        const [pattern, aurora, shines, drawSky, drawShineSprites, drawRainbow, drawMoon] = await Promise.all([
            this.loadSprite(theme, sprites.pattern),
            this.loadSprite(theme, sprites.aurora),
            this.loadSprite(theme, sprites.shines.layer),
            this.loadPlaced(theme, region, pixelRatio, [
                [clouds.backLeft, { left: -58, top: 236, width: 507, height: 265, translate: { x: 0.8 } }],
                [clouds.backRight, { left: 1000, top: 164, width: 371, height: 194, translate: { x: 0.5 } }],
                [clouds.backCenter, { left: 1140, top: 410, width: 231, height: 150, translate: { x: 0.5 } }],
                [clouds.frontLeft, { left: 104, top: 370, width: 297, height: 141, translate: { x: 0.88 } }],
                [clouds.frontRight, { left: 1152, top: 231, width: 356, height: 164, translate: { x: 0.88 } }],
                [clouds.frontCenter, { left: 1020, top: 484, width: 255, height: 122, translate: { x: 0.86 } }],
                ...this.getShootingStar(sprites.shootingStar, 147, 81, 154),
                ...this.getShootingStar(sprites.shootingStar, 436, 20, 308),
                ...this.getShootingStar(sprites.shootingStar, 1160, 256, 232),
                ...this.getShootingStar(sprites.shootingStar, 1230, 304, 154),
            ]),
            this.loadPlaced(theme, region, pixelRatio, this.getShines(sprites)),
            this.loadRainbow(theme, region, pixelRatio, sprites.rainbow),
            this.loadPlaced(theme, region, pixelRatio, [this.getMoon(sprites)]),
        ]);

        this.wrapRegion(ctx, region, () => {
            this.fillLinearGradient(ctx, region, PrismBackgroundModule.GRADIENT);
            this.drawPattern(ctx, pattern, region, pixelRatio);
            drawSky(ctx);
            this.drawAuroras(ctx, aurora, region, pixelRatio);
            this.drawShines(ctx, shines, region, pixelRatio);
            drawShineSprites(ctx);
            drawRainbow(ctx);
            drawMoon(ctx);
        });
    }
}
