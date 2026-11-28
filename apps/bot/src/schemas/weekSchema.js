const { Schema, model, models } = require("mongoose");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

const weekSchema = new Schema(
  {
    week: {
      // ISO date string: the Wednesday before the Thursday reset that opens the week (YYYY-MM-DD)
      type: String,
      required: true,
      unique: true,
    },
    finalized: {
      type: Boolean,
      default: false,
    },
    override: {
      // Whether override was used to skip missing-score validation
      type: Boolean,
      default: false,
    },
    submitted: {
      type: Number,
      default: 0,
    },
    total: {
      type: Number,
      default: 0,
    },
    scores: [
      {
        _id: false,
        name: { type: String },
        score: { type: Number },
      },
    ],
    finalizedAt: {
      // Timestamp when finalize was completed
      type: Date,
      default: null,
    },
  },
  { versionKey: false }
);

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

const name = "weeks";
module.exports = models[name] || model(name, weekSchema, name);
