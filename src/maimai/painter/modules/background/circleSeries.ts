import { BackgroundModule, type Placement } from "@common/painter/modules/background";
import type { Bounds } from "@common/painter/painter";
import type { Theme } from "@common/painter/theme";
import { wrapContext } from "@common/utils/ctxWrapper";
import type { CanvasRenderingContext2D } from "canvas";
import z from "zod/v4";

/**
 * Shared parts of the backgrounds of maimai DX CiRCLE and CiRCLE PLUS.
 *
 * Laid out like the website does for a viewport of the size of the region. The grid scales with the width of the region,
 * everything else has a fixed size and is placed from the edges or the center of the region.
 * The circles and the floating objects are drawn where the animations of the website start,
 * the tiles and the stars at a fixed point of their way up.
 */
export abstract class CircleSeriesBackgroundModule extends BackgroundModule {
    protected static readonly SPRITES = z.object({
        pattern: z.string(),
        corners: z.object({ topLeft: z.string(), topRight: z.string(), bottomLeft: z.string(), bottomRight: z.string() }),
        tiles: z.object({ green: z.string(), purpleLeft: z.string(), purpleRight: z.string() }),
        stars: z.object({ pink: z.string(), yellow: z.string() }),
        circles: z.object({ colorful: z.string(), yellow: z.string(), white: z.string() }),
        floating: z.object({ cube: z.string(), star: z.string(), stars: z.string(), gloveBlue: z.string(), glovePink: z.string() }),
    });
    /**
     * Corners that have the same size in both versions.
     */
    protected static readonly CORNERS = {
        topLeft: { left: 0, top: 0, width: 853, height: 150 },
        bottomRight: { right: 0, bottom: 0, width: 683, height: 168 },
    } satisfies Record<string, Placement>;

    protected getTiles(sprites: z.infer<typeof CircleSeriesBackgroundModule.SPRITES>): [string, Placement][] {
        return [
            [sprites.tiles.green, { right: 42, top: 167, width: 216, height: 692, translate: { y: 0.2 } }],
            [sprites.tiles.purpleLeft, { left: 30, top: 28, width: 192, height: 593, translate: { y: 0.5 } }],
            [sprites.tiles.purpleRight, { right: 300, top: 0, width: 140, height: 340, translate: { y: 0.6 } }],
        ];
    }
    protected getYellowStars(sprites: z.infer<typeof CircleSeriesBackgroundModule.SPRITES>): [string, Placement][] {
        return [
            [sprites.stars.yellow, { left: 332, top: 168, width: 64, height: 213, translate: { y: -0.3 } }],
            [sprites.stars.yellow, { right: 524, top: 618, width: 64, height: 213, translate: { y: -0.8 } }],
        ];
    }
    /**
     * @param yellowHeight Height of the box of the yellow circle, the only one that differs between the versions.
     */
    protected getCircles(sprites: z.infer<typeof CircleSeriesBackgroundModule.SPRITES>, yellowHeight: number): [string, Placement][] {
        return [
            [sprites.circles.colorful, { width: 953, height: 947 }],
            [sprites.circles.yellow, { width: 1026, height: yellowHeight }],
            [sprites.circles.white, { width: 788, height: 762 }],
        ];
    }
    protected getFloating(sprites: z.infer<typeof CircleSeriesBackgroundModule.SPRITES>): [string, Placement][] {
        return [
            [sprites.floating.cube, { left: 80, top: 130, width: 88, height: 88 }],
            [sprites.floating.cube, { right: 100, top: 400, width: 113, height: 102 }],
            [sprites.floating.star, { right: 506, top: 192, width: 34, height: 40 }],
            [sprites.floating.stars, { right: 260, top: 700, width: 93, height: 78 }],
            [sprites.floating.gloveBlue, { left: 702, top: 34, width: 69, height: 75 }],
            [sprites.floating.glovePink, { left: 568, top: 34, width: 108, height: 128 }],
        ];
    }
    /**
     * Load the grid, and return a function that draws it as wide as the region at its center.
     */
    protected async loadPattern(theme: Theme<unknown>, region: Bounds, path: string) {
        const pattern = await this.loadSprite(theme, path);
        return (ctx: CanvasRenderingContext2D) => {
            wrapContext(ctx, () => {
                ctx.globalCompositeOperation = "overlay";
                this.drawContained(ctx, pattern, {
                    x: region.x,
                    y: region.y + (region.height - region.width) / 2,
                    width: region.width,
                    height: region.width,
                });
            });
        };
    }
}
