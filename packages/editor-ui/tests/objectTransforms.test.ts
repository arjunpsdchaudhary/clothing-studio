import { describe, expect, it } from "vitest";
import {
  getMarqueeRectMm,
  getObjectTransform,
  getObjectTransforms,
  getOppositeHandle,
  getRotationDeltaDegrees,
  getRotationHandlePointMm,
  getSelectionBoxForTransform,
  getSelectionBoxMm,
  getSelectionHandlePointMm,
  getSelectionOffsets,
  getTransformIdsInRect,
  getUniformScaleForHandle,
  normalizeDegrees,
  objectLocalToViewPointMm,
  rectsIntersectMm,
  resizeTransform,
  rotateTransform,
  rotateTransformsAboutPivot,
  scaleTransformsAboutPivot,
  toBatchOperations,
  translateTransforms,
  unwrapRotationDelta,
  viewPointToObjectLocalMm,
  type ObjectTransformMm,
  type PrintAreaOffsetMm,
  type ResizeHandle
} from "../src/interaction/objectTransforms";
import { createTestDocument } from "./fixtures";

const document = createTestDocument();
const objects = document.views[0]?.objects ?? [];
const shape = objects.find((object) => object.id === "shape-1");
const text = objects.find((object) => object.id === "text-1");

function baseTransform(): ObjectTransformMm {
  if (!shape) {
    throw new Error("Fixture missing");
  }
  return getObjectTransform(shape);
}

const offsets = new Map<string, PrintAreaOffsetMm>([
  ["front-chest", { xMm: 50, yMm: 60 }],
  ["front-pocket", { xMm: 160, yMm: 320 }],
  ["back-center", { xMm: 50, yMm: 60 }]
]);

/** Handle position in the object's unrotated local frame. */
function handleLocalPoint(
  transform: ObjectTransformMm,
  handle: ResizeHandle
) {
  const halfWidth = transform.widthMm / 2;
  const halfHeight = transform.heightMm / 2;
  const centerXMm = transform.xMm + halfWidth;
  const centerYMm = transform.yMm + halfHeight;
  const localX = handle.includes("w")
    ? -halfWidth
    : handle.includes("e")
      ? halfWidth
      : 0;
  const localY = handle.includes("n")
    ? -halfHeight
    : handle.includes("s")
      ? halfHeight
      : 0;

  return { xMm: centerXMm + localX, yMm: centerYMm + localY };
}

describe("object transform extraction and translation", () => {
  it("extracts serializable geometry and translates every object", () => {
    const transforms = getObjectTransforms(objects);
    expect(transforms).toHaveLength(4);
    expect(transforms[0]).toEqual({
      objectId: "shape-1",
      printAreaId: "front-chest",
      xMm: 20,
      yMm: 100,
      widthMm: 80,
      heightMm: 80,
      rotationDegrees: 0
    });

    const moved = translateTransforms(transforms, 10, -5);
    expect(moved[0]).toMatchObject({ xMm: 30, yMm: 95 });
    expect(transforms[0]?.xMm).toBe(20);
  });

  it("ignores non-finite deltas", () => {
    const transform = baseTransform();
    expect(translateTransforms([transform], Number.NaN, 0)[0]).toEqual(
      transform
    );
  });
});

describe("resize handles", () => {
  it("anchors the opposite corner for every corner handle", () => {
    const transform = baseTransform();

    expect(
      resizeTransform(transform, "se", { xMm: 130, yMm: 200 })
    ).toMatchObject({
      xMm: 20,
      yMm: 100,
      widthMm: 110,
      heightMm: 100
    });
    expect(
      resizeTransform(transform, "nw", { xMm: 40, yMm: 120 })
    ).toMatchObject({
      xMm: 40,
      yMm: 120,
      widthMm: 60,
      heightMm: 60
    });
    expect(
      resizeTransform(transform, "ne", { xMm: 130, yMm: 120 })
    ).toMatchObject({
      xMm: 20,
      yMm: 120,
      widthMm: 110,
      heightMm: 60
    });
    expect(
      resizeTransform(transform, "sw", { xMm: 40, yMm: 200 })
    ).toMatchObject({
      xMm: 40,
      yMm: 100,
      widthMm: 60,
      heightMm: 100
    });
  });

  it("resizes a single edge while keeping the opposite edge fixed", () => {
    const transform = baseTransform();

    expect(
      resizeTransform(transform, "e", { xMm: 140, yMm: 999 })
    ).toMatchObject({
      xMm: 20,
      yMm: 100,
      widthMm: 120,
      heightMm: 80
    });
    expect(
      resizeTransform(transform, "n", { xMm: 999, yMm: 80 })
    ).toMatchObject({
      xMm: 20,
      yMm: 80,
      widthMm: 80,
      heightMm: 100
    });
    expect(
      resizeTransform(transform, "w", { xMm: 0, yMm: 999 })
    ).toMatchObject({
      xMm: 0,
      yMm: 100,
      widthMm: 100,
      heightMm: 80
    });
    expect(
      resizeTransform(transform, "s", { xMm: 999, yMm: 150 })
    ).toMatchObject({
      xMm: 20,
      yMm: 100,
      widthMm: 80,
      heightMm: 50
    });
  });

  it("enforces a minimum size and rejects invalid pointers", () => {
    const transform = baseTransform();

    expect(
      resizeTransform(transform, "se", { xMm: -1000, yMm: -1000 })
    ).toMatchObject({
      widthMm: 1,
      heightMm: 1
    });
    expect(
      resizeTransform(transform, "nw", { xMm: 1000, yMm: 1000 })
    ).toMatchObject({
      xMm: 99,
      yMm: 179,
      widthMm: 1,
      heightMm: 1
    });
    expect(
      resizeTransform(transform, "se", { xMm: Number.NaN, yMm: 0 })
    ).toEqual(transform);
  });

  it("keeps the opposite handle fixed in view space for every handle on a rotated object", () => {
    if (!text) {
      throw new Error("Fixture missing");
    }

    const rotated = getObjectTransform(text);
    const offset = offsets.get("front-chest") ?? { xMm: 0, yMm: 0 };

    for (const handle of [
      "nw",
      "n",
      "ne",
      "e",
      "se",
      "s",
      "sw",
      "w"
    ] as const) {
      const anchorBefore = objectLocalToViewPointMm(
        handleLocalPoint(rotated, getOppositeHandle(handle)),
        rotated,
        offset
      );
      const pointerLocal = {
        xMm: handleLocalPoint(rotated, handle).xMm + 14,
        yMm: handleLocalPoint(rotated, handle).yMm - 9
      };
      const pointerView = objectLocalToViewPointMm(
        pointerLocal,
        rotated,
        offset
      );
      const converted = viewPointToObjectLocalMm(
        pointerView,
        rotated,
        offset
      );

      expect(converted.xMm).toBeCloseTo(pointerLocal.xMm);
      expect(converted.yMm).toBeCloseTo(pointerLocal.yMm);

      const resized = resizeTransform(rotated, handle, converted);
      const anchorAfter = objectLocalToViewPointMm(
        handleLocalPoint(resized, getOppositeHandle(handle)),
        resized,
        offset
      );

      expect(resized.rotationDegrees).toBe(rotated.rotationDegrees);
      expect(anchorAfter.xMm).toBeCloseTo(anchorBefore.xMm, 6);
      expect(anchorAfter.yMm).toBeCloseTo(anchorBefore.yMm, 6);
    }
  });

  it("supports negative coordinates and existing rotations", () => {
    const transform: ObjectTransformMm = {
      objectId: "negative",
      printAreaId: "front-chest",
      xMm: -40,
      yMm: -30,
      widthMm: 25,
      heightMm: 15,
      rotationDegrees: -37
    };
    const offset = { xMm: 0, yMm: 0 };
    const anchorBefore = objectLocalToViewPointMm(
      handleLocalPoint(transform, "nw"),
      transform,
      offset
    );
    const pointerLocal = {
      xMm: handleLocalPoint(transform, "se").xMm + 10,
      yMm: handleLocalPoint(transform, "se").yMm + 10
    };
    const resized = resizeTransform(transform, "se", pointerLocal);
    const anchorAfter = objectLocalToViewPointMm(
      handleLocalPoint(resized, "nw"),
      resized,
      offset
    );

    expect(resized.widthMm).toBeGreaterThan(transform.widthMm);
    expect(anchorAfter.xMm).toBeCloseTo(anchorBefore.xMm, 6);
    expect(anchorAfter.yMm).toBeCloseTo(anchorBefore.yMm, 6);
  });

  it("keeps sub-millimetre objects transformable without reaching zero", () => {
    const tiny: ObjectTransformMm = {
      objectId: "tiny",
      printAreaId: "front-chest",
      xMm: 0,
      yMm: 0,
      widthMm: 0.5,
      heightMm: 0.25,
      rotationDegrees: 0
    };

    const grown = resizeTransform(tiny, "se", { xMm: 2, yMm: 2 });
    expect(grown.widthMm).toBeGreaterThan(0.5);
    expect(grown.heightMm).toBeGreaterThan(0.25);

    const shrunk = resizeTransform(tiny, "se", { xMm: -5, yMm: -5 });
    expect(shrunk.widthMm).toBeGreaterThan(0);
    expect(shrunk.heightMm).toBeGreaterThan(0);
    expect(shrunk.widthMm).toBeLessThanOrEqual(0.5 + 1e-9);
    expect(shrunk.heightMm).toBeLessThanOrEqual(0.25 + 1e-9);

    const rotated = rotateTransform(tiny, 45);
    expect(rotated.rotationDegrees).toBe(45);
    expect(rotated.widthMm).toBe(0.5);

    const evenSmaller = resizeTransform(
      { ...tiny, widthMm: 0.05, heightMm: 0.05 },
      "e",
      { xMm: 10, yMm: 0 }
    );
    expect(evenSmaller.widthMm).toBeGreaterThan(0.05);
  });

  it("round-trips a view point through the rotated local frame", () => {
    if (!text) {
      throw new Error("Fixture missing");
    }
    const rotated = getObjectTransform(text);
    const offset = offsets.get("front-chest") ?? { xMm: 0, yMm: 0 };
    const viewPoint = { xMm: 120, yMm: 55 };
    const local = viewPointToObjectLocalMm(viewPoint, rotated, offset);
    const roundTrip = objectLocalToViewPointMm(local, rotated, offset);

    expect(roundTrip.xMm).toBeCloseTo(viewPoint.xMm);
    expect(roundTrip.yMm).toBeCloseTo(viewPoint.yMm);
  });
});

describe("rotation and selection boxes", () => {
  it("rotates about the object centre without changing position", () => {
    const transform = baseTransform();
    const rotated = rotateTransform(transform, 45);

    expect(rotated).toMatchObject({
      xMm: 20,
      yMm: 100,
      rotationDegrees: 45
    });
    expect(rotateTransform(transform, Number.NaN)).toEqual(transform);
  });

  it("computes the rotation delta around a pivot and unwraps multi-turn gestures", () => {
    const pivot = { xMm: 0, yMm: 0 };

    expect(
      getRotationDeltaDegrees(
        pivot,
        { xMm: 10, yMm: 0 },
        { xMm: 0, yMm: 10 }
      )
    ).toBeCloseTo(90);
    expect(
      getRotationDeltaDegrees(
        pivot,
        { xMm: 10, yMm: 0 },
        { xMm: 0, yMm: -10 }
      )
    ).toBeCloseTo(-90);

    expect(unwrapRotationDelta(170, 180)).toBeCloseTo(170);
    expect(unwrapRotationDelta(-170, 170)).toBeCloseTo(190);
    expect(normalizeDegrees(540)).toBeCloseTo(180);
    expect(normalizeDegrees(-180)).toBeCloseTo(180);
  });

  it("positions every handle and the rotation handle on an oriented box", () => {
    if (!text) {
      throw new Error("Fixture missing");
    }
    const offset = offsets.get("front-chest") ?? { xMm: 0, yMm: 0 };
    const box = getSelectionBoxForTransform(
      getObjectTransform(text),
      offset
    );

    expect(box).toMatchObject({
      centerXMm: 150,
      centerYMm: 100,
      widthMm: 160,
      heightMm: 40,
      rotationDegrees: 12
    });

    const nw = getSelectionHandlePointMm(box, "nw");
    const se = getSelectionHandlePointMm(box, "se");
    expect((nw.xMm + se.xMm) / 2).toBeCloseTo(box.centerXMm);
    expect((nw.yMm + se.yMm) / 2).toBeCloseTo(box.centerYMm);

    const rotationHandle = getRotationHandlePointMm(box, 20);
    expect(rotationHandle.xMm).not.toBeCloseTo(box.centerXMm);
    expect(rotationHandle.yMm).not.toBeCloseTo(box.centerYMm);

    const distance = Math.hypot(
      rotationHandle.xMm - box.centerXMm,
      rotationHandle.yMm - box.centerYMm
    );
    expect(distance).toBeCloseTo(20 + box.heightMm / 2);
  });
});

describe("multi-object transforms", () => {
  const transforms = getObjectTransforms(objects);

  it("computes a view-space selection box and an anchor-preserving scale", () => {
    const box = getSelectionBoxMm(transforms, offsets);
    expect(box.widthMm).toBeGreaterThan(0);
    expect(box.heightMm).toBeGreaterThan(0);
    expect(box.rotationDegrees).toBe(0);

    const anchor = getSelectionHandlePointMm(box, "nw");
    const pointer = {
      xMm: anchor.xMm + box.widthMm * 2,
      yMm: anchor.yMm + box.heightMm * 2
    };
    const scale = getUniformScaleForHandle("se", box, pointer);

    expect(scale).toBeCloseTo(2);
    expect(getUniformScaleForHandle("n", box, { xMm: Number.NaN, yMm: 0 })).toBe(1);
  });

  it("preserves relative geometry when scaling about a pivot", () => {
    const box = getSelectionBoxMm(transforms, offsets);
    const pivot = { xMm: box.centerXMm, yMm: box.centerYMm };
    const scaled = scaleTransformsAboutPivot(transforms, offsets, pivot, 2);

    expect(scaled[0]?.widthMm).toBeCloseTo(160);
    expect(scaled[0]?.heightMm).toBeCloseTo(160);
    expect(scaled[0]?.rotationDegrees).toBe(0);
    expect(toBatchOperations(scaled)).toHaveLength(4);
    expect(toBatchOperations(scaled)[0]).toMatchObject({
      type: "update_object",
      objectId: "shape-1"
    });

    const first = transforms[0];
    const firstScaled = scaled[0];
    if (!first || !firstScaled) {
      throw new Error("Fixture missing");
    }
    const offset = offsets.get(first.printAreaId) ?? { xMm: 0, yMm: 0 };
    expect(
      offset.xMm + firstScaled.xMm + firstScaled.widthMm / 2
    ).toBeCloseTo(pivot.xMm + (offset.xMm + first.xMm + first.widthMm / 2 - pivot.xMm) * 2);
  });

  it("uses one shared scale for mixed sizes when shrinking, preserving ratios and relative positions", () => {
    const mixed: ObjectTransformMm[] = [
      {
        objectId: "small",
        printAreaId: "front-chest",
        xMm: 0,
        yMm: 0,
        widthMm: 80,
        heightMm: 80,
        rotationDegrees: 0
      },
      {
        objectId: "large",
        printAreaId: "front-chest",
        xMm: 200,
        yMm: 0,
        widthMm: 300,
        heightMm: 300,
        rotationDegrees: 0
      }
    ];
    const pivot = { xMm: 0, yMm: 0 };
    const scaled = scaleTransformsAboutPivot(mixed, offsets, pivot, 0.01);
    const small = scaled[0];
    const large = scaled[1];

    if (!small || !large) {
      throw new Error("Fixture missing");
    }

    // The shared floor is 1/80, so both objects use the same factor.
    expect(small.widthMm).toBeCloseTo(1);
    expect(large.widthMm).toBeCloseTo(300 * (1 / 80));
    expect(large.widthMm / small.widthMm).toBeCloseTo(300 / 80);

    const offset = offsets.get("front-chest") ?? { xMm: 0, yMm: 0 };
    const smallCenter = offset.xMm + small.xMm + small.widthMm / 2;
    const largeCenter = offset.xMm + large.xMm + large.widthMm / 2;
    expect(largeCenter / smallCenter).toBeCloseTo(400 / 90);
  });

  it("never forces objects to grow while shrinking and leaves empty input empty", () => {
    const subMillimetre: ObjectTransformMm[] = [
      {
        objectId: "tiny",
        printAreaId: "front-chest",
        xMm: 0,
        yMm: 0,
        widthMm: 0.5,
        heightMm: 0.5,
        rotationDegrees: 0
      }
    ];
    const shrunk = scaleTransformsAboutPivot(
      subMillimetre,
      offsets,
      { xMm: 0, yMm: 0 },
      0.5
    );

    expect(shrunk[0]?.widthMm).toBe(0.5);
    expect(shrunk[0]?.heightMm).toBe(0.5);
    expect(scaleTransformsAboutPivot([], offsets, { xMm: 0, yMm: 0 }, 2)).toEqual(
      []
    );
  });

  it("rotates every object centre and orientation around a shared pivot", () => {
    const box = getSelectionBoxMm(transforms, offsets);
    const pivot = { xMm: box.centerXMm, yMm: box.centerYMm };
    const rotated = rotateTransformsAboutPivot(transforms, offsets, pivot, 90);

    expect(rotated[0]?.rotationDegrees).toBe(90);
    expect(rotated[0]?.widthMm).toBe(80);
    expect(rotated[0]?.heightMm).toBe(80);
    const first = transforms[0];
    const firstRotated = rotated[0];
    if (!first || !firstRotated) {
      throw new Error("Fixture missing");
    }
    const offset = offsets.get(first.printAreaId) ?? { xMm: 0, yMm: 0 };
    const beforeX = offset.xMm + first.xMm + first.widthMm / 2;
    const beforeY = offset.yMm + first.yMm + first.heightMm / 2;
    const afterX = offset.xMm + firstRotated.xMm + firstRotated.widthMm / 2;
    const afterY = offset.yMm + firstRotated.yMm + firstRotated.heightMm / 2;
    const expectedX = pivot.xMm - (beforeY - pivot.yMm);
    const expectedY = pivot.yMm + (beforeX - pivot.xMm);
    expect(afterX).toBeCloseTo(expectedX);
    expect(afterY).toBeCloseTo(expectedY);
  });

  it("builds offsets for unknown print areas", () => {
    const mapped = getSelectionOffsets(transforms, [
      { id: "front-chest", xMm: 50, yMm: 60 }
    ]);
    expect(mapped.get("front-chest")).toEqual({ xMm: 50, yMm: 60 });
    expect(mapped.get("front-pocket")).toEqual({ xMm: 0, yMm: 0 });
  });
});

describe("marquee selection", () => {
  it("normalizes a marquee in any drag direction", () => {
    expect(
      getMarqueeRectMm({ xMm: 40, yMm: 30 }, { xMm: 10, yMm: 5 })
    ).toEqual({ xMm: 10, yMm: 5, widthMm: 30, heightMm: 25 });
  });

  it("detects intersecting rectangles including edge contact", () => {
    const base = { xMm: 0, yMm: 0, widthMm: 10, heightMm: 10 };
    expect(
      rectsIntersectMm(base, { xMm: 5, yMm: 5, widthMm: 10, heightMm: 10 })
    ).toBe(true);
    expect(
      rectsIntersectMm(base, { xMm: 10, yMm: 0, widthMm: 5, heightMm: 5 })
    ).toBe(true);
    expect(
      rectsIntersectMm(base, { xMm: 11, yMm: 0, widthMm: 5, heightMm: 5 })
    ).toBe(false);
  });

  it("selects objects whose rotated bounds intersect the marquee", () => {
    const transforms = getObjectTransforms(objects);
    const box = getSelectionBoxMm(transforms, offsets);
    const all = getTransformIdsInRect(
      transforms,
      offsets,
      { xMm: box.centerXMm - box.widthMm, yMm: box.centerYMm - box.heightMm, widthMm: box.widthMm * 2, heightMm: box.heightMm * 2 }
    );

    expect(all).toHaveLength(transforms.length);

    const first = transforms[0];
    if (!first) {
      throw new Error("Fixture missing");
    }
    const firstOffset = offsets.get(first.printAreaId) ?? { xMm: 0, yMm: 0 };
    const onlyFirst = getTransformIdsInRect(
      transforms,
      offsets,
      {
        xMm: firstOffset.xMm + first.xMm + 1,
        yMm: firstOffset.yMm + first.yMm + 1,
        widthMm: 2,
        heightMm: 2
      }
    );
    expect(onlyFirst).toContain(first.objectId);

    expect(
      getTransformIdsInRect(transforms, offsets, {
        xMm: -10000,
        yMm: -10000,
        widthMm: 1,
        heightMm: 1
      })
    ).toEqual([]);
  });
});
