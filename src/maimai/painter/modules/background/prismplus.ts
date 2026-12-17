import type { DrawLayout } from "@common/painter/painter";
import type { Theme } from "@common/painter/theme";
import type { CanvasRenderingContext2D } from "canvas";
import z from "zod/v4";
import { PrismSeriesBackgroundModule } from "./prismSeries";

/**
 * Background of the official website of maimai DX PRiSM PLUS, recreated from its layers.
 *
 * The region is the rounded panel of the website, the frame around the panel is left out.
 */
export class PrismPlusBackgroundModule extends PrismSeriesBackgroundModule {
    private static readonly GRADIENT = [
        [0.14, "#fff"],
        [0.24, "#ffd5cf"],
        [0.46, "#ffd5cf"],
        [0.56, "#ffc5d5"],
        [0.67, "#eaabff"],
        [0.85, "#72bcfe"],
        [0.95, "#65f2df"],
    ] as const;

    public static readonly SCHEMA = PrismSeriesBackgroundModule.ELEMENT.extend({
        type: z.literal("background-prismplus"),
        /**
         * Size of a CSS pixel of the website on the canvas.
         */
        pixelRatio: z.number().positive().default(1.2),
        sprites: PrismSeriesBackgroundModule.SPRITES.extend({
            shootingStars: z.object({
                white: PrismSeriesBackgroundModule.SHOOTING_STAR,
                pink: PrismSeriesBackgroundModule.SHOOTING_STAR,
                green: PrismSeriesBackgroundModule.SHOOTING_STAR,
            }),
        }),
    });

    public async draw(
        ctx: CanvasRenderingContext2D,
        theme: Theme<unknown>,
        element: z.infer<typeof PrismPlusBackgroundModule.SCHEMA>,
        _painterCtx?: unknown,
        layout?: DrawLayout,
    ) {
        const region = this.getRegion(element, layout);
        if (region.width <= 0 || region.height <= 0) return;
        const { sprites, pixelRatio } = element;
        const { clouds, shootingStars } = sprites;
        const [pattern, aurora, shines, drawSky, drawMoon, drawRainbow, drawShineSprites] = await Promise.all([
            this.loadSprite(theme, sprites.pattern),
            this.loadSprite(theme, sprites.aurora),
            this.loadSprite(theme, sprites.shines.layer),
            this.loadPlaced(theme, region, pixelRatio, [
                [clouds.backLeft, { left: -58, top: 236, width: 262, height: 140, translate: { x: 0.88 } }],
                [clouds.backRight, { left: 1000, top: 164, width: 536, height: 280, translate: { x: 0.6 } }],
                [clouds.backCenter, { left: 1140, top: 410, width: 242, height: 129, translate: { x: 0.65 } }],
                [clouds.frontLeft, { left: 104, top: 370, width: 299, height: 138, translate: { x: 0.6 } }],
                [clouds.frontRight, { left: 1152, top: 231, width: 285, height: 160, translate: { x: 0.55 } }],
                [clouds.frontCenter, { left: 1020, top: 484, width: 259, height: 123, translate: { x: 0.3 } }],
                ...this.getShootingStar(shootingStars.white, 486, 74, 154),
                ...this.getShootingStar(shootingStars.green, 1252, 12, 154),
                ...this.getShootingStar(shootingStars.pink, 1220, -60, 308),
                ...this.getShootingStar(shootingStars.white, 1230, 304, 154),
                ...this.getShootingStar(shootingStars.white, 1540, 204, 254),
            ]),
            this.loadPlaced(theme, region, pixelRatio, [this.getMoon(sprites)]),
            this.loadRainbow(theme, region, pixelRatio, sprites.rainbow),
            this.loadPlaced(theme, region, pixelRatio, this.getShines(sprites)),
        ]);

        this.wrapRegion(ctx, region, () => {
            this.fillLinearGradient(ctx, region, PrismPlusBackgroundModule.GRADIENT);
            this.drawPattern(ctx, pattern, region, pixelRatio);
            drawSky(ctx);
            this.drawAuroras(ctx, aurora, region, pixelRatio);
            drawRainbow(ctx);
            drawMoon(ctx);
            // Unlike in PRiSM, the shines are in front of everything else.
            this.drawShines(ctx, shines, region, pixelRatio);
            drawShineSprites(ctx);
        });
    }
}
