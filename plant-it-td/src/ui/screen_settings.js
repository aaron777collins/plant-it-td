'use strict';
// Settings: volume, reduced motion, default speed, and SAVE TRANSFER (Aaron's requirement):
//   Saves live in the browser (localStorage) automatically. Players can also move a save between browsers/devices:
//   • Export: download a .txt save file, or copy the save code to the clipboard.
//   • Import: choose a save file, or paste a save code. Import validates, shows a summary, and asks before replacing.
PIT.ui.screens.settings = {
  enter({ back = 'title' } = {}) {
    const { el, t } = PIT.util;
    const S = PIT.state.settings;
    const slider = (key, label) => el('label', { class: 'row' }, el('span', {}, label),
      el('input', { type: 'range', min: '0', max: '1', step: '0.05', value: String(S[key]), oninput: (e) => { S[key] = +e.target.value; PIT.storage.save(); } }));
    const check = (key, label) => {
      const box = el('input', { type: 'checkbox', onchange: (e) => { S[key] = e.target.checked; PIT.storage.save(); } });
      box.checked = !!S[key];
      return el('label', { class: 'row' }, el('span', {}, label), box);
    };
    const fileInput = el('input', { type: 'file', accept: '.txt,.json,text/plain', style: 'display:none', onchange: (e) => this.importFile(e.target.files[0]) });

    PIT.ui.root().append(
      el('header', { class: 'topbar' }, PIT.ui.iconButton('icon_back', '', () => PIT.ui.show(back), 'btn-icon'), el('h1', {}, t('settings.title', null, 'Settings'))),
      el('main', { class: 'settings panel' },
        slider('sfx', t('settings.sfx', null, 'Sound effects')),
        slider('music', t('settings.music', null, 'Music')),
        check('reducedMotion', t('settings.reduceMotion', null, 'Reduce motion')),
        el('h3', {}, 'Your save'),
        el('p', { class: 'muted' }, 'Your garden saves in this browser automatically. Export it to move it to another browser or device.'),   // TODO(strings)
        el('div', { class: 'title-buttons' },
          el('button', { class: 'btn', onclick: () => this.downloadSave() }, 'Download save file'),
          el('button', { class: 'btn', onclick: () => this.copySave() }, t('settings.exportSave', null, 'Copy save code')),
          el('button', { class: 'btn', onclick: () => fileInput.click() }, 'Load save file'),
          el('button', { class: 'btn', onclick: () => this.pasteSave() }, t('settings.importSave', null, 'Paste save code')),
          fileInput),
        el('h3', {}, ' '),
        el('button', { class: 'btn btn-danger', onclick: () => this.confirmReset() }, t('settings.resetSave', null, 'Reset save'))));
  },

  downloadSave() {
    PIT.storage.save();
    const blob = new Blob([PIT.storage.exportText()], { type: 'text/plain' });
    const a = PIT.util.el('a', { href: URL.createObjectURL(blob), download: `plant-it-save-${new Date().toISOString().slice(0, 10)}.txt` });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  },
  async copySave() {
    PIT.storage.save();
    const code = PIT.storage.exportText();
    try { await navigator.clipboard.writeText(code); PIT.ui.toast(PIT.util.t('settings.saved', null, 'Copied!')); }
    catch (_) { this.showCode(code); }     // clipboard blocked (file://, old browsers): show it to copy by hand
  },
  showCode(code) {
    const ta = PIT.util.el('textarea', { class: 'savecode', readonly: '' }); ta.value = code;
    PIT.ui.modal({ title: 'Save code', body: ta });
    setTimeout(() => ta.select(), 50);
  },
  pasteSave() {
    const ta = PIT.util.el('textarea', { class: 'savecode', placeholder: 'Paste your save code here' });
    PIT.ui.modal({ title: PIT.util.t('settings.importSave', null, 'Paste save code'), body: ta,
      buttons: [{ label: 'Cancel' }, { label: 'Load', primary: true, onclick: () => this.tryImport(ta.value) }] });
  },
  importFile(file) { if (file) file.text().then((txt) => this.tryImport(txt)); },

  /** Validate, summarise, confirm, then replace. Never replaces silently. */
  tryImport(text) {
    let s;
    try { s = PIT.storage.importText(text); }
    catch (_) { PIT.ui.toast('That save code could not be read'); return false; }
    const plants = s.garden.plots.filter((p) => p.plantId).length;
    PIT.ui.modal({
      title: 'Replace your current save?',
      body: `This save has ${Math.floor(s.wallet.seeds)} Seeds, ${Math.floor(s.wallet.water)} Water, ${plants} plants and ${s.stats.matches} matches played.`,
      buttons: [{ label: 'Cancel' }, { label: 'Replace', primary: true, onclick: () => {
        PIT.state = s; PIT.storage.save(); PIT.offline.apply(); PIT.ui.toast('Save loaded'); PIT.ui.show('garden');
      } }],
    });
    return true;
  },

  confirmReset() {
    PIT.ui.modal({ title: PIT.util.t('settings.resetSave', null, 'Reset save'), body: PIT.util.t('settings.resetConfirm', null, 'Delete everything?'),
      buttons: [{ label: 'Cancel' }, { label: 'Reset', primary: true, onclick: () => { PIT.storage.reset(); PIT.ui.show('title'); } }] });
  },
};
