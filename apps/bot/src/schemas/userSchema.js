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
      // This person has been told that their /chat questions and Saku's answers are posted to the
      // server log, and agreed to it. Set once, on the first /chat, so they are never asked again.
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
