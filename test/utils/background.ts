import { readFileSync } from "node:fs";
import type { BackgroundModule } from "@common/painter/modules/background";
import type { DrawLayout } from "@common/painter/painter";
import { Theme } from "@common/painter/theme";
import type { CanvasRenderingContext2D } from "canvas";
import { join } from "upath";
import type z from "zod/v4";
import { moduleTestWrapper } from "./util";

interface DrawableBackground<T> extends BackgroundModule {
    draw(ctx: CanvasRenderingContext2D, theme: Theme<unknown>, element: T, painterCtx?: unknown, layout?: DrawLayout): Promise<unknown>;
}

/**
 * Render the background element of a theme on its own. Resize with TEST_WIDTH and TEST_HEIGHT.
 */
export function backgroundTestWrapper<S extends z.ZodType>(module: DrawableBackground<z.infer<S>>, schema: S, themePath: string) {
    moduleTestWrapper(2560, 1440, true, async (canvas) => {
        const directory = join(__dirname, "..", "..", "assets", "themes", themePath);
        const manifest = JSON.parse(readFileSync(join(directory, "manifest.json"), "utf-8"));
        const element = manifest.elements.find((v: { type: string }) => v.type.startsWith("background-"));
        await module.draw(canvas.getContext("2d"), new Theme(directory, {}), schema.parse(element), undefined, {
            canvas: { width: canvas.width, height: canvas.height },
            offset: { x: 0, y: 0 },
        });
        return canvas;
    });
}
