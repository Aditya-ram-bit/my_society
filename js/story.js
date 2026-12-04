/* "Solve a problem": a guided walk through a real-life problem on the real screens, with sample data.
   Not a role switch: the story card says who does each step, what to press, and what the app does by itself.
   The current step comes from the work's live status in the database, so the card is never out of step.
   Sample answers fill the forms (MS.worksPrefill); people can change them. The demo society only.
   Stories: the STP pipe burst (works). More stories plug into STORIES. */
window.MS = window.MS || {};
(function () {
  const B = MS.backend, U = MS.ui, esc = U.esc, I = U.icon;
  if (!B || !B.online) return;
  const KEY = 'mysociety-demo:story';
  const STORIES = {
    stp: {
      title: 'The STP outlet pipe has burst',
      intro: 'Sewage is leaking in the basement. Follow it from the first report to the paid repair: a stopgap, the owners’ vote on repair or replace, sealed quotes, the owners’ choice of vendor, and payment.',
      fill: {
        title: 'STP outlet pipe burst',
        desc: 'Sewage water is leaking from the STP outlet pipe in the basement since this morning. Strong smell near the B-wing parking.',
        loc: 'Basement, STP room, B-wing',
        emAmount: 8500, emVendor: 'AquaFix Services', emNote: 'Clamp and seal the cracked joint to stop the leak until the owners decide',
        tech: 'Ravi Kumar, AquaFix Services',
        report: 'The 150 mm outlet pipe has cracked along 2 metres, and two more joints are corroded. A patch repair lasts 6 to 12 months; replacing the 18 metre run in HDPE fixes it for good.',
        repair: 45000, replace: 165000,
        vendors: 'AquaFix Services\nGreenFlow Engineers\nBlueLine Plumbing\nEnviroTech STP Solutions\nShree Sai Pipe Works'
      },
      // by the work's status: who acts, what they do here, what the app does by itself
      steps: {
        none: ['A resident', 'Report it: say what is wrong (the microphone takes speech) and add a photo.', 'Tells the committee at once and opens a page everyone can follow.'],
        reported: ['The committee', 'The leak can’t wait: approve an emergency clamp (up to ₹25,000, no vote needed). Then record the technician’s visit with rough costs.', 'Opens the owners’ vote and tells every owner. The emergency fix goes to the owners to ratify.'],
        option_vote: ['The owners', 'Each flat votes once: repair or replace. Vote for your flat; in the demo, enter the votes of flats not on the app.', 'Checks the 50% quorum, closes the vote once it is decided, and sets the bylaw: above ₹1,00,000 needs 5 quotes.'],
        quoting: ['The committee', 'Invite 5 vendors. Each gets a one-time link. Open a link to see the vendor’s side, or enter sample quotes.', 'Keeps every amount sealed, opens them together when all are in, and logs each one.'],
        shortlisting: ['The committee', 'Compare price, warranty, time and past work. Tick 3 and say why.', 'Sends the 3 to the owners’ vote.'],
        vendor_vote: ['The owners', 'Vote for the vendor. In the demo, enter the other flats’ votes.', 'Gives the work to the owners’ choice the moment the vote is decided.'],
        awarded: ['The committee', 'Mark the work started when the vendor begins.', 'Tells every owner who is doing it and by when.'],
        in_progress: ['The committee', 'Update progress, then mark the work complete.', 'Tells the owners, and asks the accounts team to prepare the payment.'],
        completed: ['The accounts team', 'The accountant prepares the payment voucher in the e-office; the treasurer confirms it.', 'Checks the amount against the voted quote and keeps both names in the log.'],
        closed: ['Everyone', 'Done. Open the society log to see every step, with who did it and when.', 'Keeps the log tamper-evident: each entry is chained to the one before.'],
        cancelled: ['Everyone', 'This run was cancelled. Start the story again from Works.', '']
      }
    }
  };
  const get = () => { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch (e) { return null; } };
  const put = (v) => { try { if (v) localStorage.setItem(KEY, JSON.stringify(v)); else localStorage.removeItem(KEY); } catch (e) { /* storage off */ } };
  const cur = get();
  if (cur && STORIES[cur.id]) MS.worksPrefill = STORIES[cur.id].fill;

  const demoSoc = () => { const s = MS.sel.soc(); return s && (s.demo || s.id === 'vv'); };
  const card = (st, status, w) => {
    const s = st.steps[status] || st.steps.none, order = ['none', 'reported', 'option_vote', 'quoting', 'shortlisting', 'vendor_vote', 'awarded', 'in_progress', 'completed', 'closed'];
    const n = Math.max(1, order.indexOf(status) + 1);
    return '<section class="panel pad stack wk-story" aria-label="Walkthrough"><p class="wk-story-k">' + I('route') + 'Walkthrough, step ' + n + ' of ' + order.length + ': ' + esc(st.title) + '</p>' +
      '<p><b>' + esc(s[0]) + '</b>: ' + esc(s[1]) + '</p>' + (s[2] ? '<p class="faint">The app does by itself: ' + esc(s[2]) + '</p>' : '') +
      '<div class="cluster">' + (w ? '' : '<a class="btn btn-primary btn-sm" href="#work-new">Report it</a>') +
      '<button class="link-btn" data-act="story-exit">Leave the walkthrough</button></div></section>';
  };

  // Works list: start or continue
  MS.worksIntro = () => {
    if (!demoSoc()) return '';
    const s = get();
    if (s && STORIES[s.id]) {
      if (!s.work) return card(STORIES[s.id], 'none');
      return '<section class="panel pad stack wk-story"><p class="wk-story-k">' + I('route') + 'Walkthrough: ' + esc(STORIES[s.id].title) + '</p><div class="cluster"><a class="btn btn-primary btn-sm" href="#work-' + esc(s.work) + '">Continue where you left off</a><button class="link-btn" data-act="story-start" data-id="' + s.id + '">Start again</button><button class="link-btn" data-act="story-exit">Leave the walkthrough</button></div></section>';
    }
    return Object.keys(STORIES).map(k => '<section class="panel pad stack wk-story"><p class="wk-story-k">' + I('route') + 'Walk through a real problem</p><h2>' + esc(STORIES[k].title) + '</h2><p>' + esc(STORIES[k].intro) + '</p>' +
      '<p class="faint">Real screens with sample answers filled in. Each step says who does it; you can do every step as a committee member who owns a flat.</p><button class="btn btn-primary btn-sm" data-act="story-start" data-id="' + k + '">' + I('play') + 'Start the walkthrough</button></section>').join('');
  };
  // Work page: the card for the story's own work
  MS.worksStory = (d) => { const s = get(); return s && STORIES[s.id] && s.work === d.work.id ? card(STORIES[s.id], d.work.status, d.work) : ''; };
  MS.storyReported = (id) => { const s = get(); if (s && !s.work) put(Object.assign(s, { work: id })); };

  document.addEventListener('click', e => {
    const el = e.target.closest('[data-act="story-start"],[data-act="story-exit"]'); if (!el) return;
    if (el.dataset.act === 'story-exit') { put(null); MS.worksPrefill = null; U.toast('Walkthrough closed. The sample work stays until the demo is reset.', 'check'); MS.render(); return; }
    put({ id: el.dataset.id }); MS.worksPrefill = STORIES[el.dataset.id].fill;
    location.hash = 'work-new';
  });
})();
