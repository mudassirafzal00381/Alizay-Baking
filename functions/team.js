// The bakery's own accounts: who may do what, two-step login, and messages to the owners when
// somebody gets access or logs in on a new device. The lines in `securityEvents` can only be
// written here; the owner sees them in Settings > Security.
const { fingerprint } = require('./limits');

const OWNER_ROLES = ['owner', 'admin'];

// The same rule as src/context/access.js and firestore.rules
const getRole = (profile) => {
  if (!profile || profile.isBlocked) return null;
  const role = typeof profile.role === 'string' ? profile.role.trim().toLowerCase() : '';
  if (OWNER_ROLES.includes(role)) return 'owner';
  return role === 'staff' ? 'staff' : null;
};
// With two-step login switched on, a password alone gives no role. `config` is security/config.
const roleOfLogin = (profile, token, config) => {
  const role = getRole(profile);
  return role && config?.twoStep === true && !token?.firebase?.sign_in_second_factor ? null : role;
};

// `db` and `auth` come from firebase-admin; `HttpsError` from firebase-functions
const createTeamApi = ({ db, auth, FieldValue, HttpsError }) => {
  const refuse = (code, message) => { throw new HttpsError(code, message); };
  const profileOf = async (uid) => (await db.collection('users').doc(uid).get()).data();
  const nameOf = (profile, uid) => String(profile?.name || profile?.email || uid).slice(0, 100);

  // A message on the phone of every owner who has the app, and in the admin panel
  const tellOwners = async (id, { type, title }, text) => {
    const lists = await Promise.all(OWNER_ROLES.map(async (role) => (await db.collection('users').where('role', '==', role).get()).docs));
    await Promise.all(lists.flat().map((owner) => db.collection('notifications').doc(`${id}_${owner.id}`).set({
      userId: owner.id, title, body: text, type, isRead: false, createdAt: FieldValue.serverTimestamp(),
    })));
  };
  // The same, with a line that stays in Settings > Security
  const writeEvent = async (id, event, text) => {
    await db.collection('securityEvents').doc(id).set({ ...event, text, at: FieldValue.serverTimestamp() });
    await tellOwners(`security_${id}`, { type: 'security', title: 'Security: please check' }, text);
  };

  // Runs after every change of an account. `id` is the same when Firebase runs it twice.
  const watchAccess = async (id, uid, before, after) => {
    const was = getRole(before) || 'customer';
    const is = getRole(after) || 'customer';
    if (was === is) return false;
    const signed = after?.accessChangedAt && String(after.accessChangedAt.toMillis?.()) !== String(before?.accessChangedAt?.toMillis?.());
    const by = signed ? after.accessChangedBy : '';
    const byName = by ? nameOf(await profileOf(by), by) : '';
    // A login on somebody's phone would otherwise stay valid
    if (is === 'customer') await auth.revokeRefreshTokens(uid).catch((error) => console.error('Logins were not ended:', error));
    const what = { owner: 'is now an Owner', staff: 'is now Staff', customer: 'has no access to the admin panel any more' }[is];
    await writeEvent(id, { type: 'access', uid, from: was, to: is, by, byName },
      `${nameOf(after || before, uid)} ${what}. ${byName ? `Changed by ${byName}.` : 'This was not changed in the admin panel.'}`);
    return true;
  };

  // The admin panel calls this after every login. `device` is a random text kept in that browser.
  const reportLogin = async (data, context) => {
    if (!context.auth) refuse('unauthenticated', 'Please log in first.');
    const { uid, token = {} } = context.auth;
    if (typeof data?.device !== 'string' || !/^[\w-]{16,64}$/.test(data.device)) refuse('invalid-argument', 'This login could not be read.');
    const profile = await profileOf(uid);
    if (!getRole(profile)) refuse('permission-denied', 'Only for the bakery team.');
    const browser = typeof data.browser === 'string' ? data.browser.replace(/[^\w ,.()-]/g, '').slice(0, 60) : '';
    const ref = db.collection('teamDevices').doc(await fingerprint(`${uid} ${data.device}`));
    const known = (await ref.get()).exists;
    await ref.set({ uid, browser, lastLogin: FieldValue.serverTimestamp() });
    if (!known) {
      const twoStep = Boolean(token.firebase?.sign_in_second_factor);
      await writeEvent(ref.id.slice(0, 20), { type: 'login', uid, browser, twoStep },
        `${nameOf(profile, uid)} logged in on a new device${browser ? ` (${browser})` : ''}. If nobody of you did this, block the account.`);
    }
    return { known };
  };

  // Somebody of the team has lost the phone with the codes
  const resetTwoStep = async (data, context) => {
    if (!context.auth) refuse('unauthenticated', 'Please log in first.');
    const { uid, token } = context.auth;
    if (typeof data?.uid !== 'string' || !data.uid || data.uid.includes('/')) refuse('invalid-argument', 'Please choose an account.');
    const [profile, config] = await Promise.all([profileOf(uid), db.collection('security').doc('config').get()]);
    if (roleOfLogin(profile, token, config.data()) !== 'owner') refuse('permission-denied', 'Only the owner can do this.');
    if (data.uid === uid) refuse('failed-precondition', 'Another owner has to do this for you.');
    const other = await profileOf(data.uid);
    await auth.updateUser(data.uid, { multiFactor: { enrolledFactors: null } });
    await auth.revokeRefreshTokens(data.uid);
    await writeEvent(db.collection('securityEvents').doc().id, { type: 'reset', uid: data.uid, by: uid, byName: nameOf(profile, uid) },
      `Two-step login of ${nameOf(other, data.uid)} was reset by ${nameOf(profile, uid)}.`);
    return { done: true };
  };

  return { reportLogin, resetTwoStep, tellOwners, watchAccess, writeEvent };
};

module.exports = { createTeamApi, getRole, roleOfLogin };
