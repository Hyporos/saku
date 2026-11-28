const { EmbedBuilder } = require("discord.js");
const User = require("../schemas/userSchema.js");
const Culvert = require("../schemas/culvertSchema.js");
const cron = require("cron");
const dayjs = require("dayjs");
const utc = require("dayjs/plugin/utc");
const timezone = require("dayjs/plugin/timezone");
const customParseFormat = require("dayjs/plugin/customParseFormat");
const { CHANNELS, GUILD_ID } = require("../config/ids.js");
const { BIRTHDAY_TZ } = require("../domain/birthdays.js");
dayjs.extend(utc);
dayjs.extend(timezone);
dayjs.extend(customParseFormat);

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

// General, alongside the anniversary announcements — a birthday is for the guild to see, not
// something buried in the bees' reminder channel.
const BIRTHDAY_CHANNEL_ID = CHANNELS.SAKU;

// Everyone born this month who hasn't been wished yet, together in one message. Runs every midnight
// Pacific rather than only on the 1st, so it doubles as the catch-up: the 1st is when the bulk of a
// month goes out, and any later run picks up whoever the 1st couldn't. That covers a bot that was
// down at midnight, and anyone who saves their birthday partway through their own month.
// birthdayAnnouncedYear is what stops a month being announced twice, so a daily pass costs nothing
// once everyone born this month has been named.
const announceBirthdays = async (client) => {
  try {
    const now = dayjs().tz(BIRTHDAY_TZ);
    const month = now.month() + 1;
    const year = now.year();

    // $ne already matches documents where the field is missing or null, so no $or is needed.
    const users = await User.find({ birthdayMonth: month, birthdayAnnouncedYear: { $ne: year } }, { _id: 1 }).lean();
    if (!users.length) return;

    const channel = client.channels.cache.get(BIRTHDAY_CHANNEL_ID);
    if (!channel) return console.error("Error - Birthday message channel not found");

    const guild = channel.guild;
    // Anyone who has left is skipped rather than mentioned as a stale ping.
    const present = users.filter((u) => guild?.members?.cache?.has(u._id));
    if (!present.length) return;

    // "A" · "A and B" · "A, B, and C"
    const names = present.map((u) => `<@${u._id}>`);
    const mentions = names.length <= 2 ? names.join(" and ") : `${names.slice(0, -1).join(", ")}, and ${names.at(-1)}`;

    const embed = new EmbedBuilder()
      .setColor(0xffc3c5)
      .setThumbnail("https://cdn.discordapp.com/emojis/1072880580187930735.png?size=64")
      .setTitle("It's a special month!")
      .setDescription(`Everybody wish ${mentions} a happy birthday this month!`)
      .setFooter({
        text: "Set your own birthday with /birthday set",
        iconURL: "https://cdn.discordapp.com/attachments/1147319860481765500/1149549510066978826/Saku.png",
      });

    await channel.send({ embeds: [embed] });
    await User.updateMany({ _id: { $in: present.map((u) => u._id) } }, { $set: { birthdayAnnouncedYear: year } });
    console.log(`Saku birthdays: announced ${present.length} for ${now.format("MMMM YYYY")}`);
  } catch (error) {
    console.error("Error - Could not announce birthdays:", error);
  }
};

/**
 * Starts the birthday announcer: midnight Pacific, every day.
 *
 * The daily schedule IS the catch-up. The query only ever matches people whose birthday month is the
 * month it is right now and who haven't been wished this year, so on the 1st it names everyone and on
 * the 2nd through the 31st it names only whoever the 1st missed. Nothing fires at all once the month
 * is fully announced. It also self-limits at the month boundary: someone who saves their birthday on
 * the last day of their own month is not matched by the next run, because by then the month has
 * changed, so they are wished the following year instead of a day late into the wrong month.
 *
 * The old version built one cron job per person from their own timezone, but converted only the hour
 * and kept the calendar day, so anyone whose midnight fell on a different date in the host's timezone
 * was announced a day out. It also baked the offset in at boot (so it drifted at the next DST change),
 * only built jobs at startup (so a birthday saved later never fired), and had the owner's ID hardcoded
 * into the message, meaning every birthday announced the same person.
 *
 * One job in a named timezone has none of that: cron resolves the zone itself, so the DST shift is
 * handled, and nothing is precomputed per person.
 */
const setBirthdays = (client) => new cron.CronJob("0 0 * * *", () => announceBirthdays(client), null, true, BIRTHDAY_TZ);

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

const ANNIVERSARY_CHANNEL_ID = CHANNELS.SAKU;

// memberSince as a UTC date. Without customParseFormat, dayjs ignored the format and fell back to
// Date parsing in the host's own timezone, which lands on the previous day on any host east of UTC.
const parseMemberSince = (memberSince) => dayjs.utc(memberSince, "MMM DD, YYYY");

/**
 * Schedules a daily midnight UTC job that announces server join anniversaries.
 *
 * @param {Object} client - The Discord.js client.
 * @returns {Object} The running CronJob.
 */
const setAnniversaries = (client) =>
  new cron.CronJob(
    "0 0 * * *",
    async () => {
      try {
        const guild = client.guilds.cache.get(GUILD_ID);
        if (!guild) {
          console.error("Error - Guild not found for anniversary check");
          return;
        }

        await guild.members.fetch();

        const today = dayjs.utc();
        const culvertUsers = await Culvert.find({});

        const celebrants = culvertUsers
          .flatMap((doc) => {
            if (!doc.characters.length) return [];

            // Use the earliest memberSince across all characters
            const earliest = doc.characters.reduce((min, char) => {
              const date = parseMemberSince(char.memberSince);
              return date.isBefore(min) ? date : min;
            }, parseMemberSince(doc.characters[0].memberSince));

            const isAnniversary =
              earliest.month() === today.month() &&
              earliest.date() === today.date() &&
              earliest.year() < today.year();

            if (!isAnniversary) return [];

            const member = guild.members.cache.get(doc._id);
            if (!member) return [];

            return [{ member, years: today.year() - earliest.year() }];
          })
          .sort((a, b) => b.years - a.years);

        if (!celebrants.length) return;

        const channel = client.channels.cache.get(ANNIVERSARY_CHANNEL_ID);
        if (!channel) {
          console.error("Error - Anniversary channel not found");
          return;
        }

        const description = celebrants
          .map(
            ({ member, years }) =>
              `${member.user} - **${years}** year${years !== 1 ? "s" : ""} in the guild!`
          )
          .join("\n");

        const embed = new EmbedBuilder()
          .setColor(0xffc3c5)
          .setTitle("Happy Anniversary!")
          .setDescription(description)
          .setFooter({
            text: "Thank you for being a part of Saku!",
            iconURL:
              "https://cdn.discordapp.com/attachments/1147319860481765500/1149549510066978826/Saku.png",
          });

        await channel.send({ embeds: [embed] });
      } catch (error) {
        console.error("Error - Could not send anniversary announcements:", error);
      }
    },
    null,
    true,
    "UTC"
  );

// announceBirthdays is exported for the test suite: the schedule only fires on the 1st, so there is
// otherwise no way to exercise it without waiting for the calendar.
module.exports = { setBirthdays, announceBirthdays, setAnniversaries, parseMemberSince };
