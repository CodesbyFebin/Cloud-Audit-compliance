/*!
 * AuditCompliance.cloud - lead capture and UGC widget.
 * Loaded by the server at request time so the 151 content pages stay byte-identical on disk.
 */
(function () {
  'use strict';

  if (window.__acWidgetLoaded) return;
  window.__acWidgetLoaded = true;

  var mount = document.querySelector('[data-ac-widget]');
  if (!mount) {
    mount = document.createElement('section');
    mount.id = 'ac-widget';
    var main = document.querySelector('main');
    if (main && main.parentNode) main.parentNode.insertBefore(mount, main.nextSibling);
    else document.body.appendChild(mount);
  }
  mount.setAttribute('data-ac-widget', '');
  mount.className = 'ac-widget';
  mount.setAttribute('aria-labelledby', 'ac-widget-title');

  var link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = '/assets/site-widgets.css';
  document.head.appendChild(link);

  mount.innerHTML =
    '<h2 id="ac-widget-title">Talk to us, or add your voice</h2>' +
    '<p class="ac-widget-lead">Request a readiness walkthrough, or submit a review or question for the community feed. ' +
    'Every submission is moderated before it is published. No fake reviews, ever.</p>' +
    '<div class="ac-tabs" role="tablist" aria-label="Contact options">' +
    '  <button type="button" role="tab" id="ac-tab-lead" aria-controls="ac-panel-lead" aria-selected="true" class="ac-tab ac-active">Request a demo</button>' +
    '  <button type="button" role="tab" id="ac-tab-ugc" aria-controls="ac-panel-ugc" aria-selected="false" tabindex="-1" class="ac-tab">Submit a review or question</button>' +
    '</div>' +
    '<form id="ac-panel-lead" class="ac-panel ac-form" role="tabpanel" aria-labelledby="ac-tab-lead" novalidate>' +
    '  <div class="ac-row">' +
    '    <label>Work email <input name="email" type="email" required autocomplete="email" placeholder="you@company.com"></label>' +
    '    <label>Name <input name="name" type="text" autocomplete="name" placeholder="Your name"></label>' +
    '  </div>' +
    '  <div class="ac-row">' +
    '    <label>Company <input name="company" type="text" autocomplete="organization" placeholder="Company"></label>' +
    '    <label>Frameworks <select name="source"><option>SOC 2</option><option>ISO 27001</option><option>ISO 42001</option><option>HIPAA</option><option>GDPR</option><option>DPDP</option><option>EU AI Act</option></select></label>' +
    '  </div>' +
    '  <label>What are you trying to prove? <textarea name="message" rows="3" maxlength="4000" placeholder="e.g. SOC 2 Type II in March, evidence is in five tools"></textarea></label>' +
    '  <label class="ac-hp" aria-hidden="true">Leave this field empty <input name="website" type="text" tabindex="-1" autocomplete="off"></label>' +
    '  <button type="submit" class="ac-submit">Request a demo</button>' +
    '  <p class="ac-status" role="status" aria-live="polite"></p>' +
    '</form>' +
    '<form id="ac-panel-ugc" class="ac-panel ac-form" role="tabpanel" aria-labelledby="ac-tab-ugc" hidden novalidate>' +
    '  <div class="ac-row">' +
    '    <label>Your name <input name="name" type="text" autocomplete="name" placeholder="Name or initials"></label>' +
    '    <label>Email (never published) <input name="email" type="email" autocomplete="email" placeholder="you@company.com"></label>' +
    '  </div>' +
    '  <div class="ac-row">' +
    '    <label>Type <select name="type"><option value="review">Review</option><option value="question">Question</option><option value="case_study">Case study</option></select></label>' +
    '    <label>Rating (optional) <select name="rating"><option value="">No rating</option><option value="5">5</option><option value="4">4</option><option value="3">3</option><option value="2">2</option><option value="1">1</option></select></label>' +
    '  </div>' +
    '  <label>Title <input name="title" type="text" required maxlength="200" placeholder="Sum it up in a line"></label>' +
    '  <label>Details <textarea name="body" rows="4" required minlength="20" maxlength="8000" placeholder="At least 20 characters. What worked, what did not, what evidence you needed."></textarea></label>' +
    '  <label class="ac-hp" aria-hidden="true">Leave this field empty <input name="website" type="text" tabindex="-1" autocomplete="off"></label>' +
    '  <button type="submit" class="ac-submit">Submit for moderation</button>' +
    '  <p class="ac-status" role="status" aria-live="polite"></p>' +
    '  <p class="ac-note">Submissions are reviewed against the community guidelines before publishing.</p>' +
    '</form>';

  var tabs = mount.querySelectorAll('.ac-tab');
  var panels = { lead: mount.querySelector('#ac-panel-lead'), ugc: mount.querySelector('#ac-panel-ugc') };

  function selectTab(name) {
    tabs.forEach(function (tab) {
      var on = tab.id === 'ac-tab-' + name;
      tab.setAttribute('aria-selected', on ? 'true' : 'false');
      tab.setAttribute('tabindex', on ? '0' : '-1');
      tab.classList.toggle('ac-active', on);
    });
    panels.lead.hidden = name !== 'lead';
    panels.ugc.hidden = name !== 'ugc';
  }

  tabs.forEach(function (tab, i) {
    tab.addEventListener('click', function () {
      selectTab(tab.id === 'ac-tab-lead' ? 'lead' : 'ugc');
    });
    tab.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      e.preventDefault();
      var next = e.key === 'ArrowRight' ? (i + 1) % tabs.length : (i - 1 + tabs.length) % tabs.length;
      tabs[next].focus();
      tabs[next].click();
    });
  });

  function submit(form, endpoint, okMessage) {
    var status = form.querySelector('.ac-status');
    var button = form.querySelector('.ac-submit');
    var loadedAt = Date.now();

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      status.textContent = '';
      status.className = 'ac-status';

      var data = {};
      new FormData(form).forEach(function (value, key) { data[key] = value; });
      if (data.website) return; // honeypot: pretend success, send nothing

      if (!form.checkValidity()) {
        status.textContent = 'Please check the highlighted fields.';
        status.className = 'ac-status ac-error';
        form.reportValidity();
        return;
      }
      if (Date.now() - loadedAt < 2500) {
        status.textContent = 'Please take a moment to complete the form.';
        status.className = 'ac-status ac-error';
        return;
      }

      button.disabled = true;
      button.textContent = 'Sending…';

      fetch(endpoint, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(data),
      })
        .then(function (res) {
          return res.json().then(function (body) { return { ok: res.ok, status: res.status, body: body }; });
        })
        .then(function (r) {
          if (r.ok) {
            form.reset();
            status.textContent = okMessage;
            status.className = 'ac-status ac-ok';
          } else if (r.status === 429) {
            status.textContent = 'Too many submissions from this connection. Please try again later.';
            status.className = 'ac-status ac-error';
          } else {
            var detail = r.body && r.body.details && r.body.details[0];
            status.textContent = detail ? detail.message : (r.body && r.body.message) || 'Something went wrong. Please try again.';
            status.className = 'ac-status ac-error';
          }
        })
        .catch(function () {
          status.textContent = 'Network error. Please try again.';
          status.className = 'ac-status ac-error';
        })
        .finally(function () {
          button.disabled = false;
          button.textContent = endpoint === '/api/leads' ? 'Request a demo' : 'Submit for moderation';
        });
    });
  }

  submit(panels.lead, '/api/leads', 'Thanks — we reply within one business day.');
  submit(panels.ugc, '/api/ugc_submissions', 'Thanks — your submission is queued for moderation.');
})();
