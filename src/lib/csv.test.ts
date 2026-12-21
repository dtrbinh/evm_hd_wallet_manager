import { describe, expect, it } from "vitest";
import { toCsv } from "./csv";

describe("toCsv", () => {
  it("writes a header from the keys and one line per row", () => {
    expect(toCsv([{ a: 1, b: "x" }, { a: 2, b: "y" }])).toBe("a,b\r\n1,x\r\n2,y");
  });
  it("quotes commas, quotes and newlines (RFC 4180)", () => {
    expect(toCsv([{ a: 'he said "hi", ok', b: "l1\nl2" }])).toBe('a,b\r\n"he said ""hi"", ok","l1\nl2"');
  });
  it("neutralises spreadsheet formulas in text cells", () => {
    const out = toCsv([{ a: "=SUM(A1)", b: "+1", c: "-2", d: "@x", e: "\tcmd" }]);
    expect(out.split("\r\n")[1]).toBe("'=SUM(A1),'+1,'-2,'@x,'\tcmd");
  });
  it("leaves real numbers alone, including negatives", () => {
    expect(toCsv([{ a: -5, b: 0.5 }]).split("\r\n")[1]).toBe("-5,0.5");
  });
  it("uses the union of keys and blanks missing cells", () => {
    expect(toCsv([{ a: 1 }, { b: 2 }])).toBe("a,b\r\n1,\r\n,2");
  });
  it("returns an empty string for no rows", () => {
    expect(toCsv([])).toBe("");
  });
});
