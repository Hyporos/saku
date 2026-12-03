const dayjs = require("dayjs");
const culvertSchema = require("../../schemas/culvertSchema.js");
const weekSchema = require("../../schemas/weekSchema.js");
const { nameMatch } = require("./utils.js");
const { log } = require("../../lib/log.js");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// Setting, moving and deleting a character's score for a week. Every writer goes through here: /scan
// and the webapp scanner, /culvert gpq, /character correct and the scores API. Each write also keeps a
// finalized week's saved copy true (see "Finalized weeks" below).
//
// Each of them used to read the character, decide "add" or "replace" from what it saw, then write. Two
// writes that both read "no score yet" (two screenshots showing the same row, sent at once by the
// webapp) both added one, and $addToSet never caught it because every score gets its own _id. So the
// decision is made by the database instead: the push only matches a character with no score for that
// week, and the set only matches one that has it. Whichever order they run in, and however many run
// at once, a week ends with one entry holding the last value written.

/**
 * The two updates that set one week's score, in the shape bulkWrite takes.
 *
 * @param {string} name - The character's stored name, exactly as cased.
 * @param {string} week - The week's Wednesday, YYYY-MM-DD.
 * @param {number} score
 * @param {string} [ownerId] - The owner's Discord id, to narrow the write to their document.
 * @returns {{push: Object, set: Object}}
 */
function weekScoreOps(name, week, score, ownerId) {
  const owner = ownerId ? { _id: String(ownerId) } : {};
  return {
    push: {
      filter: { ...owner, characters: { $elemMatch: { name, "scores.date": { $ne: week } } } },
      update: { $push: { "characters.$[c].scores": { date: week, score } } },
      arrayFilters: [{ "c.name": name }],
    },
    set: {
      filter: { ...owner, characters: { $elemMatch: { name, "scores.date": week } } },
      update: { $set: { "characters.$[c].scores.$[s].score": score } },
      arrayFilters: [{ "c.name": name }, { "s.date": week }],
    },
  };
}

// ⎯⎯ Finalized weeks ⎯⎯ //

// A finalized week is read from its saved copy (/weekly, the rankings' week views, the guild median),
// so a score written after finalize has to reach that copy too, or it never shows. The copy stays the
// source for a finalized week (decision 5): only the one character's entry changes, nobody who left is
// dropped, and an open week has no copy to touch.
//
// The score is written first and the copy second. If the second write fails, the score stays saved,
// the error is logged, the writer's action log line says the week was not brought in step, and saving
// the same score again brings it in step.

const sameName = (a, b) => String(a ?? "").toLowerCase() === String(b ?? "").toLowerCase();

/**
 * What a saved week copy becomes after some score changes. Pure.
 *
 * Counts follow finalize's own rules: any entry, a zero included, is a submitted score. Removing an
 * entry leaves the total alone (the character now reads as missed). Adding one for a character who
 * joined after the week puts them in the total, since finalize left them out of it; anyone else was
 * already counted as missed.
 *
 * @param {{week: string, scores?: Array<{name: string, score: number}>, submitted?: number, total?: number}} record
 * @param {Array<{name: string, score: number|null, memberSince?: string}>} changes - score null removes.
 * @returns {{changed: boolean, scores: Array, submitted: number, total: number}}
 */
function planSnapshotChange(record, changes) {
  const scores = (record.scores ?? []).map((entry) => ({ name: entry.name, score: entry.score }));
  let submitted = record.submitted ?? scores.length;
  let total = record.total ?? submitted;
  let changed = false;

  for (const { name, score, memberSince } of changes ?? []) {
    const at = scores.findIndex((entry) => sameName(entry.name, name));
    if (score === null || score === undefined) {
      if (at === -1) continue;
      scores.splice(at, 1);
      submitted--;
      changed = true;
    } else if (at !== -1) {
      if (scores[at].score === score) continue;
      scores[at].score = score;
      changed = true;
    } else {
      scores.push({ name, score });
      submitted++;
      if (memberSince && dayjs(memberSince).isAfter(record.week)) total++;
      changed = true;
    }
  }

  submitted = Math.max(0, submitted);
  total = Math.max(total, submitted);
  scores.sort((a, b) => b.score - a.score);
  return { changed, scores, submitted, total };
}

// How many times a copy edited by two writers at once is read again before giving up.
const SNAPSHOT_ATTEMPTS = 3;

/**
 * Bring a finalized week's saved copy in step with score changes. Does nothing for an open week.
 *
 * Written only if the copy is still what was read, so two writers at once can't undo each other; the
 * loser reads again.
 *
 * @param {string} week
 * @param {Array<{name: string, score: number|null}>} changes - Whose entries to bring in step; each
 *   takes the score the roster holds now.
 * @returns {Promise<{week: string, changed: boolean}>}
 */
async function syncWeekSnapshot(week, changes) {
  if (!changes?.length) return { week, changed: false };

  for (let attempt = 0; attempt < SNAPSHOT_ATTEMPTS; attempt++) {
    const record = await weekSchema.findOne({ week, finalized: true }, { week: 1, scores: 1, submitted: 1, total: 1 }).lean();
    if (!record) return { week, changed: false };

    // Each change takes the score the roster holds now, not the value its writer sent: two writers on
    // the same character can finish their roster writes in one order and their copy writes in the
    // other, and the copy would then keep the loser. A name the roster no longer has leaves the copy
    // alone (decision 5).
    const docs = await culvertSchema
      .find(
        { "characters.name": { $in: changes.map((c) => nameMatch(c.name)) } },
        { "characters.name": 1, "characters.memberSince": 1, "characters.scores": 1 }
      )
      .lean();
    const roster = new Map();
    for (const character of docs.flatMap((doc) => doc.characters ?? [])) roster.set(String(character.name).toLowerCase(), character);
    const withJoin = [];
    for (const c of changes) {
      const character = roster.get(String(c.name).toLowerCase());
      if (!character) continue;
      const entry = (character.scores ?? []).find((s) => s.date === week);
      withJoin.push({ name: c.name, score: entry ? Number(entry.score) : null, memberSince: c.memberSince ?? character.memberSince });
    }

    const plan = planSnapshotChange(record, withJoin);
    if (!plan.changed) return { week, changed: false };

    const written = await weekSchema.updateOne(
      { _id: record._id, submitted: record.submitted, total: record.total, scores: record.scores ?? [] },
      { $set: { scores: plan.scores, submitted: plan.submitted, total: plan.total } }
    );
    if (written.matchedCount > 0) return { week, changed: true };
  }
  throw new Error(`week ${week} kept changing while its saved copy was being updated`);
}

/**
 * syncWeekSnapshot that never throws: the score it follows is already saved, so a failure is reported
 * rather than turning the whole write into an error.
 *
 * @returns {Promise<{week: string, changed: boolean, failed?: boolean}>}
 */
async function followSnapshot(week, changes) {
  try {
    return await syncWeekSnapshot(week, changes);
  } catch (error) {
    log.error("CULVERT", `Finalized week ${week} was not updated`, error?.message ?? error);
    return { week, changed: false, failed: true };
  }
}

/**
 * The words a writer adds to its action log line, or "" when no finalized week was touched.
 *
 * @param {...{week: string, changed: boolean, failed?: boolean}} results
 * @returns {string}
 */
function snapshotNote(...results) {
  return results
    .filter((r) => r?.changed || r?.failed)
    .map((r) => (r.failed ? ` | Finalized week ${r.week} NOT updated, save the score again` : ` | Finalized week ${r.week} updated`))
    .join("");
}

// ⎯⎯ Writers ⎯⎯ //

/**
 * Set one character's score for one week.
 *
 * @returns {Promise<{created: boolean, found: boolean, snapshot: Object}>} - created when the week had
 *   no score before; found is false when no character by that name exists; snapshot as followSnapshot.
 */
async function setWeekScore(name, week, score, ownerId) {
  const { push, set } = weekScoreOps(name, week, score, ownerId);
  const added = await culvertSchema.updateOne(push.filter, push.update, { arrayFilters: push.arrayFilters });
  if (added.matchedCount > 0) return { created: true, found: true, snapshot: await followSnapshot(week, [{ name, score }]) };
  const changed = await culvertSchema.updateOne(set.filter, set.update, { arrayFilters: set.arrayFilters });
  const found = changed.matchedCount > 0;
  return { created: false, found, snapshot: found ? await followSnapshot(week, [{ name, score }]) : { week, changed: false } };
}

/**
 * Change a score a character already has for a week. Never adds one.
 *
 * @returns {Promise<{found: boolean, snapshot: Object}>}
 */
async function replaceWeekScore(name, week, score) {
  const { set } = weekScoreOps(name, week, score);
  const changed = await culvertSchema.updateOne(set.filter, set.update, { arrayFilters: set.arrayFilters });
  const found = changed.matchedCount > 0;
  return { found, snapshot: found ? await followSnapshot(week, [{ name, score }]) : { week, changed: false } };
}

/**
 * Delete a character's score for a week.
 *
 * @param {string} name - The stored name, exactly as cased.
 * @returns {Promise<{snapshot: Object}>}
 */
async function deleteWeekScore(name, week) {
  await culvertSchema.updateOne({ "characters.name": name }, { $pull: { "characters.$.scores": { date: week } } });
  return { snapshot: await followSnapshot(week, [{ name, score: null }]) };
}

/**
 * Change a score found by its id: its value, its week, or both. Moving it to another week takes it
 * out of the old week's copy and puts it in the new one's.
 *
 * @param {Object} scoreId
 * @param {{name: string, date: string, score: number}} current - The character's name and the score as it is now.
 * @param {{score?: number, date?: string}} next
 * @returns {Promise<{snapshots: Object[]}>}
 */
async function updateScoreById(scoreId, current, next) {
  const setFields = {};
  if (next.score !== undefined) setFields["characters.$[].scores.$[s].score"] = next.score;
  if (next.date !== undefined) setFields["characters.$[].scores.$[s].date"] = next.date;
  await culvertSchema.updateOne({ "characters.scores._id": scoreId }, { $set: setFields }, { arrayFilters: [{ "s._id": scoreId }] });

  const score = next.score ?? current.score;
  const date = next.date ?? current.date;
  if (date === current.date) return { snapshots: [await followSnapshot(date, [{ name: current.name, score }])] };
  return {
    snapshots: [
      await followSnapshot(current.date, [{ name: current.name, score: null }]),
      await followSnapshot(date, [{ name: current.name, score }]),
    ],
  };
}

/**
 * Delete a score found by its id.
 *
 * @param {{name: string, date: string}} [current] - Whose score it was, when known; without it no
 *   saved copy can be matched.
 * @returns {Promise<{snapshot: Object}>}
 */
async function deleteScoreById(scoreId, current) {
  await culvertSchema.updateOne(
    { "characters.scores._id": scoreId },
    { $pull: { "characters.$[c].scores": { _id: scoreId } } },
    { arrayFilters: [{ "c.scores._id": scoreId }] }
  );
  if (!current?.name || !current?.date) return { snapshot: { week: "", changed: false } };
  return { snapshot: await followSnapshot(current.date, [{ name: current.name, score: null }]) };
}

/**
 * Set many scores for one week in a single round trip, as a scan does, then bring the week's saved
 * copy in step once for the whole batch.
 *
 * The push and the set of each score are both sent. After a push the set writes the same value again,
 * and with no push the set is the write, so the result is right in any order the server runs them.
 *
 * @param {Array<{name: string, score: number, discordId?: string}>} entries - resolveScan's saves.
 * @param {string} week
 * @returns {Promise<{snapshot: Object}>}
 */
async function setWeekScores(entries, week) {
  const list = entries ?? [];
  const ops = list.flatMap(({ name, score, discordId }) => {
    const { push, set } = weekScoreOps(name, week, score, discordId);
    return [{ updateOne: push }, { updateOne: set }];
  });
  if (ops.length === 0) return { snapshot: { week, changed: false } };
  await culvertSchema.bulkWrite(ops, { ordered: false });
  return { snapshot: await followSnapshot(week, list.map(({ name, score }) => ({ name, score }))) };
}

module.exports = {
  weekScoreOps,
  planSnapshotChange,
  syncWeekSnapshot,
  snapshotNote,
  setWeekScore,
  replaceWeekScore,
  deleteWeekScore,
  updateScoreById,
  deleteScoreById,
  setWeekScores,
};
