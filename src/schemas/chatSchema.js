const { Schema, model, models } = require("mongoose");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

// Per-user /chat + @Saku conversation memory. One document per Discord user, holding a rolling
// window of recent turns, each marked when it was private. Expires 30 days after the last message (TTL on updatedAt).
const chatSchema = new Schema(
  {
    _id: {
      // Discord user ID
      type: String,
      required: true,
    },
    messages: [
      {
        _id: false,
        role: { type: String }, // "user" | "assistant" (older turns say "model")
        text: { type: String },
        // Set on turns from private /chat (and so on any turn that used a bee-only lookup). Public
        // replies are built without them. Turns stored before this existed have no mark: public.
        private: { type: Boolean },
      },
    ],
    summary: {
      // The old fold of turns past the window. No longer written or read: notes replaced it
      // (decision 61), and scripts/summariesToNotes.js turns what is left into notes and clears it.
      type: String,
      default: "",
    },
    privateSummary: {
      // The same, from private turns; its notes become private notes
      type: String,
      default: "",
    },
    facts: {
      // Numbers that appeared in tool results on recent turns, so a follow-up repeating a figure
      // Saku already looked up isn't treated as invented. Tool results are never stored anywhere
      // else, and the model answers from conversation memory rather than re-running the lookup.
      // Tool-sourced ONLY: numbers out of Saku's own replies must never land here, or a single
      // fabrication would launder itself into permanent evidence.
      type: [String],
      default: [],
    },
    privateFacts: {
      // The same, from private turns: only private turns may count them as already checked
      type: [String],
      default: [],
    },
    updatedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { versionKey: false }
);

chatSchema.index({ updatedAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 30 });

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

const name = "saku_chats";
module.exports = models[name] || model(name, chatSchema, name);
