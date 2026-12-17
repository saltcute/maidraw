import z from "zod/v4";

/**
 * A fixed length, or `canvas` to extend from the position of the element to the edge of the canvas.
 */
export const EXTENT = z.union([z.number().min(0), z.literal("canvas")]);

/**
 * Resolve an extent to a length.
 *
 * @param extent The extent declared in the theme.
 * @param position Position of the element relative to its anchor, on the same axis.
 * @param offset Position of the anchor of the element on the canvas, on the same axis.
 * @param canvas Final length of the canvas, on the same axis.
 * @returns The length of the extent. An extent of `canvas` is 0 while the layout is not resolved yet.
 */
export function resolveExtent(extent: z.infer<typeof EXTENT>, position: number, offset?: number, canvas?: number) {
    if (extent !== "canvas") return extent;
    if (offset === undefined || canvas === undefined) return 0;
    return Math.max(0, canvas - (offset + position));
}
