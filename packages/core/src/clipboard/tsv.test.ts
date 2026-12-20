import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { parseTsv, serializeTsv } from "./tsv";

describe("parseTsv", () => {
  it("parses plain rows", () => {
    expect(parseTsv("a\tb\r\nc\td")).toEqual([
      ["a", "b"],
      ["c", "d"],
    ]);
  });

  it("accepts LF, CRLF and lone CR row endings", () => {
    expect(parseTsv("a\nb\r\nc\rd")).toEqual([["a"], ["b"], ["c"], ["d"]]);
  });

  it("ignores one trailing row break, as Excel always writes one", () => {
    expect(parseTsv("a\tb\r\n")).toEqual([["a", "b"]]);
  });

  it("keeps empty fields", () => {
    expect(parseTsv("\t\tc\n\t")).toEqual([
      ["", "", "c"],
      ["", ""],
    ]);
  });

  it("paste-embedded-newline: a quoted field with a line break is one cell", () => {
    expect(parseTsv('"line one\nline two"\tnext\r\nsecond row')).toEqual([
      ["line one\nline two", "next"],
      ["second row"],
    ]);
  });

  it("unescapes doubled quotes and keeps tabs inside quotes", () => {
    expect(parseTsv('"say ""hi"""\t"a\tb"')).toEqual([['say "hi"', "a\tb"]]);
  });

  it("treats a quote inside an unquoted field as a literal", () => {
    expect(parseTsv('5" screen\tok')).toEqual([['5" screen', "ok"]]);
  });

  it("keeps content after a closing quote rather than dropping it", () => {
    expect(parseTsv('"a"b\tc')).toEqual([["ab", "c"]]);
  });

  it("keeps whatever an unterminated quote collected", () => {
    expect(parseTsv('"never closed\tstill here')).toEqual([
      ["never closed\tstill here"],
    ]);
  });

  it("returns no rows for empty input", () => {
    expect(parseTsv("")).toEqual([]);
  });
});

describe("serializeTsv", () => {
  it("quotes only fields that need it", () => {
    expect(
      serializeTsv([["plain", "tab\there", 'quote"d', "multi\nline"]]),
    ).toBe('plain\t"tab\there"\t"quote""d"\t"multi\nline"');
  });

  it("separates rows with CRLF and adds no trailing break", () => {
    expect(serializeTsv([["a"], ["b"]])).toBe("a\r\nb");
  });
});

describe("TSV round trip", () => {
  const awkwardText = fc.string({
    unit: fc.constantFrom("a", "Z", " ", "\t", "\n", "\r", '"', "é", "😀"),
  });
  const table = fc
    .tuple(fc.integer({ min: 1, max: 6 }), fc.integer({ min: 1, max: 6 }))
    .chain(([rows, cols]) =>
      fc.array(fc.array(awkwardText, { minLength: cols, maxLength: cols }), {
        minLength: rows,
        maxLength: rows,
      }),
    );

  it("parse(serialize(x)) === x for any rectangular table", () => {
    fc.assert(
      fc.property(table, (rows) => {
        expect(parseTsv(serializeTsv(rows))).toEqual(rows);
      }),
      { numRuns: 1000 },
    );
  });
});
