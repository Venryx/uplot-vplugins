import uPlot from "uplot";
import {Assert, E, IsNaN, Lerp} from "../Utils/FromJSVE.js";

/** Mark some properties which only the former including as optional and set the value to never */
type Without<T, U> = { [P in Exclude<keyof T, keyof U>]?: never };
/** get the XOR type which could make 2 types exclude each other */
export type XOR<T, U> = T | U extends object ? (Without<T, U> & U) | (Without<U, T> & T) : T | U;

/**
 * Whether a resolved pixel value is an absolute canvas coordinate ("pos"), or a magnitude such as a
 * width/height ("size"). Positions get offset by the plot's left/top edge; sizes do not (they have no origin).
 */
export type PixelMode = "pos" | "size";

export type FinalizeOp = "floor" | "ceiling" | "round" | ((val: number)=>number) | null;
export type PositionIndicator = XOR<{
	//type: "valueOnAxis";
	//value: number | string;
	value: number;
	value_axis?: string;
	/** See uplot.valToPos for info. */
	value_toCanvasPixels?: boolean;

	finalize?: FinalizeOp;
}, {
	//type: "pixelOnCanvas";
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
export type SizeIndicator = PositionIndicator; // structurally the same; the distinction is semantic (it selects the "size" PixelMode)

export type DrawStage = "afterClear" | "afterAxes" | "afterDatasets" | "afterAll"; // based on uPlot's hook stages (draw[X] -> after[X])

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
export type DrawType =
	"source-over" |
	"source-in" |
	"source-out" |
	"source-atop" |
	"destination-over" |
	"destination-in" |
	"destination-out" |
	"destination-atop" |
	"lighter" |
	"copy" |
	"xor" |
	"multiply" |
	"screen" |
	"overlay" |
	"darken" |
	"lighten" |
	"color-dodge" |
	"color-burn" |
	"hard-light" |
	"soft-light" |
	"difference" |
	"exclusion" |
	"hue" |
	"saturation" |
	"color" |
	"luminosity";

//export type AnnotationType = "box"
export type Annotation = {
	/** Default (if null) is "afterAll". Caution: "afterSeries" will get called multiple times per chart-draw, if there are multiple series. */
	drawStage?: DrawStage;
	drawType?: DrawType;
	shouldRender?: (info: {chart: uPlot})=>boolean;
	extraData?: any;
	/** Called at very start of code for entry's for-loop iteration. (well, right after filtering based on entry.shouldRender) */
	preSetup?: (info: {entry: Annotation, ctx: CanvasRenderingContext2D, chart: uPlot})=>void;
	/** Called just after setting the canvas context's clip, before doing actual drawing. */
	preDraw?: (info: {entry: Annotation, ctx: CanvasRenderingContext2D, chart: uPlot})=>void;
	/** Called after doing the actual drawing for the entry, at end of entry's for-loop iteration. */
	postDraw?: (info: {entry: Annotation, ctx: CanvasRenderingContext2D, chart: uPlot})=>void;
} & (
	XOR<
	XOR<
	XOR<
		{
			type: "freeform";
			// uses the extraData and preDraw/postDraw fields exclusively
		},
		{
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
		}
	>,
		{
			type: "line";
			x?: PositionIndicator;
			y?: PositionIndicator;
			color: typeof CanvasRenderingContext2D.prototype.fillStyle;
			//width: number;
			lineWidth: number; // reuse prop-names where possible
		}
	>,
		{
			type: "text";
			x: PositionIndicator;
			y: PositionIndicator;
			text: string;
			fillStyle?: typeof CanvasRenderingContext2D.prototype.fillStyle;
			strokeStyle?: typeof CanvasRenderingContext2D.prototype.strokeStyle;
			lineWidth?: number; // reuse prop-names where possible
			textAlign?: typeof CanvasRenderingContext2D.prototype.textAlign;
			font?: typeof CanvasRenderingContext2D.prototype.font;
		}
	>
);

type Options_OptionalForInitOnly = any;
export type AnnotationsOptions_ForInit = Omit<AnnotationsOptions, Options_OptionalForInitOnly> & Partial<Pick<AnnotationsOptions, Options_OptionalForInitOnly>>;
export class AnnotationsOptions {
	constructor(opts?: Partial<AnnotationsOptions>) { Object.assign(this, opts); }
	annotations = [] as Annotation[];
}

export function ConvertPosIndicatorToContextPoint(pos: PositionIndicator, chart: uPlot, context: CanvasRenderingContext2D, defaultScaleKey: "x" | "y", defaultFinalize: FinalizeOp, mode: PixelMode = "pos") {
	/*if (typeof pos == "number") {
		pos = {type: "valueOnAxis", axisKey: defaultScaleKey, value: pos};
	} else if (typeof pos == "string") {
		const {left, top, width, height} = chart.bbox;
		const percent = Number(pos.slice(0, -1)) / 100;
		if (defaultScaleKey == "x") {
			pos = {type: "pixelOnCanvas", value: Lerp(left, left + width, percent)};
		} else {
			pos = {type: "pixelOnCanvas", value: Lerp(top + height, top, percent)};
		}
	}*/

	const axisKey = pos.value_axis ?? defaultScaleKey;
	const canvasPixels = pos.value_toCanvasPixels ?? true;

	let result: number|undefined;
	if (pos.value != null) {
		if (mode == "size") {
			// a size in axis-units is a *difference* between two axis-values, not an absolute position;
			// for a linear scale this is the distance between axis-values 0 and pos.value
			const zeroPos = chart.valToPos(0, axisKey, canvasPixels);
			const valuePos = chart.valToPos(pos.value, axisKey, canvasPixels);
			result = Math.abs(valuePos - zeroPos);
			Assert(Number.isFinite(result), `Size indicator with "value" could not be converted to a pixel-length. (is the "${axisKey}" scale non-linear, eg. a log scale?)`);
		} else {
			result = chart.valToPos(pos.value, axisKey, canvasPixels);
		}
	} else if (pos.pixel != null) {
		const {left, top, width, height} = chart.bbox;
		const start = defaultScaleKey == "x" ? left : top;
		const length = defaultScaleKey == "x" ? width : height;

		if (typeof pos.pixel == "number") {
			if (mode == "size") {
				// it's a magnitude, so there's no origin/offset to apply (and pixel_relToFullCanvas is meaningless)
				result = pos.pixel;
			} else {
				result = (pos.pixel_relToFullCanvas ? 0 : start) + pos.pixel;
			}
		} else {
			const percent = Number(pos.pixel.slice(0, -1)) / 100;
			if (mode == "size") {
				// fraction of the plot's extent (not of the full canvas, and not of the plot's start-position)
				result = Lerp(0, length, percent);
			} else {
				result = Lerp(start, start + length, percent);
			}
		}
	} else {
		Assert(false, `Either "value" or "pixel" field must be supplied for pos/size indicator.`);
	}
	Assert(result != null, `Position/size element cannot be null.`);

	const finalize = pos.finalize !== undefined ? pos.finalize : defaultFinalize;
	if (finalize != null) {
		if (finalize == "floor") result = Math.floor(result);
		else if (finalize == "ceiling") result = Math.ceil(result);
		else if (finalize == "round") result = Math.round(result);
		else result = finalize(result);
	}

	Assert(result != null, `Position/size element cannot be null. (after finalization)`);
	return result;
}

export class AnnotationsPlugin implements uPlot.Plugin {
	constructor(options: ConstructorParameters<typeof AnnotationsOptions>[0]) {
		this.options = new AnnotationsOptions(options);
	}
	options: AnnotationsOptions;

	hooks: uPlot.Hooks.Defs = {
		drawClear: (u: uPlot)=>{
			const annotationsForThisStage = this.options.annotations.filter(a=>a.drawStage == "afterClear");
			if (annotationsForThisStage.length == 0) return;
			u.ctx.save();
			for (const entry of annotationsForThisStage) {
				this.TryToDrawAnnotation(entry, u);
			}
			u.ctx.restore();
		},
		drawAxes: (u: uPlot)=>{
			const annotationsForThisStage = this.options.annotations.filter(a=>a.drawStage == "afterAxes");
			if (annotationsForThisStage.length == 0) return;
			u.ctx.save();
			for (const entry of annotationsForThisStage) {
				this.TryToDrawAnnotation(entry, u);
			}
			u.ctx.restore();
		},
		drawSeries: (u: uPlot, seriesIdx: number)=>{
			const annotationsForThisStage = this.options.annotations.filter(a=>a.drawStage == "afterDatasets");
			if (annotationsForThisStage.length == 0) return;
			u.ctx.save();
			for (const entry of annotationsForThisStage) {
				this.TryToDrawAnnotation(entry, u);
			}
			u.ctx.restore();
		},
		draw: (u: uPlot)=>{
			const annotationsForThisStage = this.options.annotations.filter(a=>a.drawStage == "afterAll" || a.drawStage == null);
			if (annotationsForThisStage.length == 0) return;
			u.ctx.save();
			for (const entry of annotationsForThisStage) {
				this.TryToDrawAnnotation(entry, u);
			}
			u.ctx.restore();
		},
	};

	TryToDrawAnnotation(entry: Annotation, chart: uPlot) {
		const {ctx} = chart;
		const {left, top, width, height} = chart.bbox;
		const shouldRenderInfo = {chart};
		if (entry.shouldRender && entry.shouldRender(shouldRenderInfo) == false) return;

		entry.preSetup?.({entry, ctx, chart});

		ctx.globalCompositeOperation = entry.drawType ?? "source-over";
		if (entry.type == "line") {
			const lineWidth = entry.lineWidth;
			// A line's position is its *center* (this matches how canvas centers a stroke on its path), whereas a
			// box's xMin/yMin is its *edge*; so shift the edge back by half the line-width to keep the line centered
			// on the requested position. ("ceil"/"floor"-type ops are then applied to the centered edge, so that an
			// integer lineWidth lands on whole pixels => crisp band, and a 1px line doesn't blur across two halves)
			// Note: we copy the indicator rather than mutating it, since the caller's object may be shared/memoized across charts.
			const centerEdge = (indicator: PositionIndicator|undefined)=>(indicator == null ? indicator : {
				...indicator,
				finalize: (val: number)=>{
					const userFinalize = indicator.finalize;
					let pos: number;
					if (userFinalize == null || userFinalize == "floor") pos = Math.floor(val);
					else if (userFinalize == "ceiling") pos = Math.ceil(val);
					else if (userFinalize == "round") pos = Math.round(val);
					else pos = userFinalize(val);
					return Math.round(pos - lineWidth / 2);
				},
			});
			const x = centerEdge(entry.x);
			const y = centerEdge(entry.y);

			const newEntry: Annotation = E(
				{
					type: "box",
					fillStyle: entry.color,
				} as const,
				x != null && {
					xMin: x,
					xSize: {pixel: lineWidth},
					yMin: {pixel: "0%"},
					yMax: {pixel: "100%"},
				} as const,
				y != null && {
					xMin: {pixel: "0%"},
					xMax: {pixel: "100%"},
					yMin: y,
					ySize: {pixel: lineWidth},
				} as const,
			);
			entry = newEntry;
		}

		ctx.beginPath();
		ctx.rect(left, top, width, height);
		ctx.clip(); // make sure we don't draw outside of chart-bounds

		entry.preDraw?.({entry, ctx, chart});

		if (entry.type == "box") {
			ctx.fillStyle = entry.fillStyle;

			function FillMinMaxAndSizeFrom2(vals: (number|null|undefined)[]) {
				return vals.map((val, i): number=>{
					if (val != null) return val;
					if (i == 0) return vals[1]! - vals[2]!;
					if (i == 1) return vals[0]! + vals[2]!;
					/*if (i == 2)*/
					Assert(i == 2);
					return vals[1]! - vals[0]!;
				});
			}

			//const indexToType = ["min", "max", "size"];
			const indexToDefaultFinalize = ["floor", "ceiling", "ceiling"] as const;
			// min/max are absolute canvas positions, whereas size is a magnitude (pixels, not a coordinate)
			const indexToMode = ["pos", "pos", "size"] as const;
			const xVals = [entry.xMin, entry.xMax, entry.xSize];
			Assert(xVals.filter(a=>a != null).length == 2, "Exactly two of these should be specified: xMin, xMax, xSize");
			const xVals_ctx = xVals.map((val, i)=>(val != null ? ConvertPosIndicatorToContextPoint(val, chart, ctx, "x", indexToDefaultFinalize[i], indexToMode[i]) : null));
			const xVals_ctx_final = FillMinMaxAndSizeFrom2(xVals_ctx);

			const yVals = [entry.yMin, entry.yMax, entry.ySize];
			Assert(yVals.filter(a=>a != null).length == 2, "Exactly two of these should be specified: yMin, yMax, ySize");
			const yVals_ctx = yVals.map((val, i)=>(val != null ? ConvertPosIndicatorToContextPoint(val, chart, ctx, "y", indexToDefaultFinalize[i], indexToMode[i]) : null));
			const yVals_ctx_final = FillMinMaxAndSizeFrom2(yVals_ctx);

			const boxX = xVals_ctx_final[0];
			const boxY = yVals_ctx_final[0];
			const boxWidth = xVals_ctx_final[2];
			const boxHeight = yVals_ctx_final[2];

			ctx.fillRect(boxX, boxY, boxWidth, boxHeight);

			const strokeLineWidth = entry.lineWidth ?? 0;
			if (strokeLineWidth > 0 && entry.strokeStyle != null) {
				ctx.strokeStyle = entry.strokeStyle;
				ctx.lineWidth = strokeLineWidth;

				// canvas centers a stroke on its path, so to get an inside/outside outline we shift the path inward/outward
				// by half the line-width; for an odd line-width that also lands the path on a half-pixel boundary, which is
				// exactly what keeps an axis-aligned stroke crisp, so no additional rounding is applied
				// (default "inside": keeps the annotation's visible extent equal to the requested region, same as the fill)
				const strokeAlign = entry.strokeAlign ?? "inside";
				const shift = strokeAlign == "inside" ? strokeLineWidth / 2
					: strokeAlign == "outside" ? -strokeLineWidth / 2
					: 0;

				ctx.beginPath(); // (start a fresh path, so the clip-rect added above isn't stroked as well)
				// (the size changes by a full line-width, since the shift applies at *both* edges)
				ctx.rect(boxX + shift, boxY + shift, Math.max(0, boxWidth - shift * 2), Math.max(0, boxHeight - shift * 2));
				ctx.stroke();
			}
			// eslint-disable-next-line
		} /*else if (entry.type == "line") {
			ctx.strokeStyle = entry.strokeStyle;
			ctx.lineWidth = entry.lineWidth;

			ctx.beginPath();
			ctx.moveTo(cx, top);
			ctx.lineTo(cx, height);
			ctx.closePath();
			ctx.stroke();
		}*/ else if (entry.type == "text") {
			const x = ConvertPosIndicatorToContextPoint(entry.x, chart, ctx, "x", "round");
			const y = ConvertPosIndicatorToContextPoint(entry.y, chart, ctx, "y", "round");

			if (entry.fillStyle) ctx.fillStyle = entry.fillStyle;
			if (entry.strokeStyle) ctx.strokeStyle = entry.strokeStyle;
			if (entry.lineWidth) ctx.lineWidth = entry.lineWidth;
			ctx.textAlign = entry.textAlign ?? "center";
			if (entry.font) ctx.font = entry.font;

			ctx.fillText(entry.text, x, y);
		}

		entry.postDraw?.({entry, ctx, chart});
	}
}