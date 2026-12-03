const { Schema, model, models } = require("mongoose");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

// One short thing a member told Saku about themselves, written after a chat (features/chat/notes.js).
// Deleted NOTE_TTL_DAYS after the member's last chat: every chat moves touchedAt on all their notes.
const NOTE_TTL_DAYS = 180;

const noteSchema = new Schema(
  {
    userId: { type: String, required: true, index: true },
    text: { type: String, required: true, maxlength: 140 },
    topic: { type: String, default: "" },
    keywords: { type: [String], default: [] },
    // who (who they are), play (what they play), style (how they like to be talked to), likes,
    // plans (plans and goals), events (things that happened)
    kind: { type: String, enum: ["who", "play", "style", "likes", "plans", "events"], required: true },
    // Written from a private /chat or a turn that used a bee-only lookup: only private /chat sees it
    private: { type: Boolean, default: false },
    createdAt: { type: Date, default: Date.now },
    confirmedAt: { type: Date, default: Date.now },
    touchedAt: { type: Date, default: Date.now },
  },
  { versionKey: false }
);

noteSchema.index({ touchedAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * NOTE_TTL_DAYS });

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

const name = "saku_notes";
module.exports = models[name] || model(name, noteSchema, name);
