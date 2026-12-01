import { describe, expect, it } from "vitest";
import { getSourcePayload } from "@/lib/integrations/catalog";

describe("eSankhyiki catalogue access status", () => {
  it("does not present unverified entries as retrieved datasets or API access", async () => {
    const payload = await getSourcePayload("esankhyiki");

    expect(payload).toMatchObject({
      accessStatus: "catalogue_only",
      apiAccess: "unverified",
      datasets: [],
    });
  });
});
