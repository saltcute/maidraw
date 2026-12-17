import { MatePlusBackgroundModule } from "@chunithm/painter/modules/background/mateplus";
import { Theme } from "@common/painter/theme";
import { envBoolean, envChoice } from "@utils/env";
import { moduleTestWrapper } from "@utils/util";
import { join } from "upath";

// Resize with TEST_WIDTH and TEST_HEIGHT, a region taller than 16:9 extends the layers.
moduleTestWrapper(1560, 2400, true, async (canvas) => {
    const module = new MatePlusBackgroundModule();
    const theme = new Theme(join(__dirname, "..", "..", "..", "..", "assets", "themes", "chunithm", "best", "mateplus", "new"), {});

    await module.draw(
        canvas.getContext("2d"),
        theme,
        MatePlusBackgroundModule.SCHEMA.parse({
            type: "background-mateplus",
            fit: envChoice("TEST_FIT", ["extend", "cover"], "extend"),
            comments: envBoolean("TEST_COMMENTS", true),
            bubbles: envBoolean("TEST_BUBBLES", true),
            ticker: envBoolean("TEST_TICKER", true),
            sprites: {
                base: "../assets/background/base.webp",
                frame: "../assets/background/frame.webp",
                shapes: {
                    top: "../assets/background/shapes/top.webp",
                    bottom: "../assets/background/shapes/bottom.webp",
                },
                scribbles: "../assets/background/scribbles.webp",
                comments: "../assets/background/comments.webp",
                bubbles: "../assets/background/bubbles.webp",
                ticker: "../assets/background/ticker.webp",
            },
        }),
        undefined,
        { canvas: { width: canvas.width, height: canvas.height }, offset: { x: 0, y: 0 } },
    );
    return canvas;
});
