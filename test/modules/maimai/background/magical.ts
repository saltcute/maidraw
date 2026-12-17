import { Theme } from "@common/painter/theme";
import { MagicalBackgroundModule } from "@maimai/painter/modules/background/magical";
import { envChoice } from "@utils/env";
import { moduleTestWrapper } from "@utils/util";
import { join } from "upath";

// Resize with TEST_WIDTH and TEST_HEIGHT, a region taller than 16:9 extends the water.
moduleTestWrapper(1560, 2400, true, async (canvas) => {
    const module = new MagicalBackgroundModule();
    const theme = new Theme(join(__dirname, "..", "..", "..", "..", "assets", "themes", "maimai", "best50", "magical", "landscape"), {});
    const path = (name: string) => `../assets/background/${name}.webp`;

    await module.draw(
        canvas.getContext("2d"),
        theme,
        MagicalBackgroundModule.SCHEMA.parse({
            type: "background-magical",
            fit: envChoice("TEST_FIT", ["extend", "cover"], "extend"),
            sprites: {
                clouds: [path("clouds/1"), path("clouds/2"), path("clouds/3")],
                castle: path("castle"),
                sea: path("sea"),
                islands: { left: path("islands/left"), right: path("islands/right") },
                staffs: { left: path("staffs/left"), top: path("staffs/top"), right: path("staffs/right") },
                notes: { left: path("notes/left"), right: path("notes/right") },
                front: path("front"),
            },
        }),
        undefined,
        { canvas: { width: canvas.width, height: canvas.height }, offset: { x: 0, y: 0 } },
    );
    return canvas;
});
