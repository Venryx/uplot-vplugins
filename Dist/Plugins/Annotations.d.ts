import uPlot from "uplot";
/** Mark some properties which only the former including as optional and set the value to never */
type Without<T, U> = {
    [P in Exclude<keyof T, keyof U>]?: never;
};
/** get the XOR type which could make 2 types exclude each other */
export type XOR<T, U> = T | U extends object ? (Without<T, U> & U) | (Without<U, T> & T) : T | U;
/**
 * Whether a resolved pixel value is an absolute canvas coordinate ("pos"), or a magnitude such as a
 * width/height ("size"). Positions get offset by the plot's left/top edge; sizes do not (they have no origin).
 */
export type PixelMode = "pos" | "size";
export type FinalizeOp = "floor" | "ceiling" | "round" | ((val: number) => number) | null;
export type PositionIndicator = XOR<{
    value: number;
    value_axis?: string;
    /** See uplot.valToPos for info. */
    value_toCanvasPixels?: boolean;
    finalize?: FinalizeOp;
}, {
    pixel: number | string;
    pixel_relToFullCanvas?: boolean;
    finalize?: FinalizeOp;
}>;
/**
 * Indicator for the *magnitude* of a box dimension (rather than an absolute canvas position).
 * Structurally identical to `PositionIndicator`, but the values are resolved differently (see `PixelMode`):
 * - `pixel: n` (number) => `n` CSS pixels. (not offset by the plot's left/top edge)
 * - `pixel: "X%"` => that fraction of the plot area's width/height (`chart.bbox.width`/`height`).
 * - `value: v` => the pixel-length of `v` axis units; for a linear scale this is the distance between
 *   axis-values `0` and `v`. (use `value_axis` to pick the scale, same as for positions)
 * - `pixel_relToFullCanvas` is meaningless for sizes (a size has no origin to be relative to), and is ignored.
 */
export type SizeIndicator = PositionIndicator;
export type DrawStage = "afterClear" | "afterAxes" | "afterDatasets" | "afterAll";
/**
 * Where a box annotation's outline sits, relative to the box's own edges.
 * - `"inside"` (default): the stroke lies entirely inside the box's edges, so the annotation's *visible* extent is exactly
 *   the region that was requested. This matches how `ctx.fillRect` treats the same rect (a fill has no alignment option),
 *   and how a CSS border on a `border-box` behaves; it also means the highlight's pixel edges line up precisely with
 *   `xMin`/`xMax`/`yMin`/`yMax`, which matters when the box is being used as a range indicator.
 * - `"center"`: half the stroke is inside the box, half outside. This is the canvas/SVG standard for strokes, but the
 *   outline then overhangs the requested region by `lineWidth / 2` on each side.
 * - `"outside"`: the stroke lies entirely outside the box's edges. (the fill is not grown; only the outline is)
 * Note: drawing is clipped to the plot area (the whole plot surface, not the annotation's own region), so an `"outside"`
 * stroke on a box that touches the plot's outer edge gets cut in half along that edge.
 */
export type StrokeAlign = "center" | "inside" | "outside";
/** See details here: https://developer.mozilla.org/en-US/docs/Web/API/CanvasRenderingContext2D/globalCompositeOperation */
export type DrawType = "source-over" | "source-in" | "source-out" | "source-atop" | "destination-over" | "destination-in" | "destination-out" | "destination-atop" | "lighter" | "copy" | "xor" | "multiply" | "screen" | "overlay" | "darken" | "lighten" | "color-dodge" | "color-burn" | "hard-light" | "soft-light" | "difference" | "exclusion" | "hue" | "saturation" | "color" | "luminosity";
export type Annotation = {
    /** Default (if null) is "afterAll". Caution: "afterSeries" will get called multiple times per chart-draw, if there are multiple series. */
    drawStage?: DrawStage;
    drawType?: DrawType;
    shouldRender?: (info: {
        chart: uPlot;
    }) => boolean;
    extraData?: any;
    /** Called at very start of code for entry's for-loop iteration. (well, right after filtering based on entry.shouldRender) */
    preSetup?: (info: {
        entry: Annotation;
        ctx: CanvasRenderingContext2D;
        chart: uPlot;
    }) => void;
    /** Called just after setting the canvas context's clip, before doing actual drawing. */
    preDraw?: (info: {
        entry: Annotation;
        ctx: CanvasRenderingContext2D;
        chart: uPlot;
    }) => void;
    /** Called after doing the actual drawing for the entry, at end of entry's for-loop iteration. */
    postDraw?: (info: {
        entry: Annotation;
        ctx: CanvasRenderingContext2D;
        chart: uPlot;
    }) => void;
} & (XOR<XOR<XOR<{
    type: "freeform";
}, {
    type: "box";
    xMin?: PositionIndicator;
    xMax?: PositionIndicator;
    xSize?: SizeIndicator;
    yMin?: PositionIndicator;
    yMax?: PositionIndicator;
    ySize?: SizeIndicator;
    fillStyle: typeof CanvasRenderingContext2D.prototype.fillStyle;
    strokeStyle?: typeof CanvasRenderingContext2D.prototype.strokeStyle;
    lineWidth?: number;
    /** Where the outline sits relative to the box's edges. Defaults to "inside". (no outline is drawn if strokeStyle is unset) */
    strokeAlign?: StrokeAlign;
}>, {
    type: "line";
    x?: PositionIndicator;
    y?: PositionIndicator;
    color: typeof CanvasRenderingContext2D.prototype.fillStyle;
    lineWidth: number;
}>, {
    type: "text";
    x: PositionIndicator;
    y: PositionIndicator;
    text: string;
    fillStyle?: typeof CanvasRenderingContext2D.prototype.fillStyle;
    strokeStyle?: typeof CanvasRenderingContext2D.prototype.strokeStyle;
    lineWidth?: number;
    textAlign?: typeof CanvasRenderingContext2D.prototype.textAlign;
    font?: typeof CanvasRenderingContext2D.prototype.font;
}>);
type Options_OptionalForInitOnly = any;
export type AnnotationsOptions_ForInit = Omit<AnnotationsOptions, Options_OptionalForInitOnly> & Partial<Pick<AnnotationsOptions, Options_OptionalForInitOnly>>;
export declare class AnnotationsOptions {
    constructor(opts?: Partial<AnnotationsOptions>);
    annotations: Annotation[];
}
export declare function ConvertPosIndicatorToContextPoint(pos: PositionIndicator, chart: uPlot, context: CanvasRenderingContext2D, defaultScaleKey: "x" | "y", defaultFinalize: FinalizeOp, mode?: PixelMode): number;
export declare class AnnotationsPlugin implements uPlot.Plugin {
    constructor(options: ConstructorParameters<typeof AnnotationsOptions>[0]);
    options: AnnotationsOptions;
    hooks: uPlot.Hooks.Defs;
    TryToDrawAnnotation(entry: Annotation, chart: uPlot): void;
}
export {};
