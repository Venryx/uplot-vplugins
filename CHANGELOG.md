# Changelog

## 0.0.16

### Fixed
* **`xSize`/`ySize` (and `lineWidth` on `type: "line"` annotations) are now treated as *sizes* (magnitudes) rather than absolute canvas positions.** Previously the size slots were resolved by the same code as the `xMin`/`xMax`/`yMin`/`yMax` slots, so they were interpreted as coordinates:
  * `xSize: {pixel: 3}` resolved to `bbox.left + 3` (an absolute x), producing a band roughly that wide instead of a 3px-wide box.
  * `xSize: {pixel: "50%"}` resolved to the *midpoint* of the plot instead of half the plot width.
  * Consequently every `{type: "line", lineWidth: n}` annotation was drawn as a very wide translucent band rather than an `n`-pixel line.

  Size slots now resolve as:
  * `pixel: n` (number) => `n` CSS pixels. (`pixel_relToFullCanvas` is ignored, since a size has no origin)
  * `pixel: "X%"` => that fraction of the plot area's width/height (`chart.bbox.width`/`height`).
  * `value: v` => the pixel-length of `v` axis-units. (for a linear scale, the distance between axis-values `0` and `v`; use `value_axis` to pick the scale)

  Position slots are unchanged: `pixel: n` is still `bbox.left/top + n` (or `n` when `pixel_relToFullCanvas` is true), and `pixel: "X%"` is still `Lerp(start, start + length, X)`.

* **`type: "line"` annotations are now centered on their `x`/`y` position**, rather than starting at it. A line's position is its *center* (matching how canvas centers a stroke on its path), so the generated box's edge is shifted back by `lineWidth / 2`; the result is also snapped to a whole pixel so an integer `lineWidth` gives a crisp band. (for an odd width the band can only be centered to within half a pixel — that's inherent to crisp integer-width fills)

* `type: "line"` annotations no longer mutate the annotation entries passed in by the caller. (previously a default `finalize` op was written onto `entry.x` / `entry.y`, which is a visible side effect if the entry object is shared/memoized across charts)

### Added
* `PixelMode` (`"pos" | "size"`) parameter on `ConvertPosIndicatorToContextPoint`, defaulting to `"pos"` so existing position conversions behave identically.
* Documented the size-specific semantics on the `SizeIndicator` type.

### Note for consumers
If you worked around the old behavior by forcing the literal value with a `finalize` op:

```ts
xSize: {pixel: 3, finalize: ()=>3}
```

…you can now drop the `finalize` and write `xSize: {pixel: 3}` directly. (leaving the `finalize` in place still works, since `finalize` runs after resolution, but it is no longer needed)
