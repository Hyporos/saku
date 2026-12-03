const { createPaginationRow, nextPage } = require("../src/lib/pagination.js");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// The paging row every board shares (/user leaderboard, /event leaderboard, /wos): its order, which
// buttons are live at each end, the greyed-out expired row, and where each button leads.
//
// Run: node tests/pagination.js

let failed = 0;
const check = (name, ok, detail = "") => {
  console.log(`${ok ? "pass" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failed++;
};

const buttons = (row) => row.toJSON().components.map((b) => ({ id: b.custom_id, off: Boolean(b.disabled), label: b.label }));
const ids = (row) => buttons(row).map((b) => b.id).join(",");
const off = (row) => buttons(row).filter((b) => b.off).map((b) => b.id).join(",");

check("first, previous, next, last", ids(createPaginationRow(2, 5)) === "first,previous,next,last", ids(createPaginationRow(2, 5)));
check("Go to Page sits in the middle", ids(createPaginationRow(2, 5, { pageButton: "goTo" })) === "first,previous,pageSelector,next,last");
check("page label reads N/M", buttons(createPaginationRow(2, 5, { pageButton: "label" }))[2].label === "2/5");
check("on page 1 only first and previous are off", off(createPaginationRow(1, 5)) === "first,previous", off(createPaginationRow(1, 5)));
check("on the last page only next and last are off", off(createPaginationRow(5, 5)) === "next,last", off(createPaginationRow(5, 5)));
check("Go to Page stays live, a page label does not", off(createPaginationRow(2, 5, { pageButton: "goTo" })) === "" && off(createPaginationRow(2, 5, { pageButton: "label" })) === "pageSelector");
check("an expired row is all off", off(createPaginationRow(2, 5, { pageButton: "goTo", disabled: true })) === "first,previous,pageSelector,next,last");

check("first goes to 1", nextPage("first", 4, 5) === 1);
check("previous stops at 1", nextPage("previous", 1, 5) === 1 && nextPage("previous", 3, 5) === 2);
check("next stops at the last page", nextPage("next", 5, 5) === 5 && nextPage("next", 3, 5) === 4);
check("last goes to the last page", nextPage("last", 2, 5) === 5);
check("anything else stays put", nextPage("jumpToMe", 3, 5) === 3);

console.log(failed ? `\n${failed} FAILED` : "\nall passed");
process.exit(failed ? 1 : 0);
