// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// An in-memory stand-in for a mongoose model, for tests that only need its shape. It covers the calls
// the bot makes by id and nothing more, so a test that reaches past it fails loudly rather than
// quietly passing against something the real database would do differently.
//
// inject(path, model) puts it in require's cache before the code under test loads the real schema.

const clone = (doc) => (doc ? structuredClone(doc) : null);

// Thenable like a mongoose query, with .lean() and .catch().
const query = (fn) => {
  const q = {
    lean: () => q,
    then: (resolve, reject) => Promise.resolve().then(fn).then(resolve, reject),
    catch: (reject) => q.then(undefined, reject),
  };
  return q;
};

// The aggregation expressions the update pipelines use.
function evaluate(expr, doc) {
  if (typeof expr === "string" && expr.startsWith("$")) return doc[expr.slice(1)];
  if (Array.isArray(expr) || expr === null || typeof expr !== "object") return expr;
  const [op, args] = Object.entries(expr)[0];
  const values = args.map((a) => evaluate(a, doc));
  if (op === "$max") return Math.max(...values);
  if (op === "$subtract") return values[0] - values[1];
  throw new Error(`fakeModel: unsupported expression ${op}`);
}

function applyUpdate(doc, update, inserting) {
  if (Array.isArray(update)) {
    for (const stage of update) {
      for (const [key, expr] of Object.entries(stage.$set ?? {})) doc[key] = evaluate(expr, doc);
    }
    return;
  }
  for (const [op, fields] of Object.entries(update)) {
    for (const [key, value] of Object.entries(fields)) {
      if (op === "$set") doc[key] = value;
      else if (op === "$inc") doc[key] = (doc[key] ?? 0) + value;
      else if (op === "$max") doc[key] = doc[key] === undefined ? value : Math.max(doc[key], value);
      else if (op === "$setOnInsert") { if (inserting) doc[key] = value; }
      else throw new Error(`fakeModel: unsupported operator ${op}`);
    }
  }
}

function fakeModel() {
  const rows = new Map();
  return {
    rows,
    findById: (id) => query(() => clone(rows.get(id))),
    find: () => query(() => [...rows.values()].map(clone)),
    findByIdAndDelete: (id) => query(() => {
      const doc = rows.get(id);
      rows.delete(id);
      return clone(doc);
    }),
    findByIdAndUpdate: (id, update, { upsert = false, new: returnNew = false } = {}) => query(() => {
      const before = rows.get(id);
      if (!before && !upsert) return null;
      const doc = before ? { ...before } : { _id: id };
      applyUpdate(doc, update, !before);
      rows.set(id, doc);
      return clone(returnNew ? doc : before);
    }),
  };
}

function inject(modulePath, model) {
  const resolved = require.resolve(modulePath);
  require.cache[resolved] = { id: resolved, filename: resolved, loaded: true, exports: model };
  return model;
}

module.exports = { fakeModel, inject };
