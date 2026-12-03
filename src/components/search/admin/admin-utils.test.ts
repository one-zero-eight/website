import { describe, expect, it } from "vitest";
import { streamCodes } from "./admin-utils";

describe("streamCodes", () => {
  it("turns groups into sorted unique streams and keeps codes without a numeric last part", () => {
    expect(streamCodes(["B26-CSE-02", "B26-CSE-01", "B25-DSAI-01"])).toEqual([
      "B25-DSAI",
      "B26-CSE",
    ]);
    expect(streamCodes(["B26", "M24-SE"])).toEqual(["B26", "M24-SE"]);
  });
});
