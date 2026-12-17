import { Painter } from "@common/painter/painter";
import { ScoreGridModule } from "@maimai/painter/modules/scoreGrid";
import { envNumber, envString } from "@utils/env";
import { best50Theme, getDummyScore } from "@utils/maimai/util";
import { moduleTestWrapper } from "@utils/util";
import { Database } from "gcm-database-local/maimai";

moduleTestWrapper(2080 + 100, 855 + 100, false, async (canvas) => {
    const module = new ScoreGridModule(new Database(envString("TEST_DATABASE_PATH", "../maimai-songs-database")));

    Painter.registerFonts(envString("TEST_ASSETS_PATH", "assets"));

    const scores = Array.from({ length: envNumber("TEST_SCORES_COUNT", 33, true) }, (_, index) => {
        const score = getDummyScore();
        if (index < 3) score.optionalData = { scale: index / 2 };
        return score;
    });

    await module.draw(
        canvas.getContext("2d"),
        best50Theme,
        {
            type: "score-grid",
            x: 50,
            y: 50,
            horizontalSize: 7,
            verticalSize: 5,
            region: "old",
            index: 0,
            scoreBubble: {
                width: 280,
                height: 155,
                margin: 10,
                gap: 20,
                color: {
                    basic: "#70E262",
                    advanced: "#FFBB00",
                    expert: "#FF4A5A",
                    master: "#A04FDA",
                    remaster: "#DDBDF5",
                    utage: "#70E262",
                },
                strictScoreCount: 0,
            },
            sprites: {
                achievement: {
                    d: "../../circle/assets/achievement/d.webp",
                    c: "../../circle/assets/achievement/c.webp",
                    b: "../../circle/assets/achievement/b.webp",
                    bb: "../../circle/assets/achievement/bb.webp",
                    bbb: "../../circle/assets/achievement/bbb.webp",
                    a: "../../circle/assets/achievement/a.webp",
                    aa: "../../circle/assets/achievement/aa.webp",
                    aaa: "../../circle/assets/achievement/aaa.webp",
                    s: "../../circle/assets/achievement/s.webp",
                    sp: "../../circle/assets/achievement/sp.webp",
                    ss: "../../circle/assets/achievement/ss.webp",
                    ssp: "../../circle/assets/achievement/ssp.webp",
                    sss: "../../circle/assets/achievement/sss.webp",
                    sssp: "../../circle/assets/achievement/sssp.webp",
                },
                mode: {
                    standard: "../../versionless/mode/jp/standard.webp",
                    dx: "../../versionless/mode/jp/dx.webp",
                },
                milestone: {
                    ap: "../../versionless/milestone/ap.webp",
                    app: "../../versionless/milestone/app.webp",
                    fc: "../../versionless/milestone/fc.webp",
                    fcp: "../../versionless/milestone/fcp.webp",
                    fdx: "../../versionless/milestone/fdx.webp",
                    fdxp: "../../versionless/milestone/fdxp.webp",
                    fs: "../../versionless/milestone/fs.webp",
                    fsp: "../../versionless/milestone/fsp.webp",
                    sync: "../../versionless/milestone/sync.webp",
                    none: "../../versionless/milestone/none.webp",
                },
            },
        },
        { scores: { new: [], old: scores } },
    );
    return canvas;
});
