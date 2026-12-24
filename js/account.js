/* ============================================================
   EAGLERCRAFT NEXUS: accounts (Firebase Auth + Firestore), loaded as a module.
   Nexus uses Feather Launcher's account system (Firebase project featherlauncher-30f99), so one account
   works in both launchers. Sign up / sign in with email and password, or with Google.

   Signed out, nothing changes: the name and skin stay in this browser.
   Signed in, every "eag.*" key (the username eag.name and the Locker skin eag.skin) is saved to the
   account (Firestore users/<uid>, the same document Feather uses) and comes back on any device
   that signs in to the same account.

   window.NX_ACCOUNT: {enabled, ready, user, signUp(email, pw), signIn(email, pw), google(), reset(email), signOut(), token()}.
   Every change fires "nexus:account" on window.
   ============================================================ */
const CFG = {
  apiKey: "AIzaSyADEYd26wKDZPGBy0tG_KyStpOYIokHWH8",
  authDomain: "featherlauncher-30f99.firebaseapp.com",
  projectId: "featherlauncher-30f99",
  appId: "1:514294551128:web:35f931fd64bcbe3684b02d"
};
const SDK = "https://www.gstatic.com/firebasejs/13.4.0/";
const PREFIX = "eag.";
const DIRTY = "eagsync.dirty", STAMP = "eagsync.stamp", UID = "eagsync.uid";
const ls = localStorage, raw = {set: Storage.prototype.setItem, del: Storage.prototype.removeItem};

const acct = window.NX_ACCOUNT = {enabled: true, ready: false, user: null};
const emit = () => window.dispatchEvent(new CustomEvent("nexus:account", {detail: acct}));
const fail = msg => { const e = new Error(msg); e.nice = true; return e; };
const WHY = {
  "auth/email-already-in-use": "There's already an account with that email. Sign in instead.",
  "auth/invalid-email": "That email doesn't look right.",
  "auth/weak-password": "Pick a password with at least 6 characters.",
  "auth/missing-password": "Type a password.",
  "auth/invalid-credential": "Wrong email or password.",
  "auth/wrong-password": "Wrong email or password.",
  "auth/user-not-found": "There's no account with that email. Create one instead.",
  "auth/too-many-requests": "Too many tries. Wait a minute and try again.",
  "auth/operation-not-allowed": "Email accounts aren't switched on yet. Use Continue with Google for now.",
  "auth/popup-blocked": "Your browser blocked the Google window. Allow pop-ups for this site and try again.",
  "auth/popup-closed-by-user": "The Google window was closed before you signed in.",
  "auth/cancelled-popup-request": "The Google window was closed before you signed in.",
  "auth/network-request-failed": "Couldn't reach the account server. Check your internet, or turn off your ad blocker for this site.",
  "auth/unauthorized-domain": "This website isn't allowed to use accounts yet.",
  "auth/user-disabled": "This account has been turned off."
};
const nice = e => fail(WHY[e && e.code] || ("Something went wrong" + (e && e.code ? " (" + e.code + ")" : "") + ". Try again."));
const notReady = () => Promise.reject(fail("Accounts couldn't load. If you use an ad blocker, turn it off for this site and reload."));
acct.signUp = acct.signIn = acct.google = acct.reset = acct.signOut = notReady;

start().catch(e => { console.warn("[account]", e); acct.ready = true; acct.error = true; emit(); });

async function start() {
  const [{initializeApp}, A] = await Promise.all(["app", "auth"].map(m => import(SDK + "firebase-" + m + ".js")));
  /* the default app name, so a sign-in is shared with Feather Launcher on the same address */
  const auth = A.getAuth(initializeApp(CFG));
  await A.setPersistence(auth, A.browserLocalPersistence).catch(() => {});

  /* settings sync through Firestore's REST address (smaller than the library, and ad blockers leave it alone) */
  const DOC = uid => `https://firestore.googleapis.com/v1/projects/${CFG.projectId}/databases/(default)/documents/users/${uid}`;
  async function api(method, uid, body, query) {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 12000);
    try {
      const r = await fetch(DOC(uid) + (query || ""), {method, signal: ctl.signal, headers: {"Authorization": "Bearer " + await auth.currentUser.getIdToken(), "Content-Type": "application/json"}, body: body && JSON.stringify(body)});
      if (r.status === 404) return null;
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    } finally { clearTimeout(t); }
  }
  const getCloud = async uid => { const d = await api("GET", uid); if (!d || !d.fields) return null;
    return {settings: d.fields.settings ? d.fields.settings.stringValue : "{}", updated: +(d.fields.updated && (d.fields.updated.integerValue || d.fields.updated.doubleValue) || 0), nexus: !!d.fields.nexus, email: d.fields.email ? d.fields.email.stringValue : ""}; };
  /* updateMask: only these fields change, so FeatherLauncher's "feather" mark on the same document stays */
  const putCloud = (uid, settings, updated) => api("PATCH", uid, {fields: {settings: {stringValue: settings}, updated: {integerValue: String(updated)}}}, "?updateMask.fieldPaths=settings&updateMask.fieldPaths=updated");

  /* What admin.html (here and in Feather) needs to know about an account, kept on users/<uid>, which only its owner and the admin can read:
     - nexus: when it was first used here (Feather saves its own, so an account used on both shows as one)
     - app: the launcher it was first used in, only when the account has no document yet
     - email: so the admin can tell accounts apart
     Only what's missing or changed is written. */
  const mark = (user, cloud) => {
    const f = {};
    if (!cloud || !cloud.nexus) f.nexus = {integerValue: String(Date.now())};
    if (!cloud) f.app = {stringValue: "nexus"};
    if (user.email && (!cloud || cloud.email !== user.email)) f.email = {stringValue: user.email};
    const q = Object.keys(f).map(k => "updateMask.fieldPaths=" + k).join("&");
    return q && api("PATCH", user.uid, {fields: f}, "?" + q).catch(e => console.warn("[account] marks", e));
  };

  const mine = k => typeof k === "string" && k.startsWith(PREFIX);
  const local = () => { const o = {}; for (let i = 0; i < ls.length; i++) { const k = ls.key(i); if (mine(k)) o[k] = ls.getItem(k); } return o; };
  /* any change to a name or skin in this tab is uploaded a moment later */
  Storage.prototype.setItem = function (k, v) { raw.set.call(this, k, v); if (this === ls && mine(k)) changed(); };
  Storage.prototype.removeItem = function (k) { raw.del.call(this, k); if (this === ls && mine(k)) changed(); };
  let timer = 0;
  function changed() { raw.set.call(ls, DIRTY, "1"); if (acct.user) { clearTimeout(timer); timer = setTimeout(push, 1500); } }
  async function push() {
    if (!auth.currentUser) return;
    const stamp = Date.now();
    try { await putCloud(auth.currentUser.uid, JSON.stringify(local()), stamp); raw.set.call(ls, STAMP, String(stamp)); raw.del.call(ls, DIRTY); }
    catch (e) { console.warn("[account] upload failed", e); }
  }
  function apply(settings) {
    let diff = false; const now = local();
    for (const k in now) if (!(k in settings)) { raw.del.call(ls, k); diff = true; }
    for (const k in settings) if (mine(k) && now[k] !== settings[k]) { raw.set.call(ls, k, settings[k]); diff = true; }
    return diff;
  }
  /* fresh: just signed in here, so the account's saved name and skin win over this browser's */
  async function sync(user, fresh) {
    const cloud = await getCloud(user.uid);
    mark(user, cloud);
    const other = ls.getItem(UID) !== user.uid;
    raw.set.call(ls, UID, user.uid);
    if (!cloud) return push();
    let s = {}; try { s = JSON.parse(cloud.settings || "{}"); } catch (e) {}
    /* an account that has never saved a name takes the one picked on this device. Everything else already on the
       account (a skin, Feather's settings) stays; this device only fills in what's missing. */
    if (fresh && !s["eag.name"] && ls.getItem("eag.name")) {
      const diff = apply(Object.assign(local(), s, {"eag.name": ls.getItem("eag.name")}));
      raw.set.call(ls, DIRTY, "1"); await push();
      if (diff) { location.reload(); return "reload"; }
      return;
    }
    if (ls.getItem(DIRTY) && !other && !fresh) return push();
    if (fresh || other || +cloud.updated > +(ls.getItem(STAMP) || 0)) {
      raw.set.call(ls, STAMP, String(cloud.updated || 0)); raw.del.call(ls, DIRTY);
      if (apply(s)) { location.reload(); return "reload"; }
    }
  }

  /* Which launcher an account was made in, for the counts on Feather's admin.html: signups/<uid> = {app, via, t},
     written once and never changed. Feather and Nexus share these accounts, so js/account.js in the featherlauncher repo has the same function.
     - made before Nexus had accounts: Feather
     - email and password: Nexus (Feather only has Google)
     - made by the sign-in that just happened here: this launcher
     - anything else can't be known, so nothing is written and the admin page counts it as "Not sure" */
  const APP = "nexus", NEXUS_START = Date.parse("2026-12-21T16:19:07Z"), MADE = "eagsync.made", MADE_IN = "eagsync.madein";
  async function recordSignup(user, justSignedIn) {
    if (ls.getItem(MADE) === user.uid) return;
    const made = Date.parse(user.metadata.creationTime), last = Date.parse(user.metadata.lastSignInTime);
    const via = user.providerData.some(p => p.providerId === "password") ? "email" : "google";
    /* remembered until it's saved, in case this first try fails */
    if (justSignedIn && !(last - made > 60000))   /* "not later", so a missing last sign-in time counts as new */
      raw.set.call(ls, MADE_IN, user.uid + " " + APP);
    const [who, where] = (ls.getItem(MADE_IN) || "").split(" ");
    const app = made < NEXUS_START ? "feather" : via === "email" ? "nexus" : who === user.uid ? where : "";
    if (!app) return;
    const url = `https://firestore.googleapis.com/v1/projects/${CFG.projectId}/databases/(default)/documents/signups`;
    const headers = {"Authorization": "Bearer " + await user.getIdToken(), "Content-Type": "application/json"};
    let r = await fetch(url + "/" + user.uid, {headers});
    if (r.status === 404) r = await fetch(url + "?documentId=" + user.uid, {method: "POST", headers, body: JSON.stringify({fields: {
      app: {stringValue: app}, via: {stringValue: via}, t: {timestampValue: new Date(made).toISOString()}}})});
    if (!r.ok && r.status !== 409) throw new Error("HTTP " + r.status);   /* 409: another tab just saved it */
    raw.set.call(ls, MADE, user.uid); raw.del.call(ls, MADE_IN);
  }

  let fresh = false;
  const google = () => { const p = new A.GoogleAuthProvider(); p.setCustomParameters({prompt: "select_account"}); return p; };
  acct.signUp = async (email, pw) => { fresh = true; try { await A.createUserWithEmailAndPassword(auth, email.trim(), pw); } catch (e) { fresh = false; throw nice(e); } };
  acct.signIn = async (email, pw) => { fresh = true; try { await A.signInWithEmailAndPassword(auth, email.trim(), pw); } catch (e) { fresh = false; throw nice(e); } };
  acct.google = async () => { fresh = true; try { await A.signInWithPopup(auth, google()); } catch (e) { fresh = false; throw nice(e); } };
  /* the signed-in user's Firebase token, for js/admin.js */
  acct.token = () => auth.currentUser ? auth.currentUser.getIdToken() : Promise.resolve(null);
  /* Has this account been used on FeatherLauncher? js/import.js asks, to offer "Moving over from FeatherLauncher?"
     only to those players. Yes when FeatherLauncher has marked the account (users/<uid>.feather, written by Feather's
     js/account.js whenever it's signed in), or when the account was made in Feather (signups/<uid>.app, above). */
  acct.usedFeather = async () => {
    const u = auth.currentUser;
    if (!u) return false;
    const d = await api("GET", u.uid);
    if (d && d.fields && d.fields.feather) return true;
    const r = await fetch(`https://firestore.googleapis.com/v1/projects/${CFG.projectId}/databases/(default)/documents/signups/${u.uid}`, {headers: {"Authorization": "Bearer " + await u.getIdToken()}});
    const s = r.ok ? await r.json() : null;
    return !!(s && s.fields && s.fields.app && s.fields.app.stringValue === "feather");
  };
  /* the launcher settings saved on the account (users/<uid>.settings, shared with FeatherLauncher), for js/import.js */
  acct.cloud = async () => {
    const u = auth.currentUser;
    if (!u) return null;
    const c = await getCloud(u.uid);
    try { return c ? JSON.parse(c.settings || "{}") : {}; } catch (e) { return {}; }
  };
  acct.reset = async email => { try { await A.sendPasswordResetEmail(auth, email.trim()); } catch (e) { throw nice(e); } };
  /* signing out saves the last changes, then puts this browser back to a blank profile */
  acct.signOut = async () => {
    clearTimeout(timer);
    if (ls.getItem(DIRTY)) await push();
    await A.signOut(auth);
    for (const k of Object.keys(local())) raw.del.call(ls, k);
    [DIRTY, STAMP, UID].forEach(k => raw.del.call(ls, k));
    location.reload();
  };

  A.onAuthStateChanged(auth, async user => {
    const justNow = fresh; fresh = false;
    const g = user && user.providerData.some(p => p.providerId === "google.com");
    acct.user = user ? {uid: user.uid, email: user.email || "", name: user.displayName || "", photo: user.photoURL || "", via: g ? "Google" : "email"} : null;
    acct.ready = true; emit();
    if (!user) return;
    recordSignup(user, justNow).catch(e => console.warn("[account] sign-up record", e));
    let r = null;
    try { r = await sync(user, justNow); } catch (e) { console.warn("[account] sync failed", e); }
    /* the page is reloading with the account's name and skin, or this browser's are now saved to the account */
    if (r !== "reload") window.dispatchEvent(new CustomEvent("nexus:synced"));
  });
}
