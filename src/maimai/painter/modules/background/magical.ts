import { BACKGROUND_FIT, BackgroundModule } from "@common/painter/modules/background";
import type { Bounds, DrawLayout } from "@common/painter/painter";
import type { Theme } from "@common/painter/theme";
import { wrapContext } from "@common/utils/ctxWrapper";
import { Canvas, type CanvasRenderingContext2D, type Image } from "canvas";
import z from "zod/v4";

/**
 * Background of the official website of maimai DX MAGiCAL, recreated from its layers.
 *
 * Like on the website, the clouds and the glitter have a fixed size while everything else scales with the region.
 *
 * - `cover` lays the scene out like the website does for a viewport of the size of the region.
 * - `extend` keeps the scene at 16:9 at the top of a taller region, continues the water below it
 *   and keeps the foreground at the bottom.
 */
export class MagicalBackgroundModule extends BackgroundModule {
    private static readonly SCENE_ASPECT_RATIO = 16 / 9;
    private static readonly SKY_COLOR = "#3aadee";
    /**
     * Row of the castle layer the water starts at.
     */
    private static readonly HORIZON_ROW = 425;
    /**
     * Amount of rows at the bottom of the castle layer to continue the water with.
     * Stays below the glare of the sun, which would be noticeable when repeated.
     */
    private static readonly WATER_ROWS = 170;
    /**
     * Horizontal offsets of the cloud layers. The website scrolls them at different speeds, they overlap at the start.
     */
    private static readonly CLOUD_OFFSETS = [-460, -243, -200];
    private static readonly CLOUD_SIZE = 800;
    private static readonly GLITTER_SIZE = 600;
    private static readonly GLITTER_HEIGHT = 438;

    public static readonly SCHEMA = BackgroundModule.ELEMENT.extend({
        type: z.literal("background-magical"),
        fit: BACKGROUND_FIT.default("extend"),
        sprites: z.object({
            clouds: z.array(z.string()).max(3),
            castle: z.string(),
            sea: z.string(),
            islands: z.object({ left: z.string(), right: z.string() }),
            staffs: z.object({ left: z.string(), top: z.string(), right: z.string() }),
            notes: z.object({ left: z.string(), right: z.string() }),
            front: z.string(),
        }),
    });

    /**
     * Whiten a staff like the website, which covers it with translucent white masked by the staff itself.
     */
    private getWhitenedStaff(staff: Image) {
        const mask = new Canvas(staff.width, staff.height);
        const maskCtx = mask.getContext("2d");
        maskCtx.drawImage(staff, 0, 0);
        maskCtx.globalCompositeOperation = "source-in";
        maskCtx.fillStyle = "#ffffff9c";
        maskCtx.fillRect(0, 0, mask.width, mask.height);

        const whitened = new Canvas(staff.width, staff.height);
        const ctx = whitened.getContext("2d");
        ctx.drawImage(staff, 0, 0);
        ctx.drawImage(mask, 0, 0);
        return whitened;
    }
    private drawStaff(ctx: CanvasRenderingContext2D, staff: Image, box: Bounds) {
        wrapContext(ctx, () => {
            ctx.globalCompositeOperation = "hard-light";
            this.drawContained(ctx, this.getWhitenedStaff(staff), box, { y: 0 });
        });
    }

    public async draw(
        ctx: CanvasRenderingContext2D,
        theme: Theme<unknown>,
        element: z.infer<typeof MagicalBackgroundModule.SCHEMA>,
        _painterCtx?: unknown,
        layout?: DrawLayout,
    ) {
        const region = this.getRegion(element, layout);
        if (region.width <= 0 || region.height <= 0) return;
        const { sprites } = element;
        const load = (path: string) => this.loadSprite(theme, path);
        const [castle, sea, islandLeft, islandRight, staffLeft, staffTop, staffRight, noteLeft, noteRight, front] = await Promise.all([
            load(sprites.castle),
            load(sprites.sea),
            load(sprites.islands.left),
            load(sprites.islands.right),
            load(sprites.staffs.left),
            load(sprites.staffs.top),
            load(sprites.staffs.right),
            load(sprites.notes.left),
            load(sprites.notes.right),
            load(sprites.front),
        ]);
        const clouds = await Promise.all(sprites.clouds.map(load));

        const bottom = region.y + region.height;
        const scene: Bounds = {
            ...region,
            height: element.fit === "cover" ? region.height : Math.min(region.height, region.width / MagicalBackgroundModule.SCENE_ASPECT_RATIO),
        };
        // Box relative to the size of the scene, positioned from its top left corner.
        const box = (x: number, y: number, width: number, height: number): Bounds => ({
            x: scene.x + scene.width * x,
            y: scene.y + scene.height * y,
            width: scene.width * width,
            height: scene.height * height,
        });

        this.wrapRegion(ctx, region, () => {
            ctx.fillStyle = MagicalBackgroundModule.SKY_COLOR;
            ctx.fillRect(region.x, region.y, region.width, region.height);

            const cloudSize = MagicalBackgroundModule.CLOUD_SIZE;
            for (const [index, cloud] of clouds.entries()) {
                const offset = MagicalBackgroundModule.CLOUD_OFFSETS[index];
                const area = { x: region.x + offset, y: region.y, width: region.width - offset, height: cloudSize / 2 };
                this.drawTiled(ctx, cloud, area, { width: cloudSize, height: cloudSize });
            }

            // Covers the scene from the top, the overflow is cropped at the bottom.
            const { x, scale } = this.getPlacement(castle, scene, "cover");
            const castleLayer = { x, y: scene.y, scale };
            ctx.drawImage(castle, x, scene.y, castle.width * scale, castle.height * scale);
            this.drawMirroredBelow(ctx, castle, castleLayer, MagicalBackgroundModule.WATER_ROWS, bottom);

            // Glitter on the water, aligned to the bottom and repeated up to the water of the scene.
            const glitterTop = Math.max(
                scene.y + scene.height - MagicalBackgroundModule.GLITTER_HEIGHT,
                scene.y + MagicalBackgroundModule.HORIZON_ROW * scale,
            );
            const glitterSize = MagicalBackgroundModule.GLITTER_SIZE;
            const glitterHeight = Math.ceil((bottom - glitterTop) / glitterSize) * glitterSize;
            this.wrapRegion(ctx, { x: region.x, y: glitterTop, width: region.width, height: bottom - glitterTop }, () => {
                ctx.globalCompositeOperation = "screen";
                ctx.globalAlpha = 0.7;
                this.drawTiled(
                    ctx,
                    sea,
                    { x: region.x, y: bottom - glitterHeight, width: region.width, height: glitterHeight },
                    { width: glitterSize, height: glitterSize },
                );
            });

            this.drawStaff(ctx, staffTop, box(0.03, -0.02, 0.14, 0.41));
            this.drawContained(ctx, islandLeft, box(0, 0.35, 0.32, 0.45), { x: 0, y: 0 });
            this.drawContained(ctx, islandRight, box(0.67, 0.42, 0.33, 0.48), { x: 1, y: 0 });
            this.drawStaff(ctx, staffLeft, box(-0.04, 0.38, 0.3, 0.67));
            this.drawContained(ctx, noteLeft, box(0.02, 0.47, 0.11, 0.29), { y: 0 });
            this.drawStaff(ctx, staffRight, box(0.8, 0.55, 0.26, 0.62));
            this.drawContained(ctx, noteRight, box(0.85, 0.65, 0.08, 0.17), { y: 0 });

            const frontHeight = (front.height / front.width) * region.width;
            ctx.drawImage(front, region.x, bottom - frontHeight, region.width, frontHeight);
        });
    }
}
