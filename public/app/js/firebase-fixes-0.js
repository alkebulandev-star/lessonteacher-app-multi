/* ════════════════════════════════════════════════════════════════
   FIXES — bug fixes and small UI improvements
   - Stream filter: SSS science user shouldn't see Arts subjects
   - "My progress" routes to the actual progress page (pg-guidance),
     not the level-picker (pg-beta)
   - Arena cloud-game modal needs an exit button
   - Demo banner at top when ?demo=1 is set
   - Hide certain landing-page features unless signed in
   ════════════════════════════════════════════════════════════════ */
(function(){
'use strict';

// ────────────────────────────────────────────────────────────────
// 1. Stream filter — SSS subjects must match the chosen stream
// ────────────────────────────────────────────────────────────────
function patchStreamFilter(){
  // The original buildSidebar / buildWelcomeScreen don't actually
  // filter by stream when the stream is 'science' — they show all
  // 23 subjects. We patch buildSidebar and buildWelcomeScreen to
  // filter the array down to the stream's prefixes + always-core.
  var ALWAYS_CORE = ['eng', 'mth', 'civ']; // English, Maths, Civic
  var STREAM_SUBJECTS = {
    science:    ['bio','chm','phy','fmth','agr','cmp','dat','geo','eco'],
    arts:       ['lit','gov','his','crs','fre','ara','fne','mus','eco','geo'],
    commercial: ['acc','com','eco','biz','off','ins','cmp','geo'],
    technical:  ['tdr','bld','auto','wdw','elc','mec','agr','cmp']
  };

  function filterByStream(subjects, stream){
    if (!stream || !STREAM_SUBJECTS[stream]) return subjects;
    var allowed = ALWAYS_CORE.concat(STREAM_SUBJECTS[stream]);
    return (subjects || []).filter(function(s){
      var prefix = (s.k||'').split('-')[0];
      return allowed.indexOf(prefix) !== -1;
    });
  }

  // Patch buildSidebar
  var origBuildSb = window.buildSidebar;
  if (typeof origBuildSb === 'function'){
    window.buildSidebar = function(section, cls){
      // Run original first, then replace its #sbSubjects content with
      // a stream-filtered version (only for SSS).
      var result = origBuildSb.apply(this, arguments);
      if (section !== 'sss') return result;
      var stream = window.chosenStream || 'science';
      var el = document.getElementById('sbSubjects');
      if (!el) return result;

      // Re-pull data — since orig may have used a stream-specific
      // class lookup, we rebuild from scratch with proper filtering.
      var subjectsByClass = window.subjectsByClass || {};
      var lookupCls = cls;
      if (stream && stream !== 'science') lookupCls = cls + '-' + stream;
      var data = subjectsByClass[lookupCls] || subjectsByClass[cls] || { subjects: [] };

      var coreKeys = ['eng','mth','civ'];
      var allowed = coreKeys.concat(STREAM_SUBJECTS[stream] || []);
      var filtered = (data.subjects||[]).filter(function(s){
        var p = (s.k||'').split('-')[0];
        return allowed.indexOf(p) !== -1;
      });

      var core = filtered.filter(function(s){
        var p = (s.k||'').split('-')[0];
        return coreKeys.indexOf(p) !== -1;
      });
      var others = filtered.filter(function(s){
        var p = (s.k||'').split('-')[0];
        return coreKeys.indexOf(p) === -1;
      });

      var streamData = (window.SSS_STREAMS||[]).find(function(s){return s.key === stream;}) || {ico:'🔬', label:'Science'};
      var html = '';
      if (core.length){
        html += '<div class="term-hdr">Core (All Students)</div>';
        html += core.map(window.makeSbItem).join('');
      }
      if (others.length){
        html += '<div class="term-hdr">' + streamData.ico + ' ' + streamData.label + ' Subjects</div>';
        html += others.map(window.makeSbItem).join('');
      }
      el.innerHTML = html;
      return result;
    };
  }

  // Patch buildWelcomeScreen — same idea, filter the subject grid
  var origBuildWS = window.buildWelcomeScreen;
  if (typeof origBuildWS === 'function'){
    window.buildWelcomeScreen = function(section, cls, name, term, week){
      origBuildWS.apply(this, arguments);
      if (section !== 'sss') return;
      var stream = window.chosenStream || 'science';
      var grid = document.getElementById('wcSubjGrid');
      if (!grid) return;

      var subjectsByClass = window.subjectsByClass || {};
      var lookupCls = cls;
      if (stream && stream !== 'science') lookupCls = cls + '-' + stream;
      var data = subjectsByClass[lookupCls] || subjectsByClass[cls] || subjectsByClass['SS2'];
      if (!data || !data.subjects) return;

      var coreKeys = ['eng','mth','civ'];
      var allowed = coreKeys.concat(STREAM_SUBJECTS[stream] || []);
      var filtered = data.subjects.filter(function(s){
        var p = (s.k||'').split('-')[0];
        return allowed.indexOf(p) !== -1;
      });

      // Match the original render style for the grid
      var WSB = {
        eng:'wsb-eng',mth:'wsb-mth',bio:'wsb-bio',chm:'wsb-chm',phy:'wsb-phy',
        geo:'wsb-geo',gov:'wsb-gov',eco:'wsb-eco',sci:'wsb-sci',cmp:'wsb-cmp',
        sst:'wsb-sst',biz:'wsb-biz',agr:'wsb-agr',crs:'wsb-crs',lit:'wsb-lit',
        acc:'wsb-acc',phe:'wsb-phe',cca:'wsb-cca',civ:'wsb-civ',hec:'wsb-hec',
        sec:'wsb-sec',fmth:'wsb-fmth',dat:'wsb-dat',his:'wsb-his',fne:'wsb-fne',
        mus:'wsb-mus',fre:'wsb-fre',ara:'wsb-ara',vrb:'wsb-vrb',qtv:'wsb-qtv',
        hnd:'wsb-hnd',yor:'wsb-yor',bst:'wsb-bst',com:'wsb-com',off:'wsb-off',
        ins:'wsb-ins',tdr:'wsb-tdr'
      };
      grid.innerHTML = filtered.map(function(s){
        var prefix = (s.k||'').split('-')[0];
        var colClass = WSB[prefix] || s.c || 'wsb-sci';
        return '<button class="wc-subj-btn ' + colClass + '" onclick="startFromWelcome(\'' + s.k + '\')">' +
               '<span class="wc-subj-ico">' + s.i + '</span>' +
               '<span class="wc-subj-name">' + s.n + '</span>' +
               '</button>';
      }).join('');
    };
  }
}

// ────────────────────────────────────────────────────────────────
// 2. "My progress" account-menu button — route to real progress page
// ────────────────────────────────────────────────────────────────
function patchMyProgressRouting(){
  // We patch by finding the global click handler on the menu button.
  // Because auth-ui-0.js builds the menu on demand, we can't patch
  // the click directly. Instead, intercept goTo('pg-beta') calls
  // when they originate from a signed-in user clicking "My progress".
  // Simpler: intercept the menu rendering by watching the DOM.
  document.addEventListener('click', function(e){
    var btn = e.target.closest && e.target.closest('[data-act="dashboard"]');
    if (!btn) return;
    // We need to override what happens after auth-ui's handler runs.
    // The simplest path: schedule a goTo override after the click.
    setTimeout(function(){
      if (!window.LTAuth || !window.LTAuth.isSignedIn()) return;
      var role = window._LT_LAST_PROFILE && window._LT_LAST_PROFILE.role;
      if (role === 'student'){
        // Route to guidance (which shows the learning report)
        if (typeof window.goTo === 'function') window.goTo('pg-guidance');
      }
      // Parent role is already handled correctly by auth-ui
    }, 30);
  }, true); // capture phase so we run after auth-ui's handler
}

// ────────────────────────────────────────────────────────────────
// 3. Arena cloud-game modal — add exit button
// ────────────────────────────────────────────────────────────────
function patchArenaGameClose(){
  // Watch for the cloud game modal being created and inject a close button.
  var observer = new MutationObserver(function(mutations){
    mutations.forEach(function(m){
      m.addedNodes.forEach(function(node){
        if (!(node instanceof HTMLElement)) return;
        if (node.id === 'arCloudGame' || node.querySelector && node.querySelector('#arCloudGame')){
          var modal = node.id === 'arCloudGame' ? node : node.querySelector('#arCloudGame');
          if (!modal || modal.querySelector('.arcg-close')) return;
          var closeBtn = document.createElement('button');
          closeBtn.className = 'arcg-close';
          closeBtn.style.cssText = 'position:absolute;top:14px;right:14px;background:rgba(255,255,255,.1);color:#fff;border:1px solid rgba(255,255,255,.2);width:36px;height:36px;border-radius:50%;font-size:1.1rem;font-weight:700;cursor:pointer;z-index:10;display:flex;align-items:center;justify-content:center;';
          closeBtn.innerHTML = '✕';
          closeBtn.title = 'Leave game';
          closeBtn.onclick = function(){
            if (!confirm('Leave this game? Your score will not be saved.')) return;
            modal.remove();
          };
          // Make sure the inner card is positioned for the absolute btn
          var card = modal.querySelector('.ar-lobby-card');
          if (card){
            card.style.position = 'relative';
            card.appendChild(closeBtn);
          } else {
            modal.style.position = 'relative';
            modal.appendChild(closeBtn);
          }
        }
      });
    });
  });
  observer.observe(document.body, { childList: true, subtree: true });
}

// ────────────────────────────────────────────────────────────────
// 4. Demo banner at top
// ────────────────────────────────────────────────────────────────
function injectDemoBanner(){
  if (typeof window.LTIsDemo !== 'function' || !window.LTIsDemo()) return;
  if (document.getElementById('lt-demo-banner')) return;

  var banner = document.createElement('div');
  banner.id = 'lt-demo-banner';
  banner.style.cssText = [
    'position:fixed', 'top:0', 'left:0', 'right:0',
    'z-index:2147483645',
    'padding:8px 14px',
    'background:linear-gradient(90deg,#7c3aed,#3b82f6,#10b981)',
    'background-size:200% 100%',
    'animation:ltDemoSlide 6s linear infinite',
    'color:#fff',
    'text-align:center',
    'font-size:.82rem',
    'font-weight:700',
    'font-family:"Plus Jakarta Sans",system-ui,sans-serif',
    'box-shadow:0 2px 14px rgba(0,0,0,.4)',
    'display:flex',
    'align-items:center',
    'justify-content:center',
    'gap:12px',
    'flex-wrap:wrap'
  ].join(';');
  banner.innerHTML =
    '<span>🎮 DEMO MODE — All features unlocked, role gating disabled.</span>' +
    '<button id="lt-demo-exit" style="background:rgba(255,255,255,.2);color:#fff;border:0;padding:4px 12px;border-radius:100px;font-weight:700;font-size:.78rem;cursor:pointer;font-family:inherit;">Exit demo</button>';

  // Add a tiny shift to the body so content isn't covered
  var pushStyle = document.createElement('style');
  pushStyle.id = 'lt-demo-banner-push';
  pushStyle.textContent =
    '@keyframes ltDemoSlide{0%{background-position:0% 0%}100%{background-position:200% 0%}}' +
    'body{padding-top:calc(38px + 36px) !important;}' +  // 38px existing + 36px banner
    '.l-nav{top:36px !important;}';
  document.head.appendChild(pushStyle);
  document.body.appendChild(banner);

  document.getElementById('lt-demo-exit').onclick = function(){
    try { sessionStorage.removeItem('lt_demo'); } catch(e){}
    var url = new URL(location.href);
    url.searchParams.delete('demo');
    location.href = url.pathname + (url.search ? url.search : '');
  };
}

// ────────────────────────────────────────────────────────────────
// 5. Hide user-only features from landing nav unless signed in
// ────────────────────────────────────────────────────────────────
function patchLandingNav(){
  // The landing nav has: Languages | Parent Hub | Enter Classroom CTA
  // The user said: "My progress" shouldn't be on landing — it's a
  // user feature.  We don't currently have a "My progress" link on
  // the landing nav, but we'll guard against any future additions.
  // We also conditionally-show "Parent Hub" — for signed-in students
  // it's hidden (they shouldn't access parent hub).
  function refresh(){
    if (window.LTIsDemo && window.LTIsDemo()) return; // demo: don't hide anything
    var role = (window._LT_LAST_PROFILE && window._LT_LAST_PROFILE.role) || null;
    var navR = document.querySelector('#pg-landing .nav-r');
    if (!navR) return;
    var parentLink = navR.querySelector('a[onclick*="pg-parent"]');
    if (parentLink){
      parentLink.style.display = (role === 'student') ? 'none' : '';
    }
  }
  refresh();
  if (window.LTAuth && typeof window.LTAuth.onChange === 'function'){
    window.LTAuth.onChange(refresh);
  }
  window.addEventListener('lt-cloud-hydrated', refresh);
}

// ────────────────────────────────────────────────────────────────
// 6. Mobile rules toggle on the exam-confirm screen
// ────────────────────────────────────────────────────────────────
function patchRulesToggle(){
  // Watch for the rules header showing up and hook a tap to toggle.
  document.addEventListener('click', function(e){
    var hdr = e.target.closest && e.target.closest('.erc-rules-hdr');
    if (!hdr) return;
    if (window.innerWidth > 640) return; // only collapse on mobile
    var col = hdr.closest('.erc-rules-col');
    if (col) col.classList.toggle('expanded');
  }, false);
}

// ────────────────────────────────────────────────────────────────
// Bootstrap
// ────────────────────────────────────────────────────────────────
function boot(){
  patchStreamFilter();
  patchMyProgressRouting();
  patchArenaGameClose();
  injectDemoBanner();
  patchLandingNav();
  patchRulesToggle();
}

if (document.readyState === 'loading')
  document.addEventListener('DOMContentLoaded', boot);
else
  boot();

})();
