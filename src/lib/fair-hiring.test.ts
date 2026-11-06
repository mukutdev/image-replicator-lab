import { describe, expect, it } from "vitest";
import { findFairHiringIssues, highlightParts } from "./fair-hiring";
import { sanitizePastedHtml } from "./rich-text";

describe("fair-hiring check", () => {
  it("flags Shomer Shabbos", () => expect(findFairHiringIssues("Bookkeeper", "Must be Shomer Shabbos.")).toEqual(["Shomer Shabbos"]));
  it("flags frum only, religion, gender and age", () => {
    const hits = findFairHiringIssues("Salesman wanted", "frum only, must be religious, girl or guy, under 30, young team").map((h) => h.toLowerCase());
    expect(hits).toEqual(expect.arrayContaining(["frum only", "must be religious", "salesman", "girl", "guy", "under 30", "young"]));
  });
  it("passes neutral wording", () => expect(findFairHiringIssues("Sales Associate", "Closed on Shabbos. Friendly team.")).toEqual([]));
  it("marks phrases", () => expect(highlightParts("a girl here", ["girl"])).toEqual([{ text: "a ", hit: false }, { text: "girl", hit: true }, { text: " here", hit: false }]));
});

describe("pasted HTML", () => {
  it("keeps only bold, italic, lists and paragraphs", () => {
    const word = `<!--[if gte mso 9]><xml>x</xml><![endif]--><style>p{}</style><div class="MsoNormal" style="font-family:Calibri;color:red"><b>Pay</b> <i>$28-32</i> <a href="http://x">link</a><img src="a.png"></div><table><tr><td>A</td><td>B</td></tr></table><ul><li><span style="font-size:20px">One</span></li></ul>`;
    const out = sanitizePastedHtml(word);
    expect(out).not.toMatch(/<(?!\/?(p|strong|em|ul|ol|li|br)\b)[a-z]/i);
    expect(out).not.toMatch(/style|class|href|src/);
    expect(out).toContain("<strong>Pay</strong>");
    expect(out).toContain("<em>$28-32</em>");
    expect(out).toContain("<li>One</li>");
    expect(out).toContain("link");
  });
});
