/* ============================================================
   EAGLERCRAFT NEXUS: Eaglerinth's Lua mods (eaglerinth.xyz), for the Mods tab (js/luamods.js).
   Read live from Eaglerinth's own public mod list, the way FeatherLauncher's Discover page does: its address and the
   publishable key its site uses, which only gives out published mods. Nexus keeps no copies and changes nothing in them.
   Every mod there is an "import code": a zip written as text after ZEUS1:, or the Lua itself.
   ============================================================ */
(function () {
  const SITE = "https://www.eaglerinth.xyz", API = "https://gdsexxjdgbkskwxvzcda.supabase.co/rest/v1/mods", KEY = "sb_publishable_cIDup8-hLt-7bSfhcttq3g_dHI_tdJQ";
  /* people also post JavaScript, links and plain text there, which these games can't run */
  const LUA = '(import_code.like.ZEUS1:*,import_code.like.--*,import_code.like."local *")';
  /* cheats get players banned from servers, so they're left out, going by what their title and description say. G4338 gives free items */
  const CHEAT = /\bx[\s-]*ray\b|\bhacks?\b|\bhacked\b|\bkill ?aura\b|\baim ?bot\b|\bbannable\b|\bG4338\b/i;
  async function ask(q) {
    const r = await fetch(API + "?" + new URLSearchParams(Object.assign({status: "eq.published", apikey: KEY}, q)));
    if (!r.ok) throw new Error("HTTP " + r.status);
    return r.json();
  }
  let all = null;
  /* [{eid, name, text, by, installs, icon, page}], most added first. Asked for once per visit */
  const list = () => all || (all = ask({select: "id,slug,title,description,icon,installs,author:profiles!mods_author_id_fkey(username)", or: LUA, order: "installs.desc", limit: 500})
    .then(a => a.filter(m => !CHEAT.test(m.title + " " + m.description)).map(m => ({eid: String(m.id), name: String(m.title || "Mod"), text: String(m.description || ""), by: String(m.author && m.author.username || ""), installs: +m.installs || 0,
      icon: `${SITE}/icons/${encodeURIComponent(m.icon || "block_of_amethyst.png")}`, page: `${SITE}/mod/${encodeURIComponent(m.slug)}`})))
    .catch(e => { all = null; throw e; }));
  /* its file, as a name and bytes */
  async function get(m) {
    const code = String(((await ask({select: "import_code", id: "eq." + m.eid}))[0] || {}).import_code || "").trim();
    if (!code) throw new Error("no code");
    if (!code.startsWith("ZEUS1:")) return [m.name + ".lua", new TextEncoder().encode(code)];
    return [m.name + ".zip", Uint8Array.from(atob(code.slice(6).replace(/\s+/g, "")), c => c.charCodeAt(0))];
  }
  window.NEaglerinth = {SITE, list, get};
})();
