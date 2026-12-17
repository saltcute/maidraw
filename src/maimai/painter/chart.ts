import { type DataOrError, MissingChartError } from "@common/error";
import { HitokotoModule } from "@common/painter/modules/hitokoto";
import { ImageModule } from "@common/painter/modules/image";
import { TextModule } from "@common/painter/modules/text";
import { ThemeManager } from "@common/painter/theme";
import { toFullWidth } from "@common/utils/halfFullWidthConvert";
import type { ModuleObjectFromClassArray, SchemaOfModuleTuple } from "@common/utils/misc";
import { truncate } from "@common/utils/number";
import type { Score } from "@maimai/lib/types";
import { MagicalBackgroundModule } from "@maimai/painter/modules/background/magical";
import { ProfileModule } from "@maimai/painter/modules/profile";
import { type Database, Difficulty } from "gcm-database/maimai";
import type { Chart } from "gcm-database-local/maimai";
import upath from "upath";
import { z } from "zod/v4";
import type { MaimaiScoreAdapter } from "../lib/adapter";
import { ChartGridModule } from "./modules/chartGrid";
import { DetailInfoModule } from "./modules/detailInfo";
import { MaimaiPainter } from "./painter";

const LOADED_SCHEMAS = [MagicalBackgroundModule, DetailInfoModule, ChartGridModule, ProfileModule, ImageModule, TextModule, HitokotoModule] as const;

export class ChartPainter extends MaimaiPainter<typeof ChartPainter.THEME> {
    public static readonly THEME = ThemeManager.BASE_THEME.extend({
        elements: z.array(z.discriminatedUnion("type", LOADED_SCHEMAS.map((v) => v.SCHEMA) as unknown as SchemaOfModuleTuple<typeof LOADED_SCHEMAS>)),
    });

    private static readonly DEFAULT_THEME = "jp-magical";

    private modules;
    public constructor(private database: Database<Chart>) {
        super({
            theme: {
                schema: ChartPainter.THEME,
                searchPaths: [upath.join(ChartPainter.assetsPath, "themes", "maimai", "chart")],
                defaultTheme: ChartPainter.DEFAULT_THEME,
            },
        });
        this.modules = Object.fromEntries(LOADED_SCHEMAS.map((v) => [v.SCHEMA.shape.type.value, new v(database)])) as ModuleObjectFromClassArray<
            typeof LOADED_SCHEMAS
        >;
    }
    public async draw(
        variables: {
            username: string;
            rating: number;
            chartIdentifier: string;
            scores: Record<Difficulty, Score | null>;
        },
        options?: {
            scale?: number;
            theme?: string;
            profilePicture?: Buffer;
            region?: "DX" | "EX" | "CN";
        },
    ): Promise<DataOrError<Buffer>> {
        return this.wrapPainter(
            {
                ...options,
                modules: this.modules,
                painterCtx: {
                    username: variables.username,
                    rating: variables.rating,
                    profilePicture: options?.profilePicture,
                    chartIdentifier: variables.chartIdentifier,
                    scores: variables.scores,
                    region: options?.region,
                    dxRatingType: "circleplus",
                    variables: {
                        username: toFullWidth(variables.username),
                        rating: truncate(variables.rating, 0),
                    },
                },
            },
            async (_ctx, _currentTheme, drawElements) => {
                const charts = [];
                for (const difficulty of Object.values(Difficulty)) {
                    charts.push(this.database.getChart(variables.chartIdentifier, difficulty));
                }
                if (!charts.length) {
                    return {
                        err: new MissingChartError("maidraw.maimai.painter.chart", variables.chartIdentifier),
                    };
                }
                await drawElements();
            },
        );
    }
    public async drawWithScoreSource(
        source: MaimaiScoreAdapter,
        variables: {
            username: string;
            chartIdentifier: string;
        },
        options: {
            scale?: number;
            theme?: string;
            profilePicture?: Buffer | null;
            region?: "DX" | "EX" | "CN";
        },
    ) {
        const { data: profile, err: perr } = await source.getPlayerInfo(variables.username);
        if (perr) return { err: perr };
        const { data: scores, err: serr } = await source.getPlayerScore(variables.username, variables.chartIdentifier);
        if (serr) return { err: serr };
        return this.draw(
            {
                username: profile.name,
                rating: profile.rating,
                chartIdentifier: variables.chartIdentifier,
                scores,
            },
            {
                ...options,
                profilePicture: await (async () => {
                    if (options?.profilePicture === null) return undefined;
                    if (options?.profilePicture) return options.profilePicture;
                    const { data: pfp, err: pfperr } = await source.getPlayerProfilePicture(variables.username);
                    if (pfperr) return undefined;
                    return pfp;
                })(),
            },
        );
    }
}
