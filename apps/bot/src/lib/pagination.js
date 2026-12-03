const { ButtonBuilder, ButtonStyle, ActionRowBuilder } = require("discord.js");
const { EMOJIS } = require("../config/ids.js");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

// The paging row every board uses: first and last in grey, previous and next in blurple, as on
// /culvert rankings and /starboard top. `pageButton` puts a "N/M" button in the middle: "goTo" opens Go to
// Page, "label" only shows the page. `disabled` greys the whole row out once the panel has expired.
function createPaginationRow(currentPage, maxPage, { pageButton = null, disabled = false } = {}) {
  const atStart = disabled || currentPage <= 1;
  const atEnd = disabled || currentPage >= maxPage;

  const buttons = [
    new ButtonBuilder().setCustomId("first").setEmoji(EMOJIS.NAV.first).setStyle(ButtonStyle.Secondary).setDisabled(atStart),
    new ButtonBuilder().setCustomId("previous").setEmoji(EMOJIS.NAV.prev).setStyle(ButtonStyle.Primary).setDisabled(atStart),
    new ButtonBuilder().setCustomId("next").setEmoji(EMOJIS.NAV.next).setStyle(ButtonStyle.Primary).setDisabled(atEnd),
    new ButtonBuilder().setCustomId("last").setEmoji(EMOJIS.NAV.last).setStyle(ButtonStyle.Secondary).setDisabled(atEnd),
  ];
  if (pageButton) {
    buttons.splice(
      2,
      0,
      new ButtonBuilder()
        .setCustomId("pageSelector")
        .setLabel(`${currentPage}/${maxPage}`)
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(disabled || pageButton !== "goTo")
    );
  }
  return new ActionRowBuilder().addComponents(...buttons);
}

// The page a paging button leads to, clamped to the board.
function nextPage(customId, page, maxPage) {
  if (customId === "first") return 1;
  if (customId === "previous") return Math.max(1, page - 1);
  if (customId === "next") return Math.min(maxPage, page + 1);
  if (customId === "last") return maxPage;
  return page;
}

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

module.exports = { createPaginationRow, nextPage };
