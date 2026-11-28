// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// The Discord ids the webapp server checks, as literals. Same values as apps/bot/src/config/ids.js,
// which this deploy cannot import. They came from env before, and an unset BEE_ROLE_ID quietly
// turned every bee into a member.

export const ROLES = {
  BEE: "720001044746076181",
  FRIEND: "720006084252663868",
};

export const USERS = {
  OWNER: "631337640754675725",
};

export const isOwner = (userId) => userId === USERS.OWNER;
