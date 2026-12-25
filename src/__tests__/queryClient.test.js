import { describe, expect, it } from "vitest";
import { queryClient } from "@/queryClient";

describe("queryClient", () => {
  it("no reintenta mutaciones y mantiene retry 2 en queries", () => {
    const defaults = queryClient.getDefaultOptions();
    expect(defaults.mutations.retry).toBe(0);
    expect(defaults.queries.retry).toBe(2);
  });
});
