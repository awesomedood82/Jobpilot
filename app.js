/* JobPilot for iPhone — runs entirely on the phone. Data lives in this browser's storage only. */
'use strict';
{
const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const safeUrl = u => /^https:\/\//i.test(u || '') ? u : '';
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const nowIso = () => new Date().toISOString();
const parseDay = s => { const [y, m, d] = String(s).slice(0, 10).split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1); };
const days = (a, b) => Math.round((parseDay(b) - parseDay(a)) / 864e5);
const fmtDate = s => !s ? '—' : parseDay(s).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: String(s).slice(0, 4) === String(new Date().getFullYear()) ? undefined : 'numeric' });
const ago = s => { if (!s) return '—'; const d = (Date.now() - new Date(s)) / 864e5; return d < 1 / 24 ? 'just now' : d < 1 ? Math.round(d * 24) + 'h ago' : d < 30 ? Math.round(d) + 'd ago' : fmtDate(s); };

/* ---------------- data ---------------- */
const STATUSES = ['Discovered', 'Evaluating', 'Qualified', 'Not Qualified', 'Preparing Application', 'Awaiting Approval', 'Submitted', 'Under Review',
  'Recruiter Contacted', 'Interview Scheduled', 'Interview Completed', 'Offer Received', 'Accepted', 'Rejected', 'Withdrawn', 'Status Unknown'];
const STCLS = { Discovered: 'new', Evaluating: 'new', Qualified: 'act', 'Not Qualified': 'bad', 'Preparing Application': 'act', 'Awaiting Approval': 'wait', Submitted: 'act',
  'Under Review': 'act', 'Recruiter Contacted': 'good', 'Interview Scheduled': 'good', 'Interview Completed': 'good', 'Offer Received': 'good', Accepted: 'good',
  Rejected: 'bad', Withdrawn: 'new', 'Status Unknown': 'wait' };
const SENT = ['Submitted', 'Under Review', 'Recruiter Contacted', 'Interview Scheduled', 'Interview Completed', 'Offer Received', 'Accepted', 'Rejected'];
const DEFAULT_WEIGHTS = { skills: 22, title_fit: 14, experience: 12, education: 10, location: 10, salary: 4, certifications: 6, clearance: 6, timing: 10, advancement: 6 };
const BLANK_PROFILE = {
  contact: { name: '', email: '', phone: '', city: '', linkedin: '' }, summary: '',
  military: { branch: 'United States Air Force', rank: '', afsc: '', afsc_title: '', service_start: '', separation_date: '' },
  clearance: { level: '', verified: false }, education: [{ school: '', degree: '', expected: '' }], certifications: [],
  skills: [], experience: [{ title: '', org: '', location: '', start: '', end: 'Present', bullets: [] }],
  prefs: { locations: ['Austin', 'Round Rock', 'Cedar Park', 'Georgetown', 'Pflugerville', 'San Marcos', 'Leander', 'Kyle'], remote_ok: true, min_salary: null },
};
const DEFAULT_COMPANIES = [
  { name: 'SpaceX', ats: 'greenhouse', slug: 'spacex' }, { name: 'Anduril', ats: 'greenhouse', slug: 'andurilindustries' },
  { name: 'Apple', url: 'https://jobs.apple.com' }, { name: 'Tesla', url: 'https://www.tesla.com/careers' }, { name: 'Google', url: 'https://careers.google.com' },
  { name: 'Amazon', url: 'https://www.amazon.jobs' }, { name: 'Microsoft', url: 'https://careers.microsoft.com' }, { name: 'NVIDIA', url: 'https://nvidia.wd5.myworkdayjobs.com/NVIDIAExternalCareerSite' },
  { name: 'Dell Technologies', url: 'https://jobs.dell.com' }, { name: 'Lockheed Martin', url: 'https://www.lockheedmartinjobs.com' }, { name: 'RTX', url: 'https://careers.rtx.com' },
  { name: 'Boeing', url: 'https://jobs.boeing.com' }, { name: 'Northrop Grumman', url: 'https://www.northropgrumman.com/careers' }, { name: 'Oracle', url: 'https://careers.oracle.com' },
  { name: 'AMD', url: 'https://careers.amd.com' }, { name: 'Samsung', url: 'https://www.samsung.com/us/careers' }, { name: 'Saronic', url: 'https://www.saronic.com/careers' },
  { name: 'DoD SkillBridge directory', url: 'https://skillbridge.osd.mil' }, { name: 'USAJOBS', url: 'https://www.usajobs.gov' },
].map(c => ({ id: uid(), ...c }));
const KEY = 'jobpilot.v1';
let D;
function load() {
  try { D = JSON.parse(localStorage.getItem(KEY)); } catch { D = null; }
  if (!D) D = { profile: structuredClone(BLANK_PROFILE), jobs: [], apps: [], events: [], companies: DEFAULT_COMPANIES, settings: { weights: { ...DEFAULT_WEIGHTS }, sbDays: 180, sbMaxLen: 120, threshold: 70, followDays: 14 }, todos: [], created: nowIso() };
  D.settings.weights = { ...DEFAULT_WEIGHTS, ...D.settings.weights }; D.settings.sbMaxLen ??= 120; D.todos ??= [];
}
let saveT;
function save() { clearTimeout(saveT); saveT = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(D)); } catch (e) { toast('Could not save — storage full? Export a backup.', 'err'); } }, 150); }
function saveNow() { clearTimeout(saveT); try { localStorage.setItem(KEY, JSON.stringify(D)); } catch { } }
window.addEventListener('pagehide', saveNow);
document.addEventListener('visibilitychange', () => { if (document.hidden) saveNow(); });

/* ---------------- dedup ---------------- */
const norm = s => String(s || '').toLowerCase().replace(/\b(req|job|id|r)\s*#?\s*[\w-]*\d[\w-]*\b|\(.*?\)|[^a-z0-9 ]/gi, ' ').replace(/\b(sr|snr)\b/g, 'senior').replace(/\s+/g, ' ').trim();
const dkey = (c, t) => norm(c) + '|' + norm(t);
const findApp = (c, t, url) => D.apps.find(a => dkey(a.company, a.position) === dkey(c, t) || (url && a.url && a.url === url));
const findJob = (c, t, url) => D.jobs.find(j => dkey(j.company, j.title) === dkey(c, t) || (url && j.url && j.url === url));

/* ---------------- scoring (transparent, rule-based, no AI) ---------------- */
const SKILL_VOCAB = { logistics: ['logistic', 'movement', 'transport', 'shipment', 'cargo', 'deployment'], 'supply chain': ['supply chain', 'supplier', 'inventory', 'materials', 'demand'],
  operations: ['operation', 'process improvement', 'workflow', 'execution'], planning: ['plan', 'schedul', 'forecast'], coordination: ['coordinat', 'cross-functional', 'stakeholder', 'liaison', 'communicat'],
  readiness: ['readiness', 'contingency', 'continuity', 'emergency'], 'resource management': ['resource', 'budget', 'allocation', 'asset'], reporting: ['report', 'metrics', 'kpi', 'dashboard', 'track'],
  procurement: ['procure', 'purchas', 'sourcing', 'statement of work', 'sow', 'vendor', 'contract'], facilities: ['facilit', 'maintenance', 'work order'],
  international: ['international', 'global', 'multinational', 'allied', 'partner nation'], projects: ['project', 'program', 'milestone', 'timeline'], leadership: ['lead', 'supervis', 'mentor', 'team'] };
const HARD = { SQL: /\bsql\b/, Python: /\bpython\b/, SAP: /\bsap\b/, 'Oracle ERP': /oracle (erp|ebs|fusion)/, Tableau: /\btableau\b/, 'Power BI': /power ?bi/, CDL: /\bcdl\b|commercial driver/, Forklift: /forklift/ };
const CERTS = { PMP: /\bpmp\b/, CAPM: /\bcapm\b/, CSCP: /\bcscp\b/, CPIM: /\bcpim\b/, CLTD: /\bcltd\b/, CPSM: /\bcpsm\b/, 'Six Sigma': /six sigma|green belt|black belt/, DAWIA: /dawia|fac-?c|fac-?p\/pm/ };
const MIL = { 'deployment planning': 'logistics and movement planning', readiness: 'operational readiness', multinational: 'international, cross-organizational', exercise: 'large-scale operational event',
  airmen: 'team members', commander: 'senior leadership', tasking: 'assignment', tdy: 'business travel', pcs: 'relocation', unit: 'organization', afsc: 'occupational specialty' };
const REQ_H = /^\W*(minimum|basic|required|requirements|must have|what you(?:'ll)? need|qualifications(?! preferred)|you have)\b/i;
const PREF_H = /^\W*(preferred|nice to have|bonus|desired|additional|pluses|ideally)\b/i;
const OTHER_H = /^\W*(responsibilit|what you(?:'ll)? do|about (the|us)|benefits|compensation|the role|job description|duties)\b/i;
function splitReq(t) {
  const sec = { req: [], pref: [], other: [] }; let cur = 'other';
  for (const line of String(t || '').split('\n')) { if (PREF_H.test(line)) cur = 'pref'; else if (REQ_H.test(line)) cur = 'req'; else if (OTHER_H.test(line) && line.length < 80) cur = 'other'; sec[cur].push(line); }
  let req = sec.req.join('\n');
  if (!req.trim()) req = String(t || '').split(/(?<=[.\n])/).filter(s => /\b(must|required|requires)\b/i.test(s)).join('\n');
  return [req.toLowerCase(), sec.pref.join('\n').toLowerCase()];
}
const yrs = t => { const v = [...String(t).matchAll(/(\d{1,2})\s*\+?\s*(?:or more\s*)?years?/gi)].map(m => +m[1]).filter(n => n > 0 && n < 25); return v.length ? Math.max(...v) : null; };
const verified = p => p.experience.flatMap(e => e.bullets.filter(b => b.verified).map(b => ({ ...b, exp: e })));
function latestStart(p) { const d = parseDay(p.military.separation_date); d.setDate(d.getDate() - (D.settings.sbMaxLen || 120)); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
function availability(p, sb) {
  if (!p.military.separation_date) return null;
  const d = parseDay(p.military.separation_date); if (sb) d.setDate(d.getDate() - (D.settings.sbDays || 180));
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function scoreJob(j) {
  const p = D.profile, w = { ...D.settings.weights }, low = `${j.title}\n${j.description || ''}`.toLowerCase();
  const [req, pref] = splitReq(j.description);
  const F = {}, R = {}, gaps = [], review = [];
  const mine = (p.skills.join(' ') + ' ' + verified(p).map(b => b.text).join(' ')).toLowerCase();
  const asked = Object.keys(SKILL_VOCAB).filter(k => SKILL_VOCAB[k].some(x => low.includes(x)));
  const have = asked.filter(k => SKILL_VOCAB[k].some(x => mine.includes(x)));
  const hreq = Object.keys(HARD).filter(k => HARD[k].test(req) && !HARD[k].test(mine)), hpref = Object.keys(HARD).filter(k => HARD[k].test(pref) && !HARD[k].test(mine) && !hreq.includes(k));
  F.skills = Math.max(0, (asked.length ? have.length / asked.length : .5) - .12 * hreq.length - .04 * hpref.length);
  R.skills = `Matches ${have.length}/${asked.length} skill areas (${have.slice(0, 5).join(', ') || 'none'}).` + (hreq.length ? ` Required tools not on your profile: ${hreq.join(', ')}.` : '') + (hpref.length ? ` Preferred only: ${hpref.join(', ')}.` : '');
  hreq.forEach(s => gaps.push('Required skill: ' + s));
  const fam = [[1, /logistic|supply chain|procure|skillbridge|fellowship|operations analyst|program coordinator|project coordinator|business operations|readiness|deployment/i],
    [.8, /operations|program|project|planner|planning|buyer|purchas|sourcing|materials|inventory|business analyst|contracts?|acquisition/i], [.55, /analyst|coordinator|specialist|associate|administrator|scheduler/i]];
  let tf = .3; for (const [v, re] of fam) if (re.test(j.title)) { tf = v; break; }
  const senior = /\b(senior|sr\.?|lead|manager|principal)\b/i.test(j.title); if (senior) tf *= .75;
  F.title_fit = tf; R.title_fit = `${tf >= .9 ? 'Direct' : tf >= .5 ? 'Related' : 'Distant'} match to your target roles${senior ? ' (above your current level)' : ''}.`;
  const start = p.military.service_start || '2021-11', ny = +((new Date() - parseDay(start + '-01')) / 3.156e10).toFixed(1), yr = yrs(req), yp = yrs(pref);
  if (yr == null) { F.experience = .85; R.experience = `No minimum stated; you have ~${ny} yrs.`; }
  else if (ny >= yr) { F.experience = 1; R.experience = `Requires ${yr}+ yrs; you have ~${ny}.`; }
  else { F.experience = Math.max(.1, 1 - (yr - ny) / yr); R.experience = `Requires ${yr}+ yrs; you have ~${ny}.`; gaps.push(`Experience: ${yr}+ years required`); }
  if (yp && ny < yp && yr == null) { F.experience = Math.min(F.experience, .75); R.experience += ` Prefers ${yp}+ (preferred only).`; }
  const prog = p.education.some(e => /progress/i.test(e.degree)), bach = p.education.some(e => /\b(b\.?s|b\.?a|bachelor)/i.test(e.degree) && !/progress/i.test(e.degree));
  const deg = /bachelor|b\.s\.|b\.a\.|\bbs\b|\bba\b|4-year degree/, equiv = /equivalent (military|work|practical)?\s*experience|or equivalent|or \d+\+? years|military (experience|leadership|service)/.test(low);
  if (/master'?s|\bmba\b/.test(req)) { F.education = .2; R.education = "Requires a master's degree."; gaps.push("Master's degree required"); }
  else if (deg.test(req)) {
    if (bach) { F.education = 1; R.education = "Bachelor's required — you have one."; }
    else if (equiv) { F.education = .8; R.education = "Bachelor's or equivalent experience accepted."; }
    else { F.education = prog ? .45 : .2; R.education = "Completed bachelor's required" + (prog ? '; yours is in progress.' : '.'); gaps.push("Completed bachelor's required"); review.push('Check if in-progress degree / military experience is accepted'); }
  } else if (deg.test(pref)) { F.education = prog ? .85 : .7; R.education = "Bachelor's preferred, not required."; }
  else { F.education = 1; R.education = 'No degree requirement found.'; }
  const loc = (j.location || '').toLowerCase();
  if (j.remote || loc.includes('remote')) { F.location = 1; R.location = 'Remote.'; }
  else if (p.prefs.locations.some(a => a && loc.includes(a.toLowerCase()))) { F.location = 1; R.location = 'In your Austin-area target.'; }
  else if (/\btx\b|texas/.test(loc)) { F.location = .6; R.location = 'Texas, outside the Austin metro.'; }
  else if (!loc) { F.location = .6; R.location = 'Location not stated.'; review.push('Location not stated'); }
  else { F.location = .15; R.location = 'Outside your target area.'; }
  const floor = +p.prefs.min_salary || 0;
  if (!j.salary_min && !j.salary_max) { F.salary = .7; R.salary = 'Salary not posted (neutral).'; }
  else if (floor && (j.salary_max || j.salary_min) < floor) { F.salary = .2; R.salary = `Below your $${floor.toLocaleString()} floor.`; }
  else { F.salary = 1; R.salary = `Posted ${money(j.salary_min, j.salary_max)}.`; }
  const mc = p.certifications.join(' ').toLowerCase();
  const creq = Object.keys(CERTS).filter(c => CERTS[c].test(req) && !CERTS[c].test(mc)), cpref = Object.keys(CERTS).filter(c => CERTS[c].test(pref) && !CERTS[c].test(mc) && !creq.includes(c));
  F.certifications = Math.max(0, 1 - .45 * creq.length - .1 * cpref.length);
  R.certifications = !creq.length && !cpref.length ? 'No certifications required.' : (creq.length ? `Required: ${creq.join(', ')}. ` : '') + (cpref.length ? `Preferred only: ${cpref.join(', ')}.` : '');
  creq.forEach(c => gaps.push('Certification required: ' + c));
  const cl = (p.clearance.level || '').toLowerCase();
  if (/ts\/sci|top secret|\bts\b/.test(low)) { const sponsor = /(ability|able|eligib\w*|willing\w*) to (obtain|get)[^\n]{0,40}(ts|top secret)/.test(low); const need = !sponsor && (/ts\/sci|top secret|\bts\b/.test(req) || !req); F.clearance = cl.includes('top') || cl.includes('ts') ? 1 : need ? .35 : .8; R.clearance = sponsor ? 'Top Secret needed but the employer sponsors it ("ability to obtain") — your active Secret helps.' : 'TS/SCI referenced.'; if (need && F.clearance < 1) { gaps.push('TS/SCI appears required'); review.push('Clearance level'); } }
  else if (/\bsecret\b|clearance/.test(low)) { F.clearance = cl ? 1 : .4; R.clearance = cl ? 'Clearance referenced — yours is an advantage.' : 'Clearance required.'; if (cl && !p.clearance.verified) review.push('Confirm your clearance status in Profile'); }
  else { F.clearance = 1; R.clearance = 'No clearance requirement.'; }
  const av = availability(p, j.skillbridge);
  if (!av) { F.timing = .6; R.timing = 'Add your separation date in Profile to judge timing.'; }
  else { const lead = days(today(), av); F.timing = lead <= 120 ? 1 : lead <= 240 ? .6 : .25; R.timing = `You're available ${fmtDate(av)} (${Math.max(0, lead)} days)` + (lead > 240 ? ' — most civilian roles want a start within ~90 days. Track it; apply closer to the date.' : lead > 120 ? ' — some employers will wait.' : ' — good timing.'); }
  if (j.skillbridge) {
    w.skillbridge = 12; let v = 1; const notes = [];
    if (j.sbAuth == null) { v -= .3; notes.push('provider not yet checked against the official DoD directory'); review.push('Verify provider at skillbridge.osd.mil'); }
    else if (!j.sbAuth) { v = 0; notes.push('provider marked NOT authorized'); }
    const sep = p.military.separation_date;
    if (j.sbStart && j.sbEnd && sep) {
      if (j.sbEnd > sep) { v -= .5; notes.push('program ends after your separation date'); }
      if (days(j.sbStart, sep) > D.settings.sbDays) { v -= .4; notes.push(`starts more than ${D.settings.sbDays} days before separation`); }
      if (days(j.sbStart, j.sbEnd) > D.settings.sbMaxLen) { v -= .3; notes.push(`runs ${days(j.sbStart, j.sbEnd)} days — over your ${D.settings.sbMaxLen}-day limit`); }
      if (notes.length === 0) notes.push('dates fit your window');
    } else { v -= .2; notes.push('program dates unknown'); review.push('Confirm program dates & command approval timeline'); }
    F.skillbridge = Math.max(0, v); R.skillbridge = 'SkillBridge: ' + notes.join('; ') + '. Final eligibility needs your commander\'s approval.';
  }
  let adv = .6 + (/analyst|program|project|operations|supply chain/i.test(j.title) ? .2 : 0) + (/career (growth|development|path)|tuition|rotation|leadership development/.test(low) ? .2 : 0);
  F.advancement = Math.min(1, adv); R.advancement = adv >= .9 ? 'Strong growth signals.' : adv >= .7 ? 'Moderate growth potential.' : 'Limited growth signals.';
  const tw = Object.keys(F).reduce((s, k) => s + (w[k] || 0), 0) || 1;
  let score = Math.round(100 * Object.keys(F).reduce((s, k) => s + F[k] * (w[k] || 0), 0) / tw);
  const hard = gaps.some(g => /master|TS\/SCI/.test(g)) || (j.skillbridge && F.skillbridge === 0);
  if (hard) score = Math.min(score, 40);
  score = Math.max(0, score - 3 * Math.max(0, gaps.length - 1));
  const verdict = hard || score < 35 ? 'Not Qualified' : score >= 55 ? 'Qualified' : 'Stretch';
  const weak = Object.keys(F).filter(k => F[k] < .6 && w[k]).sort((a, b) => F[a] - F[b]);
  return { score, verdict, factors: F, weights: w, reasons: R, gaps, review: [...new Set(review)],
    summary: `${score}/100 — ${verdict}.` + (weak.length ? ` Weakest: ${weak.slice(0, 3).map(k => k.replace('_', ' ')).join(', ')}.` : '') + (gaps.length ? ` Mandatory gaps: ${gaps.join('; ')}.` : ' No mandatory gaps found.') };
}
function rescoreAll() { D.jobs.forEach(j => j.sc = scoreJob(j)); save(); }
const money = (lo, hi) => lo || hi ? `$${Math.round((lo || hi) / 1000)}k${lo && hi ? '–' + Math.round(hi / 1000) + 'k' : ''}` : '';
function parseSalary(t) {
  const m = String(t || '').match(/\$\s?(\d{2,3}(?:,\d{3})+|\d{2,3}(?:\.\d)?\s?[kK])\s*(?:-|–|to)\s*\$?\s?(\d{2,3}(?:,\d{3})+|\d{2,3}(?:\.\d)?\s?[kK])/);
  if (!m) return [null, null]; const f = s => /k$/i.test(s.trim()) ? parseFloat(s) * 1000 : +s.replace(/[,\s]/g, '');
  const lo = f(m[1]), hi = f(m[2]); return lo >= 1000 && hi >= lo ? [lo, hi] : [null, null];
}

/* ---------------- résumé / letters (verified facts only) ---------------- */
const STOP = new Set('the a an and or of to in for with on at by from as is are be will you your our we this that their they it its have has who what all any can may must able work team role job using use'.split(' '));
const kw = t => { const f = {}; for (const w of String(t || '').toLowerCase().match(/[a-z][a-z+/&-]{2,}/g) || []) if (!STOP.has(w)) f[w] = (f[w] || 0) + 1; return Object.keys(f).sort((a, b) => f[b] - f[a]).slice(0, 25); };
const civ = t => { let o = t; for (const [m, c] of Object.entries(MIL)) o = o.replace(new RegExp(`\\b${m}\\b`, 'gi'), c); return o ? o[0].toUpperCase() + o.slice(1) : o; };
function tailor(job) {
  const p = D.profile, k = kw(`${job.title} ${job.description || ''}`), low = `${job.title} ${job.description || ''}`.toLowerCase();
  const sc = b => { const t = (b.text + ' ' + (b.tags || []).join(' ')).toLowerCase(); let s = k.filter(x => t.includes(x)).length * 2; for (const a in SKILL_VOCAB) if (SKILL_VOCAB[a].some(x => low.includes(x)) && SKILL_VOCAB[a].some(x => t.includes(x))) s += 3; return s; };
  const exp = p.experience.map(e => ({ ...e, bullets: e.bullets.filter(b => b.verified).sort((a, b) => sc(b) - sc(a)).slice(0, 6).map(b => civ(b.text)) })).filter(e => e.bullets.length);
  const skills = [...p.skills].sort((a, b) => k.filter(x => b.toLowerCase().includes(x)).length - k.filter(x => a.toLowerCase().includes(x)).length).slice(0, 12);
  const m = p.military;
  const summary = p.summary || `${m.afsc_title || 'Logistics'} professional with the ${m.branch}${m.service_start ? ' since ' + m.service_start.slice(0, 4) : ''}, experienced in ${skills.slice(0, 4).map(s => s.toLowerCase()).join(', ')}.` +
    (p.clearance.verified && p.clearance.level ? ` Active ${p.clearance.level} clearance.` : '') + (p.education.some(e => /progress/i.test(e.degree)) ? ' Pursuing a B.S. in Business Management.' : '');
  return { contact: p.contact, summary, skills, exp, education: p.education.filter(e => e.degree || e.school), certs: p.certifications };
}
function resumeText(r) {
  const c = r.contact;
  return [c.name, [c.city, c.phone, c.email, c.linkedin].filter(Boolean).join(' | '), '', 'SUMMARY', r.summary, '', 'SKILLS', r.skills.join(' • '), '', 'EXPERIENCE',
    ...r.exp.flatMap(e => [`${e.title} — ${e.org}${e.location ? ', ' + e.location : ''} | ${e.start} – ${e.end}`, ...e.bullets.map(b => '• ' + b), '']),
    'EDUCATION', ...r.education.map(e => `${e.degree} — ${e.school}${e.expected ? ' (expected ' + e.expected + ')' : ''}`), ...(r.certs.length ? ['', 'CERTIFICATIONS', r.certs.join(', ')] : [])].join('\n');
}
function coverLetter(job) {
  const p = D.profile, r = tailor(job), m = p.military, top = r.exp.flatMap(e => e.bullets).slice(0, 3);
  return [`Dear ${job.company} Hiring Team,`,
    `I am applying for the ${job.title} ${job.skillbridge ? 'SkillBridge opportunity' : 'position'}. I serve as a ${m.afsc_title || 'logistics'} specialist in the ${m.branch}${m.separation_date ? `, with a separation date of ${fmtDate(m.separation_date)}` : ''}.` + (job.skillbridge ? ' I am pursuing SkillBridge participation subject to command approval.' : ''),
    'In my current role I:\n' + top.map(b => '• ' + b[0].toLowerCase() + b.slice(1)).join('\n'),
    `I would welcome the chance to discuss how this experience can contribute to ${job.company}.`, `Sincerely,\n${p.contact.name}`].join('\n\n');
}
function followUp(a) {
  return `Subject: Following up — ${a.position} application\n\n${a.recruiter ? 'Hello ' + a.recruiter.split(' ')[0] + ',' : 'Hello,'}\n\nI applied for the ${a.position} role at ${a.company}${a.applied ? ' on ' + fmtDate(a.applied) : ''} and wanted to reiterate my interest. My logistics planning background with the U.S. Air Force aligns closely with the role, and I'd welcome the chance to discuss it.\n\nPlease let me know if I can provide anything further.\n\nThank you,\n${D.profile.contact.name}`;
}

/* ---------------- job-board search (public APIs; may be blocked by a site) ---------------- */
const RELATED = ['logistic', 'supply chain', 'operations', 'procure', 'purchas', 'buyer', 'sourcing', 'planner', 'planning', 'program', 'project', 'coordinator', 'analyst', 'readiness', 'materials', 'inventory', 'fulfillment', 'distribution', 'transportation', 'deployment', 'skillbridge', 'fellowship', 'veteran', 'military', 'facilities', 'contracts', 'acquisition', 'scheduler'];
const EXCL = /\b(software|firmware|hardware engineer|scientist|physician|nurse|attorney|counsel|principal engineer|staff engineer|director|vice president|vp\b|chief|intern\b|phd)/i;
const relevant = j => { const t = j.title.toLowerCase(); if (EXCL.test(t) && !t.includes('skillbridge')) return false; if (!RELATED.some(r => t.includes(r))) return false;
  const l = (j.location || '').toLowerCase(); return j.remote || !l || l.includes('remote') || l.includes('texas') || /\btx\b/.test(l) || D.profile.prefs.locations.some(a => a && l.includes(a.toLowerCase())); };
const strip = h => { const d = document.createElement('div'); d.innerHTML = String(h || '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/<\/(p|li|h\d|div)>|<br\s*\/?>/gi, '\n').replace(/<li[^>]*>/gi, '\n• '); return (d.textContent || '').replace(/\n\s*\n+/g, '\n').trim(); };
async function searchCompany(c) {
  let raw;
  if (c.ats === 'greenhouse') { const r = await fetch(`https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(c.slug)}/jobs?content=true`); if (!r.ok) throw new Error('HTTP ' + r.status);
    raw = (await r.json()).jobs.map(x => ({ ext: 'gh' + x.id, title: x.title, location: x.location?.name || '', url: x.absolute_url, description: strip(x.content), posted: (x.updated_at || '').slice(0, 10) })); }
  else if (c.ats === 'lever') { const r = await fetch(`https://api.lever.co/v0/postings/${encodeURIComponent(c.slug)}?mode=json`); if (!r.ok) throw new Error('HTTP ' + r.status);
    raw = (await r.json()).map(x => ({ ext: 'lv' + x.id, title: x.text, location: x.categories?.location || '', url: x.hostedUrl, description: (x.descriptionPlain || '') + '\n' + (x.lists || []).map(l => l.text + '\n' + strip(l.content)).join('\n'), remote: x.workplaceType === 'remote', salary: x.salaryRange })); }
  else return { skipped: true };
  let added = 0;
  for (const x of raw) {
    const j = { company: c.name, title: x.title, location: x.location, url: x.url, description: x.description, remote: !!x.remote || /remote/i.test(x.location) };
    if (!relevant(j) || D.jobs.some(o => o.ext === x.ext) || findJob(j.company, j.title, j.url)) continue;
    addJob({ ...j, ext: x.ext, salary_min: x.salary?.min, salary_max: x.salary?.max, source: c.ats }); added++;
  }
  c.lastRun = nowIso(); c.lastResult = `${raw.length} postings, ${added} new relevant`; c.ok = true; save();
  return { added, total: raw.length };
}
async function searchAll() {
  const cs = D.companies.filter(c => c.ats && c.slug && c.watch !== false); if (!cs.length) return toast('No connected job boards — add one under More → Watchlist');
  toast('Searching ' + cs.length + ' job boards…'); let n = 0, fails = [];
  for (const c of cs) { try { n += (await searchCompany(c)).added || 0; } catch (e) { c.ok = false; c.lastResult = 'Could not reach this board from the phone (' + e.message + ')'; fails.push(c.name); } }
  save(); toast(`${n} new matching job${n === 1 ? '' : 's'}` + (fails.length ? ` · couldn't reach ${fails.join(', ')}` : ''), fails.length ? 'err' : 'ok'); route();
}

/* ---------------- mutations ---------------- */
function addJob(j) {
  const [lo, hi] = j.salary_min ? [j.salary_min, j.salary_max] : parseSalary(j.description);
  const job = { id: uid(), added: nowIso(), dismissed: false, ...j, salary_min: lo, salary_max: hi, remote: j.remote || /remote/i.test(j.location || '') };
  if (/skillbridge/i.test(job.title + ' ' + (job.description || '').slice(0, 3000))) job.skillbridge = true;
  job.sc = scoreJob(job); D.jobs.unshift(job); save(); return job;
}
function addApp(a, evidence = 'Added by you') {
  const dup = findApp(a.company, a.position, a.url); if (dup) throw new Error(`Already tracking ${dup.company} — ${dup.position} (${dup.status})`);
  const app = { id: uid(), status: 'Discovered', created: nowIso(), ...a, history: [] }; app.history.push({ s: app.status, at: nowIso(), ev: evidence });
  app.updated = nowIso(); app.verified = nowIso(); D.apps.unshift(app); save(); return app;
}
function setStatus(app, s, ev) {
  if (app.status === s) return; app.history.push({ s, from: app.status, at: nowIso(), ev: ev || 'Confirmed by you' }); app.status = s; app.updated = app.verified = nowIso();
  if (s === 'Submitted' && !app.applied) app.applied = today(); save();
}
function prepare(job) {
  const app = addApp({ jobId: job.id, company: job.company, position: job.title, location: job.location, url: job.url, score: job.sc?.score, status: 'Awaiting Approval',
    salary: money(job.salary_min, job.salary_max), skillbridge: !!job.skillbridge }, 'Prepared from opportunity');
  app.resume = resumeText(tailor(job)); app.cover = coverLetter(job); emailize(app, job); save(); return app;
}
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
function emailize(app, job) {
  if (!job || !EMAIL_RE.test(job.contact || '')) return;
  const p = D.profile, c = p.contact, m = p.military, sb = job.skillbridge;
  app.applyEmail = job.contact;
  app.emailSubject = `${sb ? 'SkillBridge application' : 'Application'}: ${job.title} — ${c.name || 'Applicant'}`;
  const start = sb && m.separation_date ? latestStart(p) : '';
  app.emailBody = [`Hello ${job.company} team,`,
    `I'm ${c.name}, serving as a ${m.afsc_title || 'logistics'} specialist in the ${m.branch || 'U.S. Air Force'}, and I'd like to apply for your ${job.title} ${sb ? 'SkillBridge opportunity' : 'position'}.` +
    (sb ? ` ${m.separation_date ? `My separation date is ${fmtDate(m.separation_date)}, so I could start SkillBridge as early as ${fmtDate(start)}. ` : ''}My participation is subject to my command's approval.` : ''),
    `My résumé is attached and my cover letter is below. Could you let me know the next steps and the next available start date?`,
    `Thank you,\n${[c.name, c.phone, c.email].filter(Boolean).join('\n')}`, '———', app.cover].join('\n\n');
}
/* résumé PDF kept on this phone (IndexedDB) for email applications */
const idb = () => new Promise((res, rej) => { const r = indexedDB.open('jobpilot-files', 1); r.onupgradeneeded = () => r.result.createObjectStore('f'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
async function fileGet(k) { const db = await idb(); return new Promise(res => { const q = db.transaction('f').objectStore('f').get(k); q.onsuccess = () => res(q.result || null); q.onerror = () => res(null); }); }
async function filePut(k, v) { const db = await idb(); return new Promise((res, rej) => { const t = db.transaction('f', 'readwrite'); t.objectStore('f').put(v, k); t.oncomplete = res; t.onerror = () => rej(t.error); }); }
function pickResume() {
  const i = document.createElement('input'); i.type = 'file'; i.accept = 'application/pdf';
  i.onchange = async () => { const f = i.files[0]; if (!f) return; await filePut('resume', { name: f.name, type: f.type || 'application/pdf', data: await f.arrayBuffer() }); D.settings.resumeName = f.name; saveNow(); toast('Résumé saved on this phone', 'ok'); route(); };
  i.click();
}
async function sendApp(a, how) {
  const mailto = `mailto:${encodeURIComponent(a.applyEmail)}?subject=${encodeURIComponent(a.emailSubject)}&body=${encodeURIComponent(a.emailBody)}`;
  const r = how === 'share' ? await fileGet('resume') : null;
  if (r) {
    const file = new File([r.data], r.name, { type: r.type });
    if (navigator.canShare?.({ files: [file] })) {
      try { await navigator.clipboard.writeText(a.applyEmail); } catch { }
      toast('Address copied — paste it into To:', 'ok');
      try { await navigator.share({ files: [file], title: a.emailSubject, text: a.emailBody }); } catch { return; }
      return askSent(a);
    }
  }
  location.href = mailto; setTimeout(() => askSent(a), 1500);
}
function askSent(a) {
  modal('Did the email send?', `<div class="muted">Only tap Yes if you pressed Send in Mail.</div>`, () => { setStatus(a, 'Submitted', `Emailed to ${a.applyEmail}`); a.applied = a.applied || today(); save(); toast('Marked submitted · follow-up date set', 'ok'); route(); openApp(a.id); }, 'Yes, it sent');
}
function prepareBatch(n = 10, quiet) {
  const taken = new Set(D.apps.map(a => a.jobId));
  const js = D.jobs.filter(j => !j.dismissed && !taken.has(j.id) && EMAIL_RE.test(j.contact || '')).sort((a, b) => (b.sc?.score ?? 0) - (a.sc?.score ?? 0)).slice(0, n);
  js.forEach(j => { try { prepare(j); } catch { } });
  if (!quiet) toast(`${js.length} email application${js.length === 1 ? '' : 's'} ready to review`, 'ok'); route();
}

/* ---------------- UI plumbing ---------------- */
function toast(m, k = '') { const t = document.createElement('div'); t.className = 'toast ' + k; t.textContent = m; $('#toasts').append(t); setTimeout(() => t.remove(), k === 'err' ? 5000 : 2600); }
const score = v => v == null ? '<span class="score s-na">—</span>' : `<span class="score ${v >= 70 ? 's-hi' : v >= 50 ? 's-mid' : 's-lo'}">${v}</span>`;
const pill = s => `<span class="pill st-${STCLS[s] || 'new'}">${esc(s)}</span>`;
const TABS = [['home', 'Home', '⌂'], ['jobs', 'Jobs', '◎'], ['ready', 'Approve', '✓'], ['apps', 'Tracker', '≡'], ['more', 'More', '⋯']];
let S = { view: 'home', p: {} };
function nav() {
  const q = D.apps.filter(a => a.status === 'Awaiting Approval').length;
  $('#tabbar').innerHTML = TABS.map(t => `<a href="#/${t[0]}" class="${S.view === t[0] || (t[0] === 'more' && MORE.some(m => m[0] === S.view)) ? 'on' : ''}"><span class="ti">${t[2]}</span>${t[1]}${t[0] === 'ready' && q ? `<span class="badge">${q}</span>` : ''}</a>`).join('');
}
function route() {
  const [v, qs] = (location.hash.slice(2) || 'home').split('?'); S.view = v || 'home'; S.p = Object.fromEntries(new URLSearchParams(qs || ''));
  nav(); $('#ttl').textContent = ({ home: 'JobPilot', jobs: 'Jobs', ready: 'Approve', apps: 'Tracker', more: 'More' })[S.view] || (MORE.find(m => m[0] === S.view)?.[1] || 'JobPilot');
  $('#top .search').style.display = ['jobs', 'apps'].includes(S.view) ? '' : 'none';
  (V[S.view] || V.home)(); window.scrollTo(0, 0);
}
window.addEventListener('hashchange', () => { closeSheet(); route(); });
const go = (v, p = {}) => { const q = new URLSearchParams(p).toString(); location.hash = `#/${v}${q ? '?' + q : ''}`; };
let qT; $('#q').addEventListener('input', () => { clearTimeout(qT); qT = setTimeout(() => (V[S.view] || V.home)(), 150); });

function modal(title, body, onOk, ok = 'Save', danger = false) {
  const m = $('#modal'); m.hidden = false;
  m.innerHTML = `<form class="mbox"><div class="grab"></div><h2>${title}</h2>${body}<div class="btns"><button type="button" class="btn" data-x>Cancel</button><button class="btn ${danger ? 'danger' : 'pri'}" type="submit">${ok}</button></div></form>`;
  const f = $('form', m); $('[data-x]', f).onclick = () => m.hidden = true;
  f.onsubmit = e => { e.preventDefault(); const d = Object.fromEntries(new FormData(f)); $$('input[type=checkbox]', f).forEach(c => d[c.name] = c.checked); try { if (onOk(d) !== false) m.hidden = true; } catch (err) { toast(err.message, 'err'); } };
}
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal') $('#modal').hidden = true; });
const fld = (n, l, a = '') => `<label class="f">${l}<input class="in" name="${n}" ${a}></label>`;
const ta = (n, l, a = '', v = '') => `<label class="f">${l}<textarea class="in" name="${n}" ${a}>${esc(v)}</textarea></label>`;
function sheet(html) { const s = $('#sheet'); s.hidden = false; s.innerHTML = html; s.scrollTop = 0; document.body.style.overflow = 'hidden'; }
function closeSheet() { $('#sheet').hidden = true; document.body.style.overflow = ''; document.body.classList.remove('printing'); }
async function copy(text, label = 'Copied') { try { await navigator.clipboard.writeText(text); toast(label, 'ok'); } catch { modal('Copy', `<textarea class="in" rows="12" readonly>${esc(text)}</textarea><div class="dim small">Press and hold to select all, then copy.</div>`, () => { }, 'Done'); } }
async function share(text, title) { if (navigator.share) { try { await navigator.share({ title, text }); return; } catch { return; } } copy(text); }

/* ---------------- views ---------------- */
const V = {};
const jobItem = j => `<div class="item" data-job="${j.id}">${score(j.sc?.score)}<div class="main"><div class="t1">${esc(j.title)}${j.skillbridge ? '<span class="tag sb">SkillBridge</span>' : ''}${j.sc?.review?.length ? '<span class="tag rv">review</span>' : ''}</div><div class="t2">${esc(j.company)} · ${esc(j.remote && !j.location ? 'Remote' : (j.location || '').split('/')[0] || '—')}${j.salary_min ? ' · ' + money(j.salary_min, j.salary_max) : ''}</div></div><span class="chev">›</span></div>`;
const appItem = a => `<div class="item" data-app="${a.id}">${score(a.score)}<div class="main"><div class="t1">${esc(a.company)}</div><div class="t2">${esc(a.position)}</div></div>${pill(a.status)}</div>`;

V.home = () => {
  const p = D.profile, sent = D.apps.filter(a => SENT.includes(a.status) || a.applied), resp = sent.filter(a => a.history.some(h => ['Recruiter Contacted', 'Interview Scheduled', 'Interview Completed', 'Offer Received', 'Accepted', 'Rejected'].includes(h.s)));
  const iv = sent.filter(a => a.history.some(h => /Interview|Offer|Accepted/.test(h.s))), q = D.apps.filter(a => a.status === 'Awaiting Approval');
  const due = D.apps.filter(a => a.follow && a.follow <= today() && ['Submitted', 'Under Review', 'Recruiter Contacted'].includes(a.status));
  const quiet = D.apps.filter(a => ['Submitted', 'Under Review'].includes(a.status) && a.applied && days(a.applied, today()) >= D.settings.followDays && !a.follow);
  const up = D.events.filter(e => e.at >= today()).sort((a, b) => a.at < b.at ? -1 : 1).slice(0, 3);
  const top = D.jobs.filter(j => !j.dismissed && !D.apps.some(a => a.jobId === j.id)).sort((a, b) => (b.sc?.score ?? -1) - (a.sc?.score ?? -1)).slice(0, 5);
  const sep = p.military.separation_date ? days(today(), p.military.separation_date) : null, sb = availability(p, true);
  const pct = (a, b) => b ? Math.round(100 * a / b) + '%' : '—';
  $('#view').innerHTML = `
  <h1>${p.contact.name ? 'Hi, ' + esc(p.contact.name.split(' ')[0]) : 'Welcome'}</h1>
  ${q.filter(a => a.applyEmail).length ? `<a class="card" href="#/ready" style="display:block;margin:12px 0;border-color:var(--acc);text-decoration:none;color:inherit"><h2 style="margin:0">✉ ${q.filter(a => a.applyEmail).length} applications ready to send</h2><div class="muted small">Written and waiting for you. Tap to review and hit Send →</div></a>` : ''}
  <div class="muted">${sep != null ? `<b class="num">${sep}</b> days to separation${sb ? ` · SkillBridge can start ${fmtDate(sb)} – ${fmtDate(latestStart(p))}` : ''}` : '<a href="#/profile">Set up your profile</a> to unlock scoring and résumés.'}</div>
  ${!p.contact.name ? `<div class="note">Start by loading your profile: tap <b>Paste setup code</b> (from Claude), or fill it in under More → Profile. Everything stays on this phone.</div><div class="btns"><button class="btn pri" data-act="setupcode">Paste setup code</button></div>` : ''}
  <div class="kpis">
    <a class="kpi" href="#/ready"><div class="l">Awaiting approval</div><div class="v num">${q.length}</div><div class="s">ready for you</div></a>
    <a class="kpi" href="#/apps"><div class="l">Applied</div><div class="v num">${sent.length}</div><div class="s">${resp.length} responded</div></a>
    <a class="kpi" href="#/apps"><div class="l">Response rate</div><div class="v num">${pct(resp.length, sent.length)}</div><div class="s">interviews ${pct(iv.length, sent.length)}</div></a>
    <a class="kpi" href="#/jobs"><div class="l">Opportunities</div><div class="v num">${D.jobs.filter(j => !j.dismissed).length}</div><div class="s">${D.jobs.filter(j => !j.dismissed && j.sc?.score >= 70).length} strong matches</div></a>
  </div>
  ${due.length || quiet.length ? `<div class="note warn">${due.length ? `Follow-ups due: ${due.map(a => esc(a.company)).join(', ')}. ` : ''}${quiet.length ? `${quiet.length} application${quiet.length > 1 ? 's have' : ' has'} been quiet ${D.settings.followDays}+ days — open ${quiet.length > 1 ? 'them' : 'it'} to draft a follow-up.` : ''}</div>` : ''}
  ${up.length ? `<h3>Upcoming</h3><div class="list">${up.map(e => `<div class="item" data-ev="${e.id}"><div class="main"><div class="t1">${esc(e.title)}</div><div class="t2">${new Date(e.at).toLocaleString([], { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}${e.where ? ' · ' + esc(e.where) : ''}</div></div></div>`).join('')}</div>` : ''}
  ${D.todos.length ? `<h3>To do</h3><div class="list">${D.todos.map(t => `<label class="item" style="gap:10px"><input type="checkbox" class="chk" data-todo="${t.id}" ${t.done ? 'checked' : ''}><div class="main"><div class="t1" style="white-space:normal;${t.done ? 'text-decoration:line-through;color:var(--t3)' : ''}">${esc(t.text)}</div>${t.due ? `<div class="t2">Due ${fmtDate(t.due)}</div>` : ''}</div></label>`).join('')}</div>` : ''}
  <h3>Best matches</h3><div class="list">${top.map(jobItem).join('') || '<div class="empty">No opportunities yet. Tap <b>Jobs → +</b> to paste a posting, or search connected job boards.</div>'}</div>
  <div class="btns"><button class="btn pri" data-act="addjob">+ Add a job posting</button><button class="btn" data-act="addapp">+ Track an application</button></div>
  <h3>Pipeline</h3><div class="card bars">${STATUSES.filter(s => D.apps.some(a => a.status === s)).map(s => { const n = D.apps.filter(a => a.status === s).length; return `<div class="hb"><span>${esc(s)}</span><div class="tr"><i style="width:${100 * n / D.apps.length}%"></i></div><span class="num">${n}</span></div>`; }).join('') || '<div class="dim">No applications yet.</div>'}</div>`;
};

V.jobs = () => {
  const k = S.p.k || 'all', q = $('#q').value.toLowerCase();
  let js = D.jobs.filter(j => !j.dismissed);
  if (k === 'sb') js = js.filter(j => j.skillbridge); else if (k === 'civ') js = js.filter(j => !j.skillbridge); else if (k === '70') js = js.filter(j => j.sc?.score >= 70); else if (k === 'rv') js = js.filter(j => j.sc?.review?.length);
  if (q) js = js.filter(j => (j.title + ' ' + j.company + ' ' + j.location).toLowerCase().includes(q));
  js.sort((a, b) => (b.sc?.score ?? -1) - (a.sc?.score ?? -1));
  $('#view').innerHTML = `<div class="chips">${[['all', 'All'], ['sb', 'SkillBridge'], ['civ', 'Civilian'], ['70', '70+'], ['rv', 'Needs review']].map(([v, l]) => `<a class="chip ${k === v ? 'on' : ''}" href="#/jobs?k=${v}">${l}</a>`).join('')}</div>
  <div class="btns" style="margin-top:0"><button class="btn pri" data-act="addjob">+ Add posting</button><button class="btn" data-act="addsb">+ SkillBridge</button><button class="btn" data-act="search">⟳ Search</button><button class="btn" data-act="dirsync">⟳ Directory</button></div>
  <div class="dim" style="margin:4px 2px 8px">${js.length} opportunities</div>
  <div class="list">${js.map(jobItem).join('') || '<div class="empty">Nothing here. Paste a posting from LinkedIn, Indeed or a company site — JobPilot scores it instantly.</div>'}</div>
  ${D.jobs.some(j => j.dismissed) ? `<div class="btns"><button class="btn ghost" data-act="undismiss">Show ${D.jobs.filter(j => j.dismissed).length} dismissed</button></div>` : ''}`;
};

V.ready = () => {
  const q = D.apps.filter(a => a.status === 'Awaiting Approval' || a.status === 'Preparing Application').sort((x, y) => (y.score ?? 0) - (x.score ?? 0));
  const em = q.filter(a => a.applyEmail).length, left = D.jobs.filter(j => !j.dismissed && EMAIL_RE.test(j.contact || '') && !D.apps.some(a => a.jobId === j.id)).length;
  $('#view').innerHTML = `<div class="card"><h2>Résumé PDF</h2><div class="muted small">${D.settings.resumeName ? '✓ ' + esc(D.settings.resumeName) + ' — attached to email applications' : 'Pick your résumé PDF once so it can be attached to every email application.'}</div>
  <div class="btns"><button class="btn ${D.settings.resumeName ? '' : 'pri'}" data-act="pickresume">${D.settings.resumeName ? 'Replace' : 'Choose résumé PDF'}</button></div></div>
  <div class="btns">${left ? `<button class="btn pri" data-act="prepbatch">Prepare ${Math.min(left, 999)} more email application${left === 1 ? '' : 's'}</button>` : ''}</div>
  <h3>✉ Ready to send by email · ${em}</h3><div class="dim small" style="margin:0 2px 8px">Each one has the email and cover letter written. Open it, read it, hit Send.</div>
  <div class="list">${q.filter(a => a.applyEmail).map(a => appItem(a).replace('</div></div>', ' · ' + esc(a.applyEmail) + '</div></div>')).join('') || '<div class="empty">Nothing here yet.</div>'}</div>
  ${q.some(a => !a.applyEmail) ? `<h3>Apply on the company site · ${q.length - em}</h3><div class="list">${q.filter(a => !a.applyEmail).map(appItem).join('')}</div>` : ''}`;
};

V.apps = () => {
  const st = S.p.s || '', q = $('#q').value.toLowerCase(), groups = { '': 'All', active: 'Active', Submitted: 'Submitted', Interview: 'Interviews', closed: 'Closed' };
  let as = D.apps;
  if (st === 'active') as = as.filter(a => !['Rejected', 'Withdrawn', 'Accepted', 'Not Qualified'].includes(a.status));
  else if (st === 'Interview') as = as.filter(a => /Interview|Offer/.test(a.status)); else if (st === 'closed') as = as.filter(a => ['Rejected', 'Withdrawn', 'Accepted', 'Not Qualified'].includes(a.status));
  else if (st) as = as.filter(a => a.status === st);
  if (q) as = as.filter(a => (a.company + ' ' + a.position).toLowerCase().includes(q));
  as = [...as].sort((a, b) => (b.updated || '') > (a.updated || '') ? 1 : -1);
  $('#view').innerHTML = `<div class="chips">${Object.entries(groups).map(([v, l]) => `<a class="chip ${st === v ? 'on' : ''}" href="#/apps?s=${v}">${l}</a>`).join('')}</div>
  <div class="btns" style="margin-top:0"><button class="btn pri" data-act="addapp">+ Track application</button><button class="btn" data-act="export">Export CSV</button></div>
  <div class="list">${as.map(appItem).join('') || '<div class="empty">No applications here.</div>'}</div>`;
};

const MORE = [['profile', 'Profile & résumé', '▣'], ['interviews', 'Interviews', '◷'], ['watchlist', 'Company watchlist', '★'], ['scoring', 'Scoring weights', '⚖'], ['backup', 'Backup & data', '⇪']];
V.more = () => {
  $('#view').innerHTML = `<div class="list">${MORE.map(m => `<a class="item" href="#/${m[0]}"><span style="width:24px;text-align:center">${m[2]}</span><div class="main"><div class="t1">${m[1]}</div></div><span class="chev">›</span></a>`).join('')}</div>
  <div class="note">Your data is saved only on this phone, in this app. Use <b>Backup &amp; data</b> now and then — deleting the home-screen app erases it.</div>
  <div class="dim small" style="text-align:center;margin-top:20px">JobPilot for iPhone · works offline</div>`;
};

V.profile = () => {
  const p = D.profile, b = p.experience.flatMap((e, ei) => e.bullets.map((x, bi) => ({ ...x, ei, bi, role: e.title || 'Role' })));
  $('#view').innerHTML = `<form id="pf">
  <div class="note">Only <b>verified</b> bullets (ticked) are used in résumés and cover letters. Nothing is invented.</div>
  <h3>Contact</h3>${['name', 'email', 'phone', 'city', 'linkedin'].map(k => `<label class="f">${k[0].toUpperCase() + k.slice(1)}<input class="in" data-p="contact.${k}" value="${esc(p.contact[k])}" ${k === 'email' ? 'type="email"' : k === 'phone' ? 'type="tel"' : ''}></label>`).join('')}
  <h3>Service</h3><div class="two"><label class="f">Rank<input class="in" data-p="military.rank" value="${esc(p.military.rank)}"></label><label class="f">AFSC<input class="in" data-p="military.afsc" value="${esc(p.military.afsc)}"></label></div>
  <label class="f">Specialty title<input class="in" data-p="military.afsc_title" value="${esc(p.military.afsc_title)}" placeholder="Logistics Plans"></label>
  <div class="two"><label class="f">Service start (YYYY-MM)<input class="in" data-p="military.service_start" value="${esc(p.military.service_start)}" placeholder="2021-11"></label><label class="f">Separation date<input class="in" type="date" data-p="military.separation_date" value="${esc(p.military.separation_date)}"></label></div>
  <div class="two"><label class="f">Clearance<select class="in" data-p="clearance.level">${['', 'Secret', 'Top Secret', 'TS/SCI'].map(o => `<option ${o === p.clearance.level ? 'selected' : ''}>${o}</option>`).join('')}</select></label>
  <label class="f">Confirmed active?<select class="in" data-p="clearance.verified"><option value="">Not yet</option><option value="1" ${p.clearance.verified ? 'selected' : ''}>Yes</option></select></label></div>
  <h3>Education</h3><label class="f">Degree<input class="in" data-p="education.0.degree" value="${esc(p.education[0]?.degree)}"></label><div class="two"><label class="f">School<input class="in" data-p="education.0.school" value="${esc(p.education[0]?.school)}"></label><label class="f">Expected<input class="in" data-p="education.0.expected" value="${esc(p.education[0]?.expected)}"></label></div>
  <h3>Current role</h3><label class="f">Title<input class="in" data-p="experience.0.title" value="${esc(p.experience[0]?.title)}"></label><div class="two"><label class="f">Organization<input class="in" data-p="experience.0.org" value="${esc(p.experience[0]?.org)}"></label><label class="f">Location<input class="in" data-p="experience.0.location" value="${esc(p.experience[0]?.location)}"></label></div>
  <div class="two"><label class="f">Start<input class="in" data-p="experience.0.start" value="${esc(p.experience[0]?.start)}"></label><label class="f">End<input class="in" data-p="experience.0.end" value="${esc(p.experience[0]?.end)}"></label></div>
  <h3>Résumé bullets</h3>${b.map(x => `<div class="card" style="padding:10px"><div class="row" style="align-items:flex-start;flex-wrap:nowrap"><input type="checkbox" class="chk" data-bv="${x.ei}.${x.bi}" ${x.verified ? 'checked' : ''} style="margin-top:10px"><textarea class="in" rows="2" data-bt="${x.ei}.${x.bi}" style="min-height:60px">${esc(x.text)}</textarea></div><div class="row dim small" style="margin-top:4px"><span class="grow">${esc(x.role)} · ${x.verified ? 'verified' : 'not verified — not used'}</span><button type="button" class="btn ghost sm" data-delb="${x.ei}.${x.bi}">Remove</button></div></div>`).join('') || '<div class="dim">No bullets yet.</div>'}
  <div class="btns"><button type="button" class="btn" data-act="addbullet">+ Add bullet</button><button type="button" class="btn" data-act="importres">Paste résumé</button></div>
  <h3>Skills (comma separated)</h3><textarea class="in" data-p="skills" rows="3">${esc(p.skills.join(', '))}</textarea>
  <h3>Certifications you hold (comma separated)</h3><input class="in" data-p="certifications" value="${esc(p.certifications.join(', '))}">
  <h3>Summary (optional)</h3><textarea class="in" data-p="summary" placeholder="Left blank, one is written from your verified facts.">${esc(p.summary)}</textarea>
  <h3>Preferences</h3><label class="f">Target locations (comma separated)<input class="in" data-p="prefs.locations" value="${esc(p.prefs.locations.join(', '))}"></label>
  <label class="f">Minimum salary<input class="in" type="number" inputmode="numeric" data-p="prefs.min_salary" value="${esc(p.prefs.min_salary ?? '')}"></label>
  <button class="btn pri full" type="submit">Save profile</button></form>`;
  $('#pf').onsubmit = e => { e.preventDefault(); collectProfile(); rescoreAll(); toast('Profile saved · jobs re-scored', 'ok'); };
};
function collectProfile() {
  const p = D.profile;
  $$('[data-p]').forEach(i => { const ks = i.dataset.p.split('.'); let o = p; ks.slice(0, -1).forEach(k => o = o[k] = o[k] ?? {}); let v = i.value;
    if (['skills', 'certifications', 'prefs.locations'].includes(i.dataset.p)) v = v.split(',').map(s => s.trim()).filter(Boolean);
    else if (i.dataset.p === 'clearance.verified') v = !!v; else if (i.dataset.p === 'prefs.min_salary') v = v ? +v : null; o[ks.at(-1)] = v; });
  $$('[data-bt]').forEach(i => { const [e, b] = i.dataset.bt.split('.').map(Number); p.experience[e].bullets[b].text = i.value.trim(); });
  $$('[data-bv]').forEach(i => { const [e, b] = i.dataset.bv.split('.').map(Number); p.experience[e].bullets[b].verified = i.checked; });
  p.experience.forEach(e => e.bullets = e.bullets.filter(b => b.text)); save();
}

V.interviews = () => {
  const ev = [...D.events].sort((a, b) => a.at < b.at ? -1 : 1), up = ev.filter(e => e.at.slice(0, 10) >= today()), past = ev.filter(e => e.at.slice(0, 10) < today());
  const it = e => `<div class="item" data-ev="${e.id}"><div style="width:58px;text-align:center"><div class="dim small">${new Date(e.at).toLocaleDateString([], { month: 'short' })}</div><div style="font-size:22px;font-weight:700">${new Date(e.at).getDate()}</div></div><div class="main"><div class="t1">${esc(e.title)}</div><div class="t2">${new Date(e.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}${e.where ? ' · ' + esc(e.where) : ''}${e.appId ? ' · ' + esc(D.apps.find(a => a.id === e.appId)?.company || '') : ''}</div></div></div>`;
  $('#view').innerHTML = `<div class="btns" style="margin-top:0"><button class="btn pri" data-act="addevent">+ Add interview</button></div><h3>Upcoming</h3><div class="list">${up.map(it).join('') || '<div class="empty">Nothing scheduled.</div>'}</div>${past.length ? `<h3>Past</h3><div class="list">${past.reverse().map(it).join('')}</div>` : ''}`;
};

V.watchlist = () => {
  $('#view').innerHTML = `<div class="note">Companies with a <b>Greenhouse</b> or <b>Lever</b> board can be searched right from the phone. Others are quick links — open them, copy a posting, and paste it into Jobs.</div>
  <div class="btns" style="margin-top:0"><button class="btn pri" data-act="addco">+ Add company</button><button class="btn" data-act="search">⟳ Search boards</button></div>
  <div class="list">${D.companies.map(c => `<div class="item"><div class="main"><div class="t1">${esc(c.name)}</div><div class="t2">${c.ats ? `${esc(c.ats)}: ${esc(c.slug)} · ${esc(c.lastResult || 'not searched yet')}` : safeUrl(c.url) ? `<a href="${esc(c.url)}" target="_blank" rel="noopener">Open careers site ↗</a>` : 'link'}</div></div><button class="btn ghost sm" data-delco="${c.id}">✕</button></div>`).join('')}</div>`;
};

V.scoring = () => {
  const w = D.settings.weights;
  $('#view').innerHTML = `<div class="card"><h2>What matters most</h2><div class="dim small" style="margin-bottom:8px">Relative weights. Missing <i>preferred</i> qualifications only cost a little; missing <i>required</i> ones cost more and are listed.</div>
  ${Object.keys(DEFAULT_WEIGHTS).map(k => `<div class="sl"><span class="muted">${k.replace('_', ' ')}</span><input type="range" min="0" max="30" value="${w[k]}" data-w="${k}"><span class="num" data-wv="${k}">${w[k]}</span></div>`).join('')}</div>
  <div class="card"><label class="f">SkillBridge: max days before separation a program may start<input class="in" type="number" inputmode="numeric" id="sbd" value="${D.settings.sbDays}"></label><div class="dim small">Last 180 days of service.</div><label class="f" style="margin-top:10px">Max SkillBridge length for your rank (days)<input class="in" type="number" inputmode="numeric" id="sbm" value="${D.settings.sbMaxLen}"></label><div class="dim small">Air Force policy effective 31 Mar 2026: E-1 to E-5 max 120 days, approved by your first field-grade commander. Confirm with your TAP/Education office.</div>
  <label class="f" style="margin-top:10px">Remind me to follow up after (days)<input class="in" type="number" inputmode="numeric" id="fud" value="${D.settings.followDays}"></label></div>
  <div class="btns"><button class="btn" data-act="resetw">Reset</button><button class="btn pri" data-act="savew">Save & re-score</button></div>`;
};

V.backup = () => {
  const size = new Blob([JSON.stringify(D)]).size;
  $('#view').innerHTML = `<div class="card"><h2>Backup</h2><div class="muted small">${D.jobs.length} jobs · ${D.apps.length} applications · ${(size / 1024).toFixed(0)} KB on this phone</div>
  <div class="btns"><button class="btn pri" data-act="backup">Save backup</button><button class="btn" data-act="restore">Restore</button><button class="btn" data-act="setupcode">Paste setup code</button></div><div class="dim small">"Save backup" opens the share sheet — save it to Files or AirDrop it to yourself.</div></div>
  <div class="card"><h2 style="color:var(--bad)">Erase everything</h2><div class="muted small">Deletes all jobs, applications, notes and your profile from this phone.</div><div class="btns"><button class="btn danger" data-act="wipe">Erase all data…</button></div></div>`;
};

/* ---------------- detail sheets ---------------- */
function openJob(id) {
  const j = D.jobs.find(x => x.id === id); if (!j) return; const b = j.sc || scoreJob(j), app = D.apps.find(a => a.jobId === j.id);
  sheet(`<div class="sh"><div class="tt">${esc(j.title)}<span class="dim">${esc(j.company)} · ${esc(j.location || (j.remote ? 'Remote' : ''))}</span></div>${score(b.score)}<button class="x" data-close>✕</button></div>
  <div class="btns">${app ? `<button class="btn" data-openapp="${app.id}">Open application · ${esc(app.status)}</button>` : `<button class="btn pri" data-prep="${j.id}">Prepare application</button>`}${safeUrl(j.url) ? `<a class="btn" href="${esc(j.url)}" target="_blank" rel="noopener">Posting ↗</a>` : ''}</div>
  <div class="note ${b.verdict === 'Not Qualified' ? 'bad' : ''}">${esc(b.summary)}</div>${b.review.length ? `<div class="note warn">Check yourself: ${b.review.map(esc).join(' · ')}</div>` : ''}
  ${j.skillbridge ? `<h3>SkillBridge details</h3><div class="two"><label class="f">Start<input class="in" type="date" id="sbs" value="${esc(j.sbStart || '')}"></label><label class="f">End<input class="in" type="date" id="sbe" value="${esc(j.sbEnd || '')}"></label></div>
    <label class="f">Listed in the official DoD SkillBridge directory?<select class="in" id="sba"><option value="">Not checked yet</option><option value="1" ${j.sbAuth === true ? 'selected' : ''}>Yes — I verified it</option><option value="0" ${j.sbAuth === false ? 'selected' : ''}>No</option></select></label>
    <button class="btn full" data-sbsave="${j.id}">Save & re-score</button>` : ''}
  <h3>Why this score</h3>${Object.keys(b.factors).filter(k => b.weights[k]).map(k => `<div class="factor"><div class="fr"><span class="nm">${k.replace('_', ' ')}</span><div class="bar"><i style="width:${b.factors[k] * 100}%"></i></div><span class="num">${Math.round(b.factors[k] * 100)}</span></div><div class="why">${esc(b.reasons[k])}</div></div>`).join('')}
  <h3>Posting</h3>${j.description ? `<div class="desc">${esc(j.description)}</div>` : '<div class="dim">No description saved.</div>'}
  <div class="btns"><button class="btn" data-editjob="${j.id}">Edit</button><button class="btn ghost" data-dismiss="${j.id}">${j.dismissed ? 'Restore' : 'Dismiss'}</button><button class="btn ghost danger" data-deljob="${j.id}">Delete</button></div>`);
}
function openApp(id) {
  const a = D.apps.find(x => x.id === id); if (!a) return; const job = D.jobs.find(j => j.id === a.jobId);
  const quiet = ['Submitted', 'Under Review'].includes(a.status) && a.applied && days(a.applied, today()) >= D.settings.followDays;
  sheet(`<div class="sh"><div class="tt">${esc(a.position)}<span class="dim">${esc(a.company)}${a.location ? ' · ' + esc(a.location) : ''}</span></div>${score(a.score)}<button class="x" data-close>✕</button></div>
  <label class="f">Status<select class="in" id="stsel">${STATUSES.map(s => `<option ${s === a.status ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select></label>
  <div class="dim small">Last confirmed ${ago(a.verified)}. Statuses change only when you confirm them.</div>
  ${a.status === 'Awaiting Approval' && a.applyEmail ? `<div class="card" style="margin-top:12px;border-color:var(--acc)"><h2>Ready to send</h2>
    <div class="muted small">To: <b>${esc(a.applyEmail)}</b><br>Subject: ${esc(a.emailSubject)}</div>
    <textarea class="in" id="ebody" rows="12" style="font-size:14px;margin-top:8px">${esc(a.emailBody)}</textarea>
    <div class="btns">${D.settings.resumeName ? `<button class="btn pri" data-send="share" data-id="${a.id}">✉ Send with résumé</button><button class="btn" data-send="mail" data-id="${a.id}">Open in Mail</button>` : `<button class="btn pri" data-send="mail" data-id="${a.id}">✉ Open in Mail</button><button class="btn" data-act="pickresume">Add résumé PDF</button>`}</div>
    <div class="dim small">${D.settings.resumeName ? '“Send with résumé” opens the share sheet with your PDF attached — pick Mail and paste the address (already copied). “Open in Mail” fills in To and Subject; attach the résumé from Files.' : 'Mail opens with everything filled in. Tap the attachment icon to add your résumé.'} SkillBridge still needs your commander's approval before you start.</div></div>` :
  a.status === 'Awaiting Approval' ? `<div class="card" style="margin-top:12px;border-color:var(--acc)"><h2>Ready to apply</h2><ol class="muted" style="padding-left:18px;margin:0 0 8px">
    <li>Check the tailored résumé and cover letter below.</li><li>Open the application${safeUrl(a.url) ? '' : ' on the employer\'s site'} and fill it in. Answer work-authorization, veteran, disability, clearance and salary questions yourself.</li><li>When the site confirms it, tap <b>I submitted it</b>.</li></ol>
    <div class="btns">${safeUrl(a.url) ? `<a class="btn" href="${esc(a.url)}" target="_blank" rel="noopener">Open application ↗</a>` : ''}<button class="btn pri" data-submitted="${a.id}">I submitted it</button></div></div>` : ''}
  ${quiet ? `<div class="note warn">Quiet for ${days(a.applied, today())} days — a short follow-up often helps.</div>` : ''}
  <h3>Documents</h3><div class="btns" style="margin-top:0"><button class="btn" data-doc="resume" data-id="${a.id}">Résumé</button><button class="btn" data-doc="cover" data-id="${a.id}">Cover letter</button><button class="btn" data-doc="follow" data-id="${a.id}">Follow-up email</button>${a.outreach ? `<button class="btn" data-doc="outreach" data-id="${a.id}">Outreach email</button>` : ''}</div>
  ${a.notes ? `<h3>Notes</h3><div class="out">${esc(a.notes)}</div>` : ''}
  ${job ? `<div class="dim small">Tailored to the posting from your verified profile. <a href="#" data-regen="${a.id}">Regenerate</a></div>` : ''}
  <h3>Details</h3><form id="af">${[['applied', 'Applied on', 'date'], ['salary', 'Salary range'], ['url', 'Application / posting link', 'url'], ['recruiter', 'Recruiter'], ['recruiterEmail', 'Recruiter email', 'email'], ['recruiterPhone', 'Recruiter phone', 'tel'], ['follow', 'Follow-up date', 'date']]
    .map(([k, l, t]) => `<label class="f">${l}<input class="in" name="${k}" type="${t || 'text'}" value="${esc(a[k] || '')}"></label>`).join('')}${ta('notes', 'Notes', 'rows="4"', a.notes || '')}<button class="btn full" type="submit">Save details</button></form>
  <h3>History</h3><div class="tl">${a.history.map((h, i) => `<div class="${i === a.history.length - 1 ? 'last' : ''}"><b>${esc(h.s)}</b> <span class="dim">· ${fmtDate(h.at)}</span><div class="dim small">${esc(h.ev || '')}</div></div>`).join('')}</div>
  <div class="btns"><button class="btn" data-act="addevent" data-app="${a.id}">+ Interview</button>${job ? `<button class="btn" data-openjob="${job.id}">View posting</button>` : ''}<button class="btn ghost danger" data-delapp="${a.id}">Delete</button></div>`);
  $('#stsel').onchange = e => { const s = e.target.value; e.target.value = a.status;
    modal(`Change to “${esc(s)}”?`, fld('ev', 'What confirms it? (portal, email, call…)', 'required'), d => { setStatus(a, s, d.ev); toast('Status updated', 'ok'); openApp(a.id); route(); }, 'Confirm'); };
  const eb = $('#ebody'); if (eb) eb.oninput = () => { a.emailBody = eb.value; save(); };
  $('#af').onsubmit = e => { e.preventDefault(); Object.assign(a, Object.fromEntries(new FormData(e.target))); a.updated = nowIso(); save(); toast('Saved', 'ok'); };
}
function openDoc(a, kind) {
  const job = D.jobs.find(j => j.id === a.jobId) || { company: a.company, title: a.position, description: a.notes || '', skillbridge: a.skillbridge };
  if (kind === 'resume') a.resume = a.resume || resumeText(tailor(job)); if (kind === 'cover') a.cover = a.cover || coverLetter(job); save();
  const text = kind === 'resume' ? a.resume : kind === 'cover' ? a.cover : kind === 'outreach' ? a.outreach : followUp(a), title = { resume: 'Résumé', cover: 'Cover letter', follow: 'Follow-up email', outreach: 'Outreach email' }[kind];
  sheet(`<div class="sh noprint"><div class="tt">${title}<span class="dim">${esc(a.company)} · ${esc(a.position)}</span></div><button class="x" data-close>✕</button></div>
  ${kind === 'follow' && a.recruiterEmail ? `<div class="muted small">To: ${esc(a.recruiterEmail)}</div>` : ''}
  <div class="btns noprint"><button class="btn pri" data-copy>Copy</button><button class="btn" data-share>Share</button>${!['follow', 'outreach'].includes(kind) ? '<button class="btn" data-print>PDF / Print</button>' : ''}</div>
  ${['follow', 'outreach'].includes(kind) ? '<div class="dim small noprint">Copy it into your email app. JobPilot never sends anything on its own.</div>' : `<div class="dim small noprint">Edit below if needed — changes are saved with this application.</div>`}
  <textarea class="in noprint" id="doctext" rows="22" style="font-size:14px">${esc(text)}</textarea><div id="print" hidden></div>`);
  const tx = $('#doctext'); tx.oninput = () => { if (kind !== 'follow') { a[kind] = tx.value; save(); } };
  $('[data-copy]').onclick = () => copy(tx.value); $('[data-share]').onclick = () => share(tx.value, title);
  const pb = $('[data-print]'); if (pb) pb.onclick = () => { const pr = $('#print'), lines = tx.value.split('\n');
    pr.innerHTML = `<h1>${esc(lines[0])}</h1><p>${esc(lines[1] || '')}</p>` + lines.slice(2).map(l => /^[A-Z][A-Z ]{3,}$/.test(l.trim()) ? `<h4>${esc(l)}</h4>` : l.startsWith('• ') ? `<ul><li>${esc(l.slice(2))}</li></ul>` : l.trim() ? `<p>${esc(l)}</p>` : '').join('');
    pr.hidden = false; tx.hidden = true; setTimeout(() => { try { window.print(); } catch { toast('Use Share → Print to save as PDF', 'err'); } setTimeout(() => { pr.hidden = true; tx.hidden = false; }, 500); }, 100); };
}

/* ---------------- actions ---------------- */
const A = {
  addjob: () => modal('Add a job posting', `${fld('company', 'Company', 'required')}${fld('title', 'Job title', 'required')}${fld('location', 'Location', 'placeholder="Austin, TX or Remote"')}${fld('url', 'Link (optional)', 'type="url" placeholder="https://…"')}${ta('description', 'Paste the full posting — requirements help the score', 'rows="8"')}`,
    d => { const dup = findJob(d.company, d.title, d.url); if (dup) { toast('Already in your list', 'err'); openJob(dup.id); return; } const j = addJob({ ...d, source: 'pasted' }); route(); openJob(j.id); }, 'Add & score'),
  addsb: () => modal('Add a SkillBridge program', `${fld('company', 'Organization', 'required')}${fld('title', 'Program / role', 'required')}${fld('location', 'Location')}${fld('url', 'Link', 'type="url"')}<div class="two">${fld('sbStart', 'Start', 'type="date"')}${fld('sbEnd', 'End', 'type="date"')}</div>
    <label class="f">In the official DoD SkillBridge directory?<select class="in" name="sbAuth"><option value="">Not checked yet</option><option value="1">Yes — verified</option><option value="0">No</option></select></label>${ta('description', 'Description / requirements', 'rows="6"')}`,
    d => { d.sbAuth = d.sbAuth === '' ? null : d.sbAuth === '1'; const j = addJob({ ...d, skillbridge: true, source: 'skillbridge' }); route(); openJob(j.id); }, 'Add & score'),
  addapp: () => modal('Track an application', `${fld('company', 'Company', 'required')}${fld('position', 'Position', 'required')}${fld('location', 'Location')}${fld('applied', 'Applied on', `type="date" value="${today()}"`)}
    <label class="f">Status<select class="in" name="status">${STATUSES.map(s => `<option ${s === 'Submitted' ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select></label>${fld('url', 'Link', 'type="url"')}${ta('notes', 'Notes', 'rows="3"')}`,
    d => { const a = addApp(d, 'Added by you'); route(); openApp(a.id); }, 'Add'),
  addevent: el => modal('Add interview', `${fld('title', 'Title', 'required value="Interview"')}${fld('at', 'When', 'type="datetime-local" required')}${fld('where', 'Where / link')}
    <label class="f">Application<select class="in" name="appId"><option value="">—</option>${D.apps.map(a => `<option value="${a.id}" ${el?.dataset?.app === a.id ? 'selected' : ''}>${esc(a.company)} — ${esc(a.position)}</option>`).join('')}</select></label>`,
    d => { D.events.push({ id: uid(), ...d }); const a = D.apps.find(x => x.id === d.appId); if (a && !/Interview|Offer|Accepted/.test(a.status)) setStatus(a, 'Interview Scheduled', 'Interview added: ' + d.at.replace('T', ' ')); save(); toast('Interview added', 'ok'); closeSheet(); route(); }, 'Add'),
  addco: () => modal('Add company', `${fld('name', 'Company', 'required')}<label class="f">Job board<select class="in" name="ats"><option value="">None — just a link</option><option value="greenhouse">Greenhouse</option><option value="lever">Lever</option></select></label>${fld('slug', 'Board name (from its URL)', 'placeholder="e.g. andurilindustries"')}${fld('url', 'Careers link', 'type="url"')}<div class="dim small">The board name is in the job link: job-boards.greenhouse.io/<b>name</b>/… or jobs.lever.co/<b>name</b>/…</div>`,
    d => { D.companies.unshift({ id: uid(), name: d.name, ats: d.ats || null, slug: d.slug || null, url: d.url }); save(); route(); }, 'Add'),
  search: () => searchAll(),
  dirsync: () => syncDirectory(true),
  pickresume: () => pickResume(),
  prepbatch: () => prepareBatch(999),
  setupcode: () => modal('Paste your setup code', ta('code', 'Paste the setup code from Claude (it starts with jp1. or eyJ). Pasting the whole message is fine.', 'rows="6" required'), d => {
    // The code may arrive wrapped across lines and surrounded by other words: try the longest run of tokens that decodes.
    const tok = d.code.split(/\s+/).filter(Boolean), i0 = tok.findIndex(t => /(jp1\.|eyJ)[\w\-+/=%]{20,}/.test(t));
    if (i0 < 0) { toast('No setup code found in that text', 'err'); return false; }
    const m0 = tok[i0].search(/jp1\.|eyJ/); tok[i0] = tok[i0].slice(m0);
    (async () => { for (let n = tok.length - i0; n >= 1; n--) { const c = tok.slice(i0, i0 + n).join('').replace(/[^\w\-+/=%.]+$/, '');
      try { await decodeSetup(c); await importSetup(c); toast('Imported into JobPilot', 'ok'); go('home'); route(); return; } catch { } }
      toast('That code is damaged — copy it again', 'err'); })(); }, 'Import'),
  undismiss: () => { D.jobs.forEach(j => j.dismissed = false); save(); route(); },
  addbullet: () => { collectProfile(); D.profile.experience[0].bullets.push({ text: 'New bullet — edit me', verified: false }); save(); V.profile(); },
  importres: () => modal('Paste your résumé', ta('text', 'Bullet lines (•, -, *) come in as unverified bullets. Tick the accurate ones.', 'rows="12" required'), d => {
    collectProfile(); const p = D.profile, ex = new Set(p.experience.flatMap(e => e.bullets.map(b => b.text)));
    const em = d.text.match(/[\w.+-]+@[\w-]+\.[\w.]+/), ph = d.text.match(/\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}/); if (em && !p.contact.email) p.contact.email = em[0]; if (ph && !p.contact.phone) p.contact.phone = ph[0];
    const bl = d.text.split('\n').filter(l => /^\s*[•\-*–·]\s+\S/.test(l)).map(l => l.replace(/^[\s•\-*–·]+/, '').trim()).filter(t => !ex.has(t));
    p.experience[0].bullets.push(...bl.map(text => ({ text, verified: false }))); save(); V.profile(); toast(`${bl.length} bullets imported — tick the accurate ones`, 'ok'); }, 'Import'),
  savew: () => { $$('[data-w]').forEach(i => D.settings.weights[i.dataset.w] = +i.value); D.settings.sbDays = +$('#sbd').value || 180; D.settings.sbMaxLen = +$('#sbm').value || 120; D.settings.followDays = +$('#fud').value || 14; rescoreAll(); toast('Saved · all jobs re-scored', 'ok'); },
  resetw: () => { D.settings.weights = { ...DEFAULT_WEIGHTS }; save(); V.scoring(); },
  export: () => { const cols = ['company', 'position', 'status', 'location', 'salary', 'applied', 'score', 'url', 'recruiter', 'recruiterEmail', 'follow', 'notes'];
    const csv = [cols.join(','), ...D.apps.map(a => cols.map(c => `"${String(a[c] ?? '').replace(/"/g, '""')}"`).join(','))].join('\n'); shareFile(csv, 'jobpilot-applications.csv', 'text/csv'); },
  backup: () => shareFile(JSON.stringify(D, null, 1), `jobpilot-backup-${today()}.json`, 'application/json'),
  restore: () => { const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json'; i.onchange = async () => { try { const d = JSON.parse(await i.files[0].text()); if (!d.profile || !Array.isArray(d.apps)) throw new Error('Not a JobPilot backup');
    modal('Restore this backup?', `<div class="muted">${d.apps.length} applications, ${d.jobs.length} jobs. This replaces what's on the phone now.</div>`, () => { D = d; saveNow(); toast('Restored', 'ok'); route(); }, 'Restore', true); } catch (e) { toast(e.message, 'err'); } }; i.click(); },
  wipe: () => modal('Erase all data?', `<div class="note bad">This permanently deletes everything in JobPilot on this phone. Type ERASE to confirm.</div>${fld('c', 'Confirmation', 'required autocomplete="off"')}`,
    d => { if (d.c !== 'ERASE') { toast('Type ERASE to confirm', 'err'); return false; } localStorage.removeItem(KEY); load(); saveNow(); toast('All data erased', 'ok'); go('home'); }, 'Erase', true),
};
async function shareFile(text, name, type) {
  const f = new File([text], name, { type });
  if (navigator.canShare && navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f], title: name }); return; } catch { return; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = name; document.body.append(a); a.click(); a.remove();
}

document.addEventListener('click', e => {
  const t = e.target, g = s => t.closest(s);
  let el;
  if ((el = g('[data-act]'))) { e.preventDefault(); A[el.dataset.act]?.(el); return; }
  if ((el = g('[data-close]'))) { closeSheet(); return; }
  if ((el = g('[data-job]')) || (el = g('[data-openjob]'))) { openJob(el.dataset.job || el.dataset.openjob); return; }
  if ((el = g('[data-app]')) || (el = g('[data-openapp]'))) { openApp(el.dataset.app || el.dataset.openapp); return; }
  if ((el = g('[data-prep]'))) { try { const a = prepare(D.jobs.find(j => j.id === el.dataset.prep)); toast('Prepared — résumé & cover letter tailored', 'ok'); route(); openApp(a.id); } catch (err) { toast(err.message, 'err'); } return; }
  if ((el = g('[data-send]'))) { const a = D.apps.find(x => x.id === el.dataset.id); sendApp(a, el.dataset.send); return; }
  if ((el = g('[data-submitted]'))) { const a = D.apps.find(x => x.id === el.dataset.submitted); modal('Mark as submitted?', fld('ev', 'Confirmation (number, email subject, or “site confirmed”)', 'required'), d => { setStatus(a, 'Submitted', d.ev); toast('Marked submitted', 'ok'); openApp(a.id); route(); }, 'Mark submitted'); return; }
  if ((el = g('[data-doc]'))) { openDoc(D.apps.find(x => x.id === el.dataset.id), el.dataset.doc); return; }
  if ((el = g('[data-regen]'))) { e.preventDefault(); const a = D.apps.find(x => x.id === el.dataset.regen); delete a.resume; const jj = D.jobs.find(j => j.id === a.jobId); a.cover = jj ? coverLetter(jj) : a.cover; if (jj) emailize(a, jj); save(); toast('Regenerated from your current profile', 'ok'); openApp(a.id); return; }
  if ((el = g('[data-dismiss]'))) { const j = D.jobs.find(x => x.id === el.dataset.dismiss); j.dismissed = !j.dismissed; save(); closeSheet(); route(); return; }
  if ((el = g('[data-deljob]'))) { const id = el.dataset.deljob; modal('Delete this job?', '', () => { D.jobs = D.jobs.filter(j => j.id !== id); save(); closeSheet(); route(); }, 'Delete', true); return; }
  if ((el = g('[data-delapp]'))) { const id = el.dataset.delapp; modal('Delete this application and its history?', '', () => { D.apps = D.apps.filter(a => a.id !== id); D.events = D.events.filter(v => v.appId !== id); save(); closeSheet(); route(); }, 'Delete', true); return; }
  if ((el = g('[data-delco]'))) { D.companies = D.companies.filter(c => c.id !== el.dataset.delco); save(); route(); return; }
  if ((el = g('[data-delb]'))) { collectProfile(); const [ei, bi] = el.dataset.delb.split('.').map(Number); D.profile.experience[ei].bullets.splice(bi, 1); save(); V.profile(); return; }
  if ((el = g('[data-ev]'))) { const ev = D.events.find(x => x.id === el.dataset.ev); modal(esc(ev.title), `<div class="muted">${new Date(ev.at).toLocaleString()}${ev.where ? '<br>' + esc(ev.where) : ''}</div>`, () => { D.events = D.events.filter(x => x.id !== ev.id); save(); route(); }, 'Delete', true); return; }
  if ((el = g('[data-sbsave]'))) { const j = D.jobs.find(x => x.id === el.dataset.sbsave); j.sbStart = $('#sbs').value; j.sbEnd = $('#sbe').value; j.sbAuth = $('#sba').value === '' ? null : $('#sba').value === '1'; j.sc = scoreJob(j); save(); toast('Re-scored', 'ok'); openJob(j.id); route(); return; }
  if ((el = g('[data-editjob]'))) { const j = D.jobs.find(x => x.id === el.dataset.editjob);
    modal('Edit job', `${fld('company', 'Company', `required value="${esc(j.company)}"`)}${fld('title', 'Title', `required value="${esc(j.title)}"`)}${fld('location', 'Location', `value="${esc(j.location || '')}"`)}${fld('url', 'Link', `type="url" value="${esc(j.url || '')}"`)}<div class="two">${fld('salary_min', 'Salary min', `type="number" value="${esc(j.salary_min || '')}"`)}${fld('salary_max', 'Salary max', `type="number" value="${esc(j.salary_max || '')}"`)}</div>${ta('description', 'Posting', 'rows="8"', j.description || '')}`,
      d => { Object.assign(j, d, { salary_min: +d.salary_min || null, salary_max: +d.salary_max || null }); j.sc = scoreJob(j); save(); openJob(j.id); route(); }); return; }
});
document.addEventListener('change', e => { const t = e.target.closest?.('[data-todo]'); if (t) { const x = D.todos.find(y => y.id === t.dataset.todo); x.done = t.checked; save(); V.home(); } });
document.addEventListener('input', e => { if (e.target.dataset.w) $(`[data-wv="${e.target.dataset.w}"]`).textContent = e.target.value; });

/* ---------------- one-time private setup link: #setup=<base64 json> (never sent to any server) ---------------- */
async function decodeSetup(code) {
  code = decodeURIComponent(code).trim();
  const z = code.startsWith('jp1.'); if (z) code = code.slice(4);
  const bin = Uint8Array.from(atob(code.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  const txt = z ? await new Response(new Blob([bin]).stream().pipeThrough(new DecompressionStream('gzip'))).text() : new TextDecoder().decode(bin);
  return JSON.parse(txt);
}
async function importSetup(code) {
    const s = await decodeSetup(code);
    if (!s.profile && !s.apps && !s.jobs) throw new Error('Not a setup code');
    if (s.profile && (s.replaceProfile || !D.profile.contact.name)) D.profile = { ...structuredClone(BLANK_PROFILE), ...s.profile };
    if (s.settings) Object.assign(D.settings, s.settings);
    if (s.prefs) Object.assign(D.profile.prefs, s.prefs);
    (s.jobs || []).forEach(j => { if (!findJob(j.company, j.title, j.url)) addJob(j); });
    (s.apps || []).forEach(a => {
      const ex = findApp(a.company, a.position);
      if (!ex) { const job = a.jobTitle ? findJob(a.company, a.jobTitle) : null; const n = addApp({ ...a, jobId: job?.id, score: job?.sc?.score }, a.evidence || 'Imported from setup'); delete n.jobTitle; delete n.evidence; }
      else { for (const k of ['notes', 'resume', 'cover', 'outreach', 'url', 'follow']) if (a[k] && !ex[k]) ex[k] = a[k]; }
    });
    (s.todos || []).forEach(t => { if (!D.todos.some(x => x.text === t.text)) D.todos.push({ id: uid(), done: false, ...t }); });
    rescoreAll(); saveNow();
}
function applySetup() {
  const m = location.hash.match(/^#setup=([\w\-+/=%.]+)/); if (!m) return;
  history.replaceState(null, '', location.pathname + '#/home');
  importSetup(m[1]).then(() => { toast('Your profile is set up', 'ok'); route(); }).catch(() => toast('Setup link was damaged — use Paste setup code instead', 'err'));
}

async function syncDirectory(force) {
  try {
    const r = await fetch('directory.json', { cache: 'no-cache' }); if (!r.ok) throw new Error(r.status);
    const d = await r.json(); if (!force && D.settings.dirVersion === d.version) return;
    let n = 0, u = 0; for (const j of d.items) { const ex = findJob(j.company, j.title, j.url);
      if (!ex) { addJob(j); n++; }
      else if (/directory|web/.test(ex.source || '') && ex.description !== j.description) { const [lo, hi] = parseSalary(j.description); Object.assign(ex, j, { id: ex.id, dismissed: ex.dismissed, added: ex.added, salary_min: lo, salary_max: hi }); ex.sc = scoreJob(ex); u++; } }
    D.settings.dirVersion = d.version; saveNow();
    if (n || u || force) { toast(`${n} new listing${n === 1 ? '' : 's'}` + (u ? ` · ${u} updated with pay info` : ''), 'ok'); route(); }
  } catch (e) { if (force) toast('Could not load the opportunity list (' + e.message + ')', 'err'); }
}

function autoPrep() {
  if (D.settings.emailQueueV1 || !D.profile.contact.name) return;
  const before = D.apps.length; prepareBatch(999, true); D.settings.emailQueueV1 = true; saveNow();
  const n = D.apps.length - before; if (n) toast(`${n} email applications are ready in Approve`, 'ok');
}
load(); applySetup(); route(); syncDirectory().then(autoPrep);
try { navigator.storage?.persist?.(); } catch { }
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => { });
if (!window.matchMedia('(display-mode: standalone)').matches && !navigator.standalone && /iPhone|iPad/.test(navigator.userAgent) && !localStorage.getItem('jp.hinted')) {
  setTimeout(() => { toast('Tip: tap Share → Add to Home Screen to install JobPilot'); try { localStorage.setItem('jp.hinted', '1'); } catch { } }, 1500);
}
}
