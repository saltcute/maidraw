import { CircleBackgroundModule } from "./circle";
import { CirclePlusBackgroundModule } from "./circleplus";
import { MagicalBackgroundModule } from "./magical";
import { PrismBackgroundModule } from "./prism";
import { PrismPlusBackgroundModule } from "./prismplus";

/**
 * Background modules of every version, supported by all painters.
 */
export const BACKGROUND_MODULES = [
    MagicalBackgroundModule,
    CirclePlusBackgroundModule,
    CircleBackgroundModule,
    PrismPlusBackgroundModule,
    PrismBackgroundModule,
] as const;
