const $ = (id) => document.getElementById(id);
let info = null;
let currentLang = typeof AuraI18n !== 'undefined' ? AuraI18n.detectSystemLanguage() : 'English';
const tr = (k, vars) => (typeof AuraI18n !== 'undefined' ? AuraI18n.t(k, currentLang, vars) : k);

function fmtMb(bytes) {
  return bytes ? `${(bytes / 1e6).toFixed(1)} MB` : '';
}

window.api.onProgress((p) => {
  $('progressWrap').classList.remove('hidden');
  $('barFill').style.width = `${Math.max(0, Math.min(100, Number(p.percent) || 0))}%`;
  const st = $('status');
  st.className = 'status';
  if (p.stage === 'verify') {
    st.textContent = tr('update.verify');
  } else if (p.stage === 'install') {
    st.textContent = info && info.platform === 'linux' ? tr('update.installingLinux') : tr('update.installing');
  } else if (p.total > 0) {
    st.textContent = tr('update.downloading', {
      received: fmtMb(p.received),
      total: fmtMb(p.total),
      percent: p.percent
    });
  } else {
    st.textContent = tr('update.downloadingUnknown', { received: fmtMb(p.received) });
  }
});

$('laterBtn').onclick = () => window.api.remindLater();
$('skipBtn').onclick = () => {
  if (info && info.latestVersion) window.api.skipVersion(info.latestVersion);
  else window.api.remindLater();
};

$('installBtn').onclick = async () => {
  if (!info) return;
  const canInstall =
    typeof info.canDirectInstall === 'boolean'
      ? info.canDirectInstall
      : (info.platform === 'win32' || info.platform === 'linux') && !!info.downloadUrl;
  if (!canInstall || !info.downloadUrl) {
    window.api.openRelease();
    return;
  }
  $('installBtn').disabled = true;
  $('laterBtn').disabled = true;
  $('skipBtn').disabled = true;
  $('progressWrap').classList.remove('hidden');
  $('status').className = 'status';
  $('status').textContent = tr('update.starting');
  const res = await window.api.installUpdate();
  if (!res || !res.ok) {
    $('status').className = 'status bad';
    $('status').textContent = (res && res.error) || tr('update.failed');
    $('installBtn').disabled = false;
    $('laterBtn').disabled = false;
    $('skipBtn').disabled = false;
    return;
  }
  $('status').className = 'status ok';
  $('status').textContent = info.platform === 'linux' ? tr('update.doneLinux') : tr('update.doneWin');
};

window.api.getUpdateInfo().then((data) => {
  info = data;
  if (!info) return;
  if (info.language) currentLang = info.language;
  if (typeof AuraI18n !== 'undefined') AuraI18n.applyDom(document, currentLang);
  const verText = tr('update.verLine', { current: info.currentVersion, latest: info.latestVersion });
  $('verLine').textContent = verText + (info.sizeBytes ? ` · ${fmtMb(info.sizeBytes)}` : '');
  $('notes').textContent = info.notes || tr('update.readyNotes', { latest: info.latestVersion });
  const canInstall =
    typeof info.canDirectInstall === 'boolean'
      ? info.canDirectInstall
      : (info.platform === 'win32' || info.platform === 'linux') && !!info.downloadUrl;
  $('installBtn').textContent = canInstall ? tr('update.install') : tr('update.openGithub');
});
