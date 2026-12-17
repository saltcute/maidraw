import { BackgroundModule, type Placement } from "@common/painter/modules/background";
import type { Bounds } from "@common/painter/painter";
import type { Theme } from "@common/painter/theme";
import { wrapContext } from "@common/utils/ctxWrapper";
import type { CanvasRenderingContext2D, Image } from "canvas";
import z from "zod/v4";

/**
 * Shared parts of the backgrounds of maimai DX PRiSM and PRiSM PLUS.
 *
 * Laid out like the website does for a viewport of the size of the region. The gradient scales to the region,
 * everything else has a fixed size. The sky is placed from the top, the rainbow from the bottom,
 * and the pattern, the shines and the auroras repeat.
 * The elements that move on the website are drawn at a fixed point of their animations.
 */
export abstract class PrismSeriesBackgroundModule extends BackgroundModule {
    private static readonly PATTERN_SIZE = 52;
    private static readonly SHINES_WIDTH = 1332;
    private static readonly SHINES_TOP = 24;
    private static readonly AURORA_WIDTH = 3196;
    private static readonly AURORA_HEIGHT = 246;
    /**
     * Opacity of all auroras for most of the animation.
     */
    private static readonly AURORA_OPACITY = 0.6;
    /**
     * Aurora in front of the other one. It slides to the left on the website.
     */
    private static readonly AURORA_FRONT = { left: -600, top: -250, height: 473, opacity: 0.8 };
    /**
     * Relative size and distance a shooting star has travelled when it is the brightest.
     */
    private static readonly SHOOTING_STAR_TRAVEL = 0.5;
    private static readonly SHOOTING_STAR_HEAD = 0.14;
    private static readonly SHOOTING_STAR_TAIL = 0.91;

    protected static readonly SHOOTING_STAR = z.object({ head: z.string(), tail: z.string() });
    protected static readonly SPRITES = z.object({
        pattern: z.string(),
        aurora: z.string(),
        clouds: z.object({
            frontLeft: z.string(),
            frontCenter: z.string(),
            frontRight: z.string(),
            backLeft: z.string(),
            backCenter: z.string(),
            backRight: z.string(),
        }),
        moon: z.string(),
        shines: z.object({
            layer: z.string(),
            diamondWhite: z.string(),
            diamondPink: z.string(),
            diamondYellow: z.string(),
            starWhite: z.string(),
            starYellow: z.string(),
        }),
        rainbow: z.object({ arch: z.string(), bottom: z.string() }),
    });

    protected getShines(sprites: z.infer<typeof PrismSeriesBackgroundModule.SPRITES>): [string, Placement][] {
        return [
            [sprites.shines.diamondPink, { left: 324, top: 32, width: 20, height: 20 }],
            [sprites.shines.diamondYellow, { left: 136, top: 306, width: 20, height: 20 }],
            [sprites.shines.diamondWhite, { left: 1180, top: 256, width: 20, height: 20 }],
            [sprites.shines.starWhite, { left: 552, top: 230, width: 30, height: 30 }],
            [sprites.shines.starYellow, { left: 12, top: 114, width: 30, height: 30 }],
            [sprites.shines.starYellow, { left: 1356, top: 404, width: 30, height: 30 }],
        ];
    }
    protected getMoon(sprites: z.infer<typeof PrismSeriesBackgroundModule.SPRITES>): [string, Placement] {
        return [sprites.moon, { left: 20, top: 0, width: 198, height: 198 }];
    }
    /**
     * Sprites of a shooting star, which flies to the bottom left.
     *
     * @param size Width and height of the box of the shooting star.
     */
    protected getShootingStar(
        sprites: z.infer<typeof PrismSeriesBackgroundModule.SHOOTING_STAR>,
        left: number,
        top: number,
        size: number,
    ): [string, Placement][] {
        const x = left - size * PrismSeriesBackgroundModule.SHOOTING_STAR_TRAVEL;
        const y = top + size * PrismSeriesBackgroundModule.SHOOTING_STAR_TRAVEL;
        const head = size * PrismSeriesBackgroundModule.SHOOTING_STAR_HEAD;
        const tail = size * PrismSeriesBackgroundModule.SHOOTING_STAR_TAIL;
        return [
            [sprites.tail, { left: x + size - tail, top: y, width: tail, height: tail }],
            [sprites.head, { left: x, top: y + size - head, width: head, height: head }],
        ];
    }

    protected drawPattern(ctx: CanvasRenderingContext2D, pattern: Image, region: Bounds, pixelRatio: number) {
        const size = PrismSeriesBackgroundModule.PATTERN_SIZE * pixelRatio;
        wrapContext(ctx, () => {
            ctx.globalCompositeOperation = "overlay";
            this.drawTiled(ctx, pattern, region, { width: size, height: size });
        });
    }
    protected drawShines(ctx: CanvasRenderingContext2D, shines: Image, region: Bounds, pixelRatio: number) {
        const width = PrismSeriesBackgroundModule.SHINES_WIDTH * pixelRatio;
        const height = (width / shines.width) * shines.height;
        // One tile is at the center of the region, start with the first one that reaches into the region.
        const left = ((region.width - width) / 2) % width;
        const x = region.x + (left > 0 ? left - width : left);
        const y = region.y + PrismSeriesBackgroundModule.SHINES_TOP * pixelRatio - height;
        const area = { x, y, width: region.x + region.width - x, height: region.y + region.height - y };
        this.drawTiled(ctx, shines, area, { width, height });
    }
    protected drawAuroras(ctx: CanvasRenderingContext2D, aurora: Image, region: Bounds, pixelRatio: number) {
        const frontLayer = PrismSeriesBackgroundModule.AURORA_FRONT;
        const width = PrismSeriesBackgroundModule.AURORA_WIDTH * pixelRatio;
        const height = (width / aurora.width) * aurora.height;
        const visibleHeight = PrismSeriesBackgroundModule.AURORA_HEIGHT * pixelRatio;
        this.wrapRegion(ctx, { ...region, height: visibleHeight }, () => {
            ctx.globalAlpha = PrismSeriesBackgroundModule.AURORA_OPACITY;
            this.drawTiled(ctx, aurora, { ...region, y: region.y + visibleHeight - height, height }, { width, height });
        });

        // Contained in a box twice as wide as the region.
        const scale = Math.min((frontLayer.height * pixelRatio) / aurora.height, (region.width * 2) / aurora.width);
        const front = { width: aurora.width * scale, height: aurora.height * scale };
        const left = frontLayer.left * pixelRatio;
        wrapContext(ctx, () => {
            ctx.globalAlpha = PrismSeriesBackgroundModule.AURORA_OPACITY * frontLayer.opacity;
            const area = { x: region.x + left, y: region.y + frontLayer.top * pixelRatio, width: region.width - left, height: front.height };
            this.drawTiled(ctx, aurora, area, front);
        });
    }
    protected async loadRainbow(
        theme: Theme<unknown>,
        region: Bounds,
        pixelRatio: number,
        sprites: z.infer<typeof PrismSeriesBackgroundModule.SPRITES>["rainbow"],
    ) {
        const [arch, bottom] = await Promise.all([this.loadSprite(theme, sprites.arch), this.loadSprite(theme, sprites.bottom)]);
        return (ctx: CanvasRenderingContext2D) => {
            const archBounds = this.place(region, { bottom: 140, width: 763, height: 399 }, pixelRatio);
            ctx.drawImage(arch, archBounds.x, archBounds.y, archBounds.width, archBounds.height);
            const bottomBounds = this.place(region, { bottom: 40, width: 1380, height: 230 }, pixelRatio);
            ctx.drawImage(bottom, bottomBounds.x, bottomBounds.y, bottomBounds.width, bottomBounds.height);
        };
    }
}
