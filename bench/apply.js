/* KobUI Patch Bench: Apply to app (Mac app only).
   One of the bench's plain scripts, loaded in order by patch.html. They share one scope: a name declared at the top
   of one file is visible in the files after it. No imports and no build step. */
/* ================= apply to app: the experiment becomes real code (Mac app only) =================
   The page collects what changed and the person's notes; the Mac app hands them to automation/kobui-apply.sh,
   where a headless Claude writes, builds and tests it on a new branch. Nothing reaches main until the person
   answers "Are you sure?" here. */
const NATIVE = window.webkit?.messageHandlers?.kobui;
let JOBS = [];
const STEPS = { apply: ['Finding the app on this Mac', 'Claude is reading the app and your changes', 'Writing the code on a new branch', 'Building and testing it', 'Sending it to GitHub'],
                merge: ['Merging into main', 'Updating your copy on this Mac', 'Rebuilding and installing'] };
/* what's different from the app: settings on the map, plus parts and cables changed in its live patch on the bench */
function experiment(m) {
  const out = changes().map(t => ({ c: '#e5c049', t: 'Setting: ' + t }));
  const mine = [...mods.values()].filter(x => x.item.app === m.key);
  if (mine.length) {
    const have = new Set(mine.map(x => x.item.mid)), byId = new Map(mine.map(x => [x.id, x]));
    const nameOf = id => { const x = mods.get(id); return x ? (x.item.app === m.key ? x.item.name : `${x.item.name} (new)`) : '?'; };
    m.nodes.filter(n => n[3] && n[3] !== 'io' && T[n[3]] && !have.has(n[1])).forEach(n => out.push({ c: '#e0574a', t: `Removed: ${n[2]}` }));
    const added = new Set();
    cables.forEach(c => {
      const a = mods.get(c.from), b = mods.get(c.to); if (!a || !b) return;
      const ia = a.item.app === m.key, ib = b.item.app === m.key;
      if (!ia && !ib) return;
      [a, b].forEach(x => { if (x.item.app !== m.key && !added.has(x.id)) { added.add(x.id); out.push({ c: '#52b56e', t: `Added: ${x.item.name}${x.item.src ? ` (from ${x.item.src})` : ''}` }); } });
      const known = ia && ib && m.links.some(([p, q]) => p === a.item.mid && q === b.item.mid);
      if (!known) out.push({ c: '#7fd4ff', t: `New ${c.kind === 'audio' ? 'audio' : 'control'} cable: ${nameOf(c.from)} ${c.fp} → ${nameOf(c.to)} ${c.tp}` });
    });
  }
  return out;
}
const slugOf = t => (t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 36) || 'experiment');
function apOpen() { if (!curMap) return; renderApply(); $('ap-scrim').hidden = false; $('ap').hidden = false; NATIVE?.postMessage({ type: 'jobs' }); }
function apClose() { $('ap-scrim').hidden = true; $('ap').hidden = true; }
function jobCard(j) {
  const mode = j.state === 'merging' || j.state === 'merged' ? 'merge' : 'apply', steps = STEPS[mode], at = j.state === 'merged' ? 9 : j.state === 'ready' && mode === 'apply' ? 9 : +j.step || 0;
  const when = new Date(j.created || Date.now()).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  const label = { working: 'Working', ready: 'Ready to try', failed: 'Stopped', merging: 'Merging', merged: 'Merged', discarded: 'Thrown away' }[j.state] || j.state;
  const live = ['working', 'merging'].includes(j.state);
  return `<div class="ap-job ${j.state}" data-id="${esc(j.id)}">
    <div class="top"><b>${esc(j.title || (j.request || '').split('\n')[0].replace(/^- /, '') || 'Experiment')}</b><small>${label} · ${when}</small></div>
    ${live || j.state === 'ready' || j.state === 'merged' ? `<div class="ap-steps">${steps.map((t, i) => `<span class="${i < at ? 'done' : i === at && live ? 'now' : ''}">${t}${i === 2 && mode === 'apply' && j.branch ? ` (${esc(j.branch)})` : ''}</span>`).join('')}</div>` : ''}
    ${j.summary ? `<p>${esc(j.summary)}</p>` : ''}
    ${j.state === 'failed' ? `<p class="mute">${esc(j.error || 'It stopped.')}</p>` : ''}
    ${j.notes && j.state !== 'failed' ? `<p class="mute">${esc(j.notes)}</p>` : ''}
    ${j.tests ? `<p class="mute">Tests: ${esc(j.tests)}</p>` : ''}
    ${j.merge_note ? `<p class="mute">${esc(j.merge_note)}</p>` : ''}
    <div class="ap-acts">
      ${j.renders?.length && ['ready', 'merged'].includes(j.state) ? `<button data-act="hear">Hear the real build</button>` : ''}
      ${j.open && j.state === 'ready' ? `<button data-act="open">Open the built app</button>` : ''}
      ${j.state === 'ready' ? `<button class="pri" data-act="merge">Merge into main…</button><button data-act="discard">Throw it away</button>` : ''}
      ${j.state === 'failed' ? `<button data-act="discard">Clear</button>` : ''}
      ${j.pr ? `<a href="${esc(j.pr)}" target="_blank" rel="noopener">See the pull request</a>` : ''}
      <button data-act="log">Show log</button>
    </div></div>`;
}
function renderApply() {
  const m = curMap; if (!m || $('ap').hidden && !$('ap-body').childElementCount && false) return;
  $('ap-title').textContent = `Apply to ${m.name}`;
  const ch = experiment(m), jobs = JOBS.filter(j => j.key === m.key && j.state !== 'discarded').reverse();
  $('ap-body').innerHTML = `
    <h3>What you changed</h3>
    ${ch.length ? ch.map(x => `<div class="ap-ch" style="--c:${x.c}"><i></i><span>${esc(x.t)}</span></div>`).join('') : `<p class="ap-none">No changes on the map or its live patch yet. You can still describe a change below.</p>`}
    <label for="ap-notes" class="ls-lab">Anything else, in your own words</label>
    <textarea id="ap-notes" placeholder="Make the drive warmer, like tape, and put it after the formant"></textarea>
    <p class="ap-err" id="ap-err" hidden></p>
    <label class="ap-opt"><input type="radio" name="ap-mode" value="pr" checked><span><b>New branch and pull request</b><br><small>Recommended. You can read the code on GitHub, try the build, then merge.</small></span></label>
    <label class="ap-opt"><input type="radio" name="ap-mode" value="main"><span><b>Straight to main when you say so</b><br><small>No pull request. The change waits on a branch on this Mac until you merge it.</small></span></label>
    ${NATIVE ? `<button class="pri" id="ap-go">Write the code</button>
      <p class="mute ls-lab">Claude writes the code on a new branch, builds it and runs its tests. Nothing reaches main until you merge it and answer "Are you sure?". This can take a few minutes to an hour.</p>`
      : `<p class="ap-none">Apply to app works in the KobUI Mac app, which can run Claude and git on your Mac. Open KobUI from Applications to send this change.</p>`}
    ${jobs.length ? `<h3>Your changes to ${esc(m.name)}</h3>${jobs.map(jobCard).join('')}` : ''}`;
  const notes = $('ap-notes'); notes.value = apNotes[m.key] || ''; notes.addEventListener('input', () => { apNotes[m.key] = notes.value; $('ap-err').hidden = true; });
  $('ap-go')?.addEventListener('click', () => {
    const txt = notes.value.trim();
    if (!ch.length && !txt) { $('ap-err').textContent = 'Change something on the map, or describe the change, first.'; $('ap-err').hidden = false; return; }
    const mode = $('ap-body').querySelector('input[name=ap-mode]:checked').value;
    const request = ch.map(x => '- ' + x.t).join('\n') || '- (no map changes; see their words)';
    NATIVE.postMessage({ type: 'apply', job: { name: m.name, key: m.key, repo: m.repo, mode, request, notes: txt || '(none)', slug: slugOf((ch[0]?.t.replace(/^\w+: /, '') || txt).slice(0, 60)) } });
    apNotes[m.key] = ''; toast(`Claude is on it: ${m.name} on a new branch`);
  });
}
const apNotes = {};
let pendingMerge = null;
$('ap-body').addEventListener('click', e => {
  const b = e.target.closest('button[data-act]'); if (!b) return;
  const id = b.closest('.ap-job').dataset.id, j = JOBS.find(x => x.id === id); if (!j) return;
  const act = b.dataset.act;
  if (act === 'merge') {
    pendingMerge = j;
    $('ap-c-text').textContent = `This merges “${j.title || 'your change'}” into ${j.name}'s main branch on GitHub${j.pr ? ' (it closes the pull request as merged)' : ''}, then rebuilds and reinstalls ${j.name} on this Mac, so the next time you open it the change is in. It is not easy to undo.`;
    $('ap-confirm').hidden = false; $('ap-c-no').focus();
  } else if (act === 'discard') { NATIVE?.postMessage({ type: 'discard', id }); toast('Thrown away'); }
  else if (act === 'hear') { apClose(); $('ls-ab').value = 2; listenAB(2); if (!L.on) listenStart(); }
  else NATIVE?.postMessage({ type: act, id });
});
$('ap-c-no').addEventListener('click', () => { pendingMerge = null; $('ap-confirm').hidden = true; });
$('ap-c-yes').addEventListener('click', () => {
  if (pendingMerge) { NATIVE?.postMessage({ type: 'merge', id: pendingMerge.id }); toast(`Merging into ${pendingMerge.name}'s main`); }
  pendingMerge = null; $('ap-confirm').hidden = true;
});
$('ap-confirm').addEventListener('keydown', e => { if (e.key === 'Escape') $('ap-c-no').click(); });
$('mv-apply').addEventListener('click', apOpen);
$('ap-close').addEventListener('click', apClose); $('ap-scrim').addEventListener('click', apClose);
window.kobuiJobs = list => {
  const before = JSON.stringify(JOBS); JOBS = Array.isArray(list) ? list : [];
  if (before === JSON.stringify(JOBS)) return;
  if (curMap && !$('ap').hidden) { const keep = $('ap-notes')?.value; renderApply(); if (keep !== undefined) $('ap-notes').value = keep; }
  if (curMap) listenSummary();
};
NATIVE?.postMessage({ type: 'jobs' });
/* the newest finished build of this map that has renders of the test sounds */
const realBuild = key => [...JOBS].reverse().find(j => j.key === key && ['ready', 'merged'].includes(j.state) && j.renders?.length);
