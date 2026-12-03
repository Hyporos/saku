const { normalizeName } = require("../src/domain/culvert/utils.js");
const { isValidCharacterName, canonicalName } = require("../src/domain/culvert/roster.js");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// The gate every roster write goes through. It used to be an ASCII-only pattern, which rejected Beár
// — a real level 291 character the rankings API answers for by that exact name — before the lookup
// that would have confirmed it ever ran. The failure looked like a typo on the member's side, so it
// went unreported for a while, which is why the charset is pinned down here rather than left to the
// next person to rediscover from a Discord screenshot.

let failures = 0;
const check = (name, ok, detail = "") => {
  console.log(`${ok ? "pass" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
};
const eq = (name, actual, expected) =>
  check(name, actual === expected, actual === expected ? "" : `got ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`);

// ⎯⎯ Names that are real and must be accepted ⎯⎯ //
check("plain ascii", isValidCharacterName("bear"));
check("mixed case", isValidCharacterName("AdelDruu"));
check("digits", isValidCharacterName("Bear2"));
check("two letters is the floor", isValidCharacterName("ab"));
check("thirteen letters is the ceiling", isValidCharacterName("abcdefghijklm"));
check("accented name, composed", isValidCharacterName("Beár"));

// The same name typed on a Mac or pasted out of a Discord nickname arrives decomposed: "a" plus a
// combining acute. That is two code points, and no letter class matches a combining mark, so the
// pattern has to see the composed form or a legitimate name fails on how it was typed.
check("accented name, decomposed", isValidCharacterName("Beár"));

// ⎯⎯ Names that must still be rejected ⎯⎯ //
check("one letter", !isValidCharacterName("a"));
check("fourteen letters", !isValidCharacterName("abcdefghijklmn"));
check("empty", !isValidCharacterName(""));
check("null", !isValidCharacterName(null));
check("undefined", !isValidCharacterName(undefined));
check("a space inside", !isValidCharacterName("bear cub"));
check("surrounding whitespace", !isValidCharacterName(" bear "));
check("markdown", !isValidCharacterName("**bear**"));
check("a mongo operator", !isValidCharacterName("$where"));
check("regex metacharacters", !isValidCharacterName("be.*r"));
check("an emoji", !isValidCharacterName("bear\u{1f43b}"));
check("a zero-width joiner", !isValidCharacterName("be‍ar"));
check("an underscore", !isValidCharacterName("be_ar"));
check("a hyphen", !isValidCharacterName("be-ar"));

// ⎯⎯ Canonicalisation ⎯⎯ //
// Nexon answers for the composed form and returns nothing at all for the decomposed one, so what gets
// sent to the rankings and written to the database has to be the composed form every time.
eq("decomposed input is composed", canonicalName("Beár"), "Beár");
eq("composed input is unchanged", canonicalName("Beár"), "Beár");
eq("ascii input is unchanged", canonicalName("bear"), "bear");
eq("null canonicalises to empty", canonicalName(null), "");
eq("composed length is what the user sees", canonicalName("Beár").length, 4);

// ⎯⎯ The fold this unblocks a collision in ⎯⎯ //
// normalizeName is deliberately lossy and strips accents, so two distinct real characters now fold to
// one key. Asserted rather than fixed: that key is characterMetaSchema's _id, and changing it is a
// migration, not a validation fix. This test is here so the collision is a known, named property.
eq("Beár and bear fold together", normalizeName("Beár"), normalizeName("bear"));

console.log(failures ? `\n${failures} FAILED` : "\nall passed");
process.exit(failures ? 1 : 0);
