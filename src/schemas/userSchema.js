const { Schema, model, models } = require("mongoose");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

const userSchema = new Schema(
  {
    _id: {
      // Discord user ID
      type: String,
      required: true,
    },
    birthdayMonth: {
      // 1-12. Only the month is stored: birthdays are announced together on the 1st, so the exact
      // day was never used for anything and asking for it only invited a parsing bug.
      type: Number,
    },
    birthdayAnnouncedYear: {
      // Last year this person was included in a birthday announcement, so a restart during the
      // month can't post them twice.
      type: Number,
    },
    chatLogAcknowledged: {
      // Told that their /chat questions and Saku's answers are posted to the staff log, and agreed.
      // Set on the first /chat, so they are only asked once.
      type: Boolean,
      default: false,
    },
    level: {
      type: Number,
      required: true,
      default: 1,
    },
    exp: {
      type: Number,
      required: true,
      default: 0,
    }
  },
  { versionKey: false }
);

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

const name = "user";
module.exports = models[name] || model(name, userSchema, name);
