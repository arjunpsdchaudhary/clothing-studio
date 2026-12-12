import { describe, expect, it, vi } from "vitest";
import { TextObjectSchema } from "@clothing-studio/design-types";
import {
  createTextObject,
  DEFAULT_TEXT_CONTENT,
  DEFAULT_TEXT_FONT_FAMILY
} from "../src/text/createTextObject";

function createPrintArea(
  overrides: Partial<{
    id: string;
    widthMm: number;
    heightMm: number;
    safeZoneMm: { top: number; right: number; bottom: number; left: number };
  }> = {}
) {
  return {
    id: "front-chest",
    widthMm: 200,
    heightMm: 250,
    safeZoneMm: { top: 10, right: 10, bottom: 10, left: 10 },
    ...overrides
  };
}

describe("createTextObject", () => {
  it("creates a schema-valid default text object", () => {
    const result = createTextObject({
      createId: () => "text-new",
      viewId: "front",
      printArea: createPrintArea()
    });

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }

    expect(result.viewId).toBe("front");
    expect(result.object.id).toBe("text-new");
    expect(result.object.type).toBe("text");
    expect(result.object.printAreaId).toBe("front-chest");
    expect(result.object.content).toBe(DEFAULT_TEXT_CONTENT);
    expect(result.object.fontFamily).toBe(DEFAULT_TEXT_FONT_FAMILY);
    expect(TextObjectSchema.safeParse(result.object).success).toBe(true);
  });

  it("calls the injected ID generator exactly once", () => {
    const createId = vi.fn(() => "generated-id");

    const result = createTextObject({
      createId,
      viewId: "front",
      printArea: createPrintArea()
    });

    expect(createId).toHaveBeenCalledTimes(1);
    expect(result.ok && result.object.id).toBe("generated-id");
  });

  it("associates the object with the requested view and print area", () => {
    const result = createTextObject({
      createId: () => "text-back",
      viewId: "back",
      printArea: createPrintArea({ id: "back-center" })
    });

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }

    expect(result.viewId).toBe("back");
    expect(result.object.printAreaId).toBe("back-center");
  });

  it("centres the default box inside the safe zone", () => {
    const result = createTextObject({
      createId: () => "text-safe",
      viewId: "front",
      printArea: createPrintArea()
    });

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }

    expect(result.object.widthMm).toBe(100);
    expect(result.object.heightMm).toBe(20);
    expect(result.object.xMm).toBe(50);
    expect(result.object.yMm).toBe(115);
  });

  it("clamps the box to a small safe zone", () => {
    const result = createTextObject({
      createId: () => "text-small",
      viewId: "front",
      printArea: createPrintArea({
        widthMm: 80,
        heightMm: 50,
        safeZoneMm: { top: 2, right: 2, bottom: 2, left: 2 }
      })
    });

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }

    expect(result.object.widthMm).toBe(76);
    expect(result.object.heightMm).toBe(20);
    expect(result.object.xMm).toBe(2);
    expect(result.object.yMm).toBe(15);
  });

  it("falls back to the full print area when the safe zone leaves no room", () => {
    const result = createTextObject({
      createId: () => "text-fallback",
      viewId: "front",
      printArea: createPrintArea({
        widthMm: 120,
        heightMm: 80,
        safeZoneMm: { top: 0, right: 100, bottom: 0, left: 100 }
      })
    });

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }

    expect(result.object.widthMm).toBe(100);
    expect(result.object.heightMm).toBe(20);
    expect(result.object.xMm).toBe(10);
    expect(result.object.yMm).toBe(30);
  });

  it("returns explicit errors for invalid placement context", () => {
    const invalidArea = createTextObject({
      createId: () => "text-invalid",
      viewId: "front",
      printArea: createPrintArea({ widthMm: 0 })
    });
    expect(invalidArea).toEqual({
      ok: false,
      error: expect.objectContaining({ code: "invalid_print_area" })
    });

    const emptyAreaId = createTextObject({
      createId: () => "text-invalid",
      viewId: "front",
      printArea: createPrintArea({ id: "   " })
    });
    expect(emptyAreaId.ok).toBe(false);

    const invalidView = createTextObject({
      createId: () => "text-invalid",
      viewId: "   ",
      printArea: createPrintArea()
    });
    expect(invalidView).toEqual({
      ok: false,
      error: expect.objectContaining({ code: "invalid_view" })
    });

    const invalidId = createTextObject({
      createId: () => "   ",
      viewId: "front",
      printArea: createPrintArea()
    });
    expect(invalidId).toEqual({
      ok: false,
      error: expect.objectContaining({ code: "invalid_id" })
    });
  });

  it("does not mutate its inputs", () => {
    const safeZoneMm = Object.freeze({
      top: 10,
      right: 10,
      bottom: 10,
      left: 10
    });
    const printArea = Object.freeze({
      id: "front-chest",
      widthMm: 200,
      heightMm: 250,
      safeZoneMm
    });
    const options = Object.freeze({
      createId: () => "text-frozen",
      viewId: "front",
      printArea
    });
    const before = JSON.stringify(printArea);

    const result = createTextObject(options);

    expect(result.ok).toBe(true);
    expect(JSON.stringify(printArea)).toBe(before);
    expect(options.viewId).toBe("front");
  });
});
