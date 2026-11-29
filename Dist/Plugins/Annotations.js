import { Assert, E, Lerp } from "../Utils/FromJSVE.js";
export class AnnotationsOptions {
    constructor(opts) {
        this.annotations = [];
        Object.assign(this, opts);
    }
}
export function ConvertPosIndicatorToContextPoint(pos, chart, context, defaultScaleKey, defaultFinalize, mode = "pos") {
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
    var _a, _b;
    const axisKey = (_a = pos.value_axis) !== null && _a !== void 0 ? _a : defaultScaleKey;
    const canvasPixels = (_b = pos.value_toCanvasPixels) !== null && _b !== void 0 ? _b : true;
    let result;
    if (pos.value != null) {
        if (mode == "size") {
            // a size in axis-units is a *difference* between two axis-values, not an absolute position;
            // for a linear scale this is the distance between axis-values 0 and pos.value
            const zeroPos = chart.valToPos(0, axisKey, canvasPixels);
            const valuePos = chart.valToPos(pos.value, axisKey, canvasPixels);
            result = Math.abs(valuePos - zeroPos);
            Assert(Number.isFinite(result), `Size indicator with "value" could not be converted to a pixel-length. (is the "${axisKey}" scale non-linear, eg. a log scale?)`);
        }
        else {
            result = chart.valToPos(pos.value, axisKey, canvasPixels);
        }
    }
    else if (pos.pixel != null) {
        const { left, top, width, height } = chart.bbox;
        const start = defaultScaleKey == "x" ? left : top;
        const length = defaultScaleKey == "x" ? width : height;
        if (typeof pos.pixel == "number") {
            if (mode == "size") {
                // it's a magnitude, so there's no origin/offset to apply (and pixel_relToFullCanvas is meaningless)
                result = pos.pixel;
            }
            else {
                result = (pos.pixel_relToFullCanvas ? 0 : start) + pos.pixel;
            }
        }
        else {
            const percent = Number(pos.pixel.slice(0, -1)) / 100;
            if (mode == "size") {
                // fraction of the plot's extent (not of the full canvas, and not of the plot's start-position)
                result = Lerp(0, length, percent);
            }
            else {
                result = Lerp(start, start + length, percent);
            }
        }
    }
    else {
        Assert(false, `Either "value" or "pixel" field must be supplied for pos/size indicator.`);
    }
    Assert(result != null, `Position/size element cannot be null.`);
    const finalize = pos.finalize !== undefined ? pos.finalize : defaultFinalize;
    if (finalize != null) {
        if (finalize == "floor")
            result = Math.floor(result);
        else if (finalize == "ceiling")
            result = Math.ceil(result);
        else if (finalize == "round")
            result = Math.round(result);
        else
            result = finalize(result);
    }
    Assert(result != null, `Position/size element cannot be null. (after finalization)`);
    return result;
}
export class AnnotationsPlugin {
    constructor(options) {
        this.hooks = {
            drawClear: (u) => {
                const annotationsForThisStage = this.options.annotations.filter(a => a.drawStage == "afterClear");
                if (annotationsForThisStage.length == 0)
                    return;
                u.ctx.save();
                for (const entry of annotationsForThisStage) {
                    this.TryToDrawAnnotation(entry, u);
                }
                u.ctx.restore();
            },
            drawAxes: (u) => {
                const annotationsForThisStage = this.options.annotations.filter(a => a.drawStage == "afterAxes");
                if (annotationsForThisStage.length == 0)
                    return;
                u.ctx.save();
                for (const entry of annotationsForThisStage) {
                    this.TryToDrawAnnotation(entry, u);
                }
                u.ctx.restore();
            },
            drawSeries: (u, seriesIdx) => {
                const annotationsForThisStage = this.options.annotations.filter(a => a.drawStage == "afterDatasets");
                if (annotationsForThisStage.length == 0)
                    return;
                u.ctx.save();
                for (const entry of annotationsForThisStage) {
                    this.TryToDrawAnnotation(entry, u);
                }
                u.ctx.restore();
            },
            draw: (u) => {
                const annotationsForThisStage = this.options.annotations.filter(a => a.drawStage == "afterAll" || a.drawStage == null);
                if (annotationsForThisStage.length == 0)
                    return;
                u.ctx.save();
                for (const entry of annotationsForThisStage) {
                    this.TryToDrawAnnotation(entry, u);
                }
                u.ctx.restore();
            },
        };
        this.options = new AnnotationsOptions(options);
    }
    TryToDrawAnnotation(entry, chart) {
        var _a, _b, _c, _d, _e, _f, _g;
        const { ctx } = chart;
        const { left, top, width, height } = chart.bbox;
        const shouldRenderInfo = { chart };
        if (entry.shouldRender && entry.shouldRender(shouldRenderInfo) == false)
            return;
        (_a = entry.preSetup) === null || _a === void 0 ? void 0 : _a.call(entry, { entry, ctx, chart });
        ctx.globalCompositeOperation = (_b = entry.drawType) !== null && _b !== void 0 ? _b : "source-over";
        if (entry.type == "line") {
            const lineWidth = entry.lineWidth;
            // A line's position is its *center* (this matches how canvas centers a stroke on its path), whereas a
            // box's xMin/yMin is its *edge*; so shift the edge back by half the line-width to keep the line centered
            // on the requested position. ("ceil"/"floor"-type ops are then applied to the centered edge, so that an
            // integer lineWidth lands on whole pixels => crisp band, and a 1px line doesn't blur across two halves)
            // Note: we copy the indicator rather than mutating it, since the caller's object may be shared/memoized across charts.
            const centerEdge = (indicator) => (indicator == null ? indicator : Object.assign(Object.assign({}, indicator), { finalize: (val) => {
                    const userFinalize = indicator.finalize;
                    let pos;
                    if (userFinalize == null || userFinalize == "floor")
                        pos = Math.floor(val);
                    else if (userFinalize == "ceiling")
                        pos = Math.ceil(val);
                    else if (userFinalize == "round")
                        pos = Math.round(val);
                    else
                        pos = userFinalize(val);
                    return Math.round(pos - lineWidth / 2);
                } }));
            const x = centerEdge(entry.x);
            const y = centerEdge(entry.y);
            const newEntry = E({
                type: "box",
                fillStyle: entry.color,
            }, x != null && {
                xMin: x,
                xSize: { pixel: lineWidth },
                yMin: { pixel: "0%" },
                yMax: { pixel: "100%" },
            }, y != null && {
                xMin: { pixel: "0%" },
                xMax: { pixel: "100%" },
                yMin: y,
                ySize: { pixel: lineWidth },
            });
            entry = newEntry;
        }
        ctx.beginPath();
        ctx.rect(left, top, width, height);
        ctx.clip(); // make sure we don't draw outside of chart-bounds
        (_c = entry.preDraw) === null || _c === void 0 ? void 0 : _c.call(entry, { entry, ctx, chart });
        if (entry.type == "box") {
            ctx.fillStyle = entry.fillStyle;
            function FillMinMaxAndSizeFrom2(vals) {
                return vals.map((val, i) => {
                    if (val != null)
                        return val;
                    if (i == 0)
                        return vals[1] - vals[2];
                    if (i == 1)
                        return vals[0] + vals[2];
                    /*if (i == 2)*/
                    Assert(i == 2);
                    return vals[1] - vals[0];
                });
            }
            //const indexToType = ["min", "max", "size"];
            const indexToDefaultFinalize = ["floor", "ceiling", "ceiling"];
            // min/max are absolute canvas positions, whereas size is a magnitude (pixels, not a coordinate)
            const indexToMode = ["pos", "pos", "size"];
            const xVals = [entry.xMin, entry.xMax, entry.xSize];
            Assert(xVals.filter(a => a != null).length == 2, "Exactly two of these should be specified: xMin, xMax, xSize");
            const xVals_ctx = xVals.map((val, i) => (val != null ? ConvertPosIndicatorToContextPoint(val, chart, ctx, "x", indexToDefaultFinalize[i], indexToMode[i]) : null));
            const xVals_ctx_final = FillMinMaxAndSizeFrom2(xVals_ctx);
            const yVals = [entry.yMin, entry.yMax, entry.ySize];
            Assert(yVals.filter(a => a != null).length == 2, "Exactly two of these should be specified: yMin, yMax, ySize");
            const yVals_ctx = yVals.map((val, i) => (val != null ? ConvertPosIndicatorToContextPoint(val, chart, ctx, "y", indexToDefaultFinalize[i], indexToMode[i]) : null));
            const yVals_ctx_final = FillMinMaxAndSizeFrom2(yVals_ctx);
            const boxX = xVals_ctx_final[0];
            const boxY = yVals_ctx_final[0];
            const boxWidth = xVals_ctx_final[2];
            const boxHeight = yVals_ctx_final[2];
            ctx.fillRect(boxX, boxY, boxWidth, boxHeight);
            const strokeLineWidth = (_d = entry.lineWidth) !== null && _d !== void 0 ? _d : 0;
            if (strokeLineWidth > 0 && entry.strokeStyle != null) {
                ctx.strokeStyle = entry.strokeStyle;
                ctx.lineWidth = strokeLineWidth;
                // canvas centers a stroke on its path, so to get an inside/outside outline we shift the path inward/outward
                // by half the line-width; for an odd line-width that also lands the path on a half-pixel boundary, which is
                // exactly what keeps an axis-aligned stroke crisp, so no additional rounding is applied
                // (default "inside": keeps the annotation's visible extent equal to the requested region, same as the fill)
                const strokeAlign = (_e = entry.strokeAlign) !== null && _e !== void 0 ? _e : "inside";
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
        }*/
        else if (entry.type == "text") {
            const x = ConvertPosIndicatorToContextPoint(entry.x, chart, ctx, "x", "round");
            const y = ConvertPosIndicatorToContextPoint(entry.y, chart, ctx, "y", "round");
            if (entry.fillStyle)
                ctx.fillStyle = entry.fillStyle;
            if (entry.strokeStyle)
                ctx.strokeStyle = entry.strokeStyle;
            if (entry.lineWidth)
                ctx.lineWidth = entry.lineWidth;
            ctx.textAlign = (_f = entry.textAlign) !== null && _f !== void 0 ? _f : "center";
            if (entry.font)
                ctx.font = entry.font;
            ctx.fillText(entry.text, x, y);
        }
        (_g = entry.postDraw) === null || _g === void 0 ? void 0 : _g.call(entry, { entry, ctx, chart });
    }
}
