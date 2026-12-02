/*
 * Admin editor. Login is checked by the Flask API
 * (password hashed on the server, session cookie), and every save goes
 * straight to the live site with an automatic backup.
 */
(function () {
  const el = window.LabEditor.el;
  const root = document.getElementById('admin-root');
  const logoutBtn = document.getElementById('logout');
  const who = document.getElementById('who');

  async function api(path, opts) {
    opts = opts || {};
    const init = { method: opts.method || 'GET', credentials: 'same-origin', headers: {} };
    if (opts.json !== undefined) {
      init.headers['Content-Type'] = 'application/json';
      init.body = JSON.stringify(opts.json);
    } else if (opts.body) {
      init.body = opts.body;
    }
    const r = await fetch(path, init);
    let data = null;
    try { data = await r.json(); } catch (e) { /* empty */ }
    if (r.status === 401 && path !== '/api/login') {
      // Don't wipe the editor (that would lose unsaved edits); explain how to recover.
      throw new Error('Your login expired. Open /admin/ in a new tab, log in, then come back here and click Save again.');
    }
    if (!r.ok) throw new Error((data && data.error) || 'Request failed (' + r.status + ')');
    return data;
  }

  function showLogin(message) {
    logoutBtn.hidden = true;
    who.textContent = '';
    const err = el('p', { class: 'login-error', role: 'alert' }, message || '');
    const user = el('input', { id: 'u', autocomplete: 'username', required: true });
    const pass = el('input', { id: 'p', type: 'password', autocomplete: 'current-password', required: true });
    const btn = el('button', { class: 'ed-btn primary', type: 'submit' }, 'Log in');
    const form = el('form', { class: 'login-card' },
      el('h2', {}, 'Lab Admin Login'),
      el('label', { for: 'u' }, 'Username'), user,
      el('label', { for: 'p' }, 'Password'), pass,
      btn, err);
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      btn.disabled = true;
      err.textContent = '';
      try {
        await api('/api/login', { method: 'POST', json: { username: user.value.trim(), password: pass.value } });
        await showEditor();
      } catch (ex) {
        err.textContent = ex.message;
        pass.value = '';
        btn.disabled = false;
        pass.focus();
      }
    });
    root.innerHTML = '';
    root.append(form);
    user.focus();
  }

  async function showEditor() {
    const [content, sess] = await Promise.all([api('/api/content'), api('/api/session')]);
    logoutBtn.hidden = false;
    who.textContent = 'Signed in as ' + sess.username;
    let editor;

    const accountTab = {
      key: 'account', label: 'Account',
      help: 'Change the admin username and password.',
      render(panel) {
        const cur = el('input', { type: 'password', autocomplete: 'current-password' });
        const nu = el('input', { value: sess.username, autocomplete: 'username' });
        const np = el('input', { type: 'password', autocomplete: 'new-password' });
        const np2 = el('input', { type: 'password', autocomplete: 'new-password' });
        const msg = el('p', { role: 'status' });
        const field = (label, input, hint) => el('div', { class: 'ed-field' }, el('label', {}, label), input, hint ? el('small', {}, hint) : null);
        panel.append(el('div', { class: 'ed-fields' },
          field('Current password', cur),
          field('Username', nu),
          field('New password', np, 'At least 8 characters. Leave blank to keep the current one.'),
          field('Confirm new password', np2)),
        el('p', {}, el('button', { type: 'button', class: 'ed-btn primary', onclick: async () => {
          if (np.value !== np2.value) { msg.textContent = 'New passwords do not match.'; return; }
          try {
            const r = await api('/api/account', { method: 'POST', json: { currentPassword: cur.value, newUsername: nu.value.trim(), newPassword: np.value } });
            sess.username = r.username;
            who.textContent = 'Signed in as ' + r.username;
            msg.textContent = '✓ Account updated.';
            cur.value = np.value = np2.value = '';
          } catch (e) { msg.textContent = e.message; }
        } }, 'Update account')), msg);
      },
    };

    const backupsTab = {
      key: 'backups', label: 'Backups & History',
      help: 'Every time you save, the previous version is kept (last 30). Restore one if something goes wrong.',
      async render(panel) {
        const box = el('div', {}, 'Loading…');
        panel.append(box,
          el('div', { class: 'ed-box', style: 'margin-top:24px' },
            el('h3', {}, 'Reset demo content'),
            el('p', {}, 'Put back the original placeholder content. (Your current version is backed up first.)'),
            el('button', { type: 'button', class: 'ed-btn danger', onclick: async () => {
              if (!confirm('Replace all content with the original demo content?')) return;
              await api('/api/reset', { method: 'POST', json: {} });
              editor.setContent(await api('/api/content'), false);
              alert('Demo content restored.');
            } }, 'Reset to demo content')));
        try {
          const list = await api('/api/backups');
          box.innerHTML = '';
          if (!list.length) { box.append(el('p', { class: 'ed-help' }, 'No backups yet. They appear after your first save.')); return; }
          box.append(el('table', { class: 'ed-table' },
            el('thead', {}, el('tr', {}, el('th', {}, 'Saved'), el('th', {}, 'Reason'), el('th', {}))),
            el('tbody', {}, list.map((b) => el('tr', {},
              el('td', {}, new Date(b.when).toLocaleString()),
              el('td', {}, b.reason.replace(/-/g, ' ')),
              el('td', {}, el('button', { type: 'button', class: 'ed-btn small', onclick: async () => {
                if (editor.isDirty() && !confirm('You have unsaved changes that will be lost. Continue?')) return;
                if (!confirm('Restore the version from ' + new Date(b.when).toLocaleString() + '?')) return;
                await api('/api/backups/' + encodeURIComponent(b.name) + '/restore', { method: 'POST', json: {} });
                editor.setContent(await api('/api/content'), false);
                alert('Restored. The live site now shows that version.');
              } }, 'Restore')))))));
        } catch (e) { box.textContent = e.message; }
      },
    };

    root.innerHTML = '';
    const host = el('div');
    root.append(host);
    editor = window.LabEditor.mount(host, {
      content,
      save: (c) => api('/api/content', { method: 'PUT', json: c }),
      async uploadImage(file) {
        const fd = new FormData();
        fd.append('file', file);
        return (await api('/api/upload', { method: 'POST', body: fd })).url;
      },
      extraTabs: [accountTab, backupsTab],
      toolbarExtras: [
        el('span', { class: 'ed-help', style: 'margin:0' }, 'Preview:'),
        el('a', { class: 'ed-btn ghost small', href: '../?view=rydberg', target: '_blank' }, 'Rydberg ↗'),
        el('a', { class: 'ed-btn ghost small', href: '../?view=field', target: '_blank' }, 'Field ↗'),
        el('a', { class: 'ed-btn ghost small', href: '../?view=modern', target: '_blank' }, 'Modern ↗'),
        el('a', { class: 'ed-btn ghost small', href: '../?view=narrative', target: '_blank' }, 'Narrative ↗'),
        el('a', { class: 'ed-btn ghost small', href: '../?view=minimal', target: '_blank' }, 'Minimal ↗'),
      ],
    });
  }

  logoutBtn.addEventListener('click', async () => {
    await api('/api/logout', { method: 'POST', json: {} }).catch(() => {});
    showLogin('You have been logged out.');
  });

  api('/api/session')
    .then((s) => (s.loggedIn ? showEditor() : showLogin()))
    .catch((e) => { root.innerHTML = ''; root.append(el('p', { class: 'login-error' }, 'Could not reach the API: ' + e.message)); });
})();
