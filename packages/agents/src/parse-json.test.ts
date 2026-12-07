import { describe, expect, it } from "vitest";
import { parseJsonLoose } from "./parse-json";

describe("parseJsonLoose", () => {
  const value = { content: "## Install\n\n```bash\nnpx skills add x\n```\n" };
  const json = JSON.stringify(value);
  it("keeps code blocks inside JSON strings", () => expect(parseJsonLoose(json)).toEqual(value));
  it("reads a ```json fence that holds code blocks", () => expect(parseJsonLoose("```json\n" + json + "\n```")).toEqual(value));
  it("reads JSON with words around it", () => expect(parseJsonLoose("Here it is:\n" + json + "\nDone.")).toEqual(value));
  it("still reads an unclosed fence", () => expect(parseJsonLoose('```json\n{"a":1}')).toEqual({ a: 1 }));
});
