/* Link directory with personalized student age & gender filtering. */
'use strict';
(() => {
  const status = document.getElementById('copyStatus');
  let statusTimer;
  function announce(message) {
    clearTimeout(statusTimer);
    status.textContent = message;
    status.hidden = false;
    statusTimer = setTimeout(() => { status.hidden = true; }, 3500);
  }

  async function copyText(text) {
    try {
      if (!navigator.clipboard || !window.isSecureContext) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(text);
      announce(text.includes('\n') ? 'تم نسخ روابط فئتك' : 'تم نسخ الرابط بنجاح');
    } catch (_) {
      const dialog = document.getElementById('copyFallback');
      const field = document.getElementById('copyFallbackText');
      field.value = text;
      if (!dialog.open) dialog.showModal();
      field.focus();
      field.select();
    }
  }

  const tajweedRow = document.querySelector('[data-tajweed-video]');
  const originalTajweed = {
    url: tajweedRow ? tajweedRow.querySelector('.sc-open').href : '',
    title: tajweedRow ? tajweedRow.querySelector('h4').textContent : '',
    platform: tajweedRow ? tajweedRow.querySelector('.sc-platform').textContent : ''
  };

  function syncTajweedVideo() {
    if (!tajweedRow) return;
    tajweedRow.querySelector('.sc-open').href = originalTajweed.url;
    tajweedRow.querySelector('h4').textContent = originalTajweed.title;
    tajweedRow.querySelector('.sc-platform').textContent = originalTajweed.platform;
    try {
      const stored = JSON.parse(localStorage.getItem('monir_tajweed_active_video') || 'null');
      if (!stored || !stored.url) return;
      const url = new URL(stored.url);
      if (url.protocol !== 'https:') return;
      tajweedRow.querySelector('.sc-open').href = url.href;
      tajweedRow.querySelector('.sc-platform').textContent = url.hostname === 'drive.google.com' ? 'Google Drive' : url.hostname;
      if (typeof stored.title === 'string' && stored.title.trim()) tajweedRow.querySelector('h4').textContent = stored.title;
    } catch (_) {}
  }

  function readSavedProfile(key) {
    try {
      return JSON.parse(localStorage.getItem(key) || 'null');
    } catch (_) {
      return null;
    }
  }

  function resolveStudentProfile() {
    const params = new URLSearchParams(window.location.search);
    const user = readSavedProfile('monir_current_user');
    const saved = readSavedProfile('monir_competition_target_student');

    // 1. URL parameters (takes highest precedence)
    const paramGender = params.get('gender');
    const paramAge = params.get('age');
    const paramName = params.get('name') || '';
    if (paramGender) {
      const rawG = String(paramGender).trim().toLowerCase();
      const g = ['f', 'female', 'أنثى', 'بنت'].includes(rawG) ? 'f' : 'm';
      const a = parseInt(paramAge, 10) || 9;
      return { name: paramName, gender: g, age: a };
    }

    // 2. Saved student in localStorage (monir_competition_target_student)
    if (saved && (saved.gender || saved.age)) {
      const rawG = String(saved.gender || '').trim().toLowerCase();
      const g = ['f', 'female', 'أنثى', 'بنت'].includes(rawG) ? 'f' : 'm';
      const a = parseInt(saved.age, 10) || 9;
      return { name: saved.name || '', gender: g, age: a };
    }

    // 3. Logged-in user in localStorage
    if (user) {
      const rawG = String(user.gender || user.student_gender || '').trim().toLowerCase();
      const g = ['f', 'female', 'أنثى', 'بنت'].includes(rawG) ? 'f' : 'm';
      const a = parseInt(user.age || user.student_age, 10) || 9;
      return { name: user.full_name || user.name || '', gender: g, age: a };
    }

    return null;
  }

  let student = resolveStudentProfile();
  let ageGroup = student ? (student.age >= 10 ? '10plus' : 'under10') : 'under10';
  let targetKey = student ? `${student.gender}-${ageGroup}` : 'm-under10';

  window.chooseCohort = function(gender, age) {
    student = { name: '', gender, age };
    ageGroup = student.age >= 10 ? '10plus' : 'under10';
    targetKey = `${student.gender}-${ageGroup}`;
    try {
      localStorage.setItem('monir_competition_target_student', JSON.stringify({
        gender, age, name: ''
      }));
    } catch(_) {}
    updateUI();
  };

  function updateUI() {
    const banner = document.getElementById('studentPersonalizationBanner');
    const picker = document.getElementById('studentCohortPicker');
    const badge = document.getElementById('studentGenderAgeBadge');
    const nameEl = document.getElementById('studentPersonalizedName');

    const params = new URLSearchParams(window.location.search);
    const hasExplicitParam = Boolean(params.get('gender') || params.get('age') || params.get('code'));

    if (student && (student.name || hasExplicitParam)) {
      const isGirl = student.gender === 'f';
      if (badge) {
        badge.textContent = `${isGirl ? 'بنات' : 'بنين'} · ${ageGroup === '10plus' ? '10 سنوات فأكبر' : 'أقل من 10 سنوات'}`;
        badge.className = `sc-student-badge ${isGirl ? 'female' : 'male'}`;
      }
      if (nameEl) {
        nameEl.textContent = student.name ? `المحاضرات المخصصة لـ: ${student.name}` : 'المحاضرات المخصصة لفئتك';
      }
      if (banner) banner.hidden = false;
      if (picker) picker.hidden = true;
    } else {
      if (banner) banner.hidden = true;
      if (picker) {
        picker.hidden = false;
        document.querySelectorAll('.sc-cohort-btn').forEach(btn => {
          btn.classList.toggle('active', btn.dataset.cohort === targetKey);
        });
      }
    }

    applyCohortFilter();
  }

  function applyCohortFilter() {
    document.querySelectorAll('.sc-link').forEach(row => {
      const rawTarget = row.dataset.target || '';
      const targets = rawTarget.split(',').map(target => target.trim());
      // Strictly show links for 'all' or this student's specific targetKey
      row.hidden = !targets.includes('all') && !targets.includes(targetKey);
    });

    document.querySelectorAll('.sc-card').forEach(card => {
      card.hidden = !card.querySelector('.sc-link:not([hidden])');
    });

    const archives = [...document.querySelectorAll('.sc-archive')];
    for (const archive of archives) {
      const count = archive.querySelectorAll('.sc-link:not([hidden])').length;
      const countEl = archive.querySelector('.sc-archive-count');
      if (countEl) countEl.textContent = count;
      archive.hidden = count === 0;
    }

    for (const kind of ['live', 'recordings']) {
      const count = document.querySelectorAll(`[data-link-kind="${kind}"] .sc-link:not([hidden])`).length;
      const navSpan = document.querySelector(`.sc-nav-links a[href="#${kind}"] span`);
      if (navSpan) navSpan.textContent = count;
    }
  }

  updateUI();

  function openArchives() {
    document.querySelectorAll('.sc-archive').forEach(archive => {
      if (!archive.hidden) archive.open = true;
    });
  }
  document.querySelector('.sc-nav-links a[href="#recordings"]').addEventListener('click', openArchives);
  if (window.location.hash === '#recordings') openArchives();

  // Action Buttons
  document.querySelectorAll('.sc-copy').forEach(button => {
    button.addEventListener('click', () => copyText(button.closest('.sc-link').querySelector('.sc-open').href));
  });

  document.getElementById('copyAllLinks').addEventListener('click', () => {
    const blocks = ['محاضرات المسابقة — أكاديمية منير'];
    if (student?.name) {
      blocks[0] += ` (الروابط المخصصة لـ: ${student.name})`;
    }
    document.querySelectorAll('.sc-card').forEach(card => {
      const rows = [...card.querySelectorAll('.sc-link:not([hidden])')];
      if (!rows.length) return;
      const links = rows.map(row => {
        const kind = row.closest('[data-link-kind]').dataset.linkKind === 'live' ? 'البث المباشر' : 'تسجيل';
        return `${kind} — ${row.querySelector('h4').textContent}:\n${row.querySelector('.sc-open').href}`;
      });
      blocks.push('\n' + card.querySelector('h3').textContent + '\n' + links.join('\n\n'));
    });
    copyText(blocks.join('\n'));
  });

  syncTajweedVideo();
  window.addEventListener('storage', event => { if (event.key === 'monir_tajweed_active_video') syncTajweedVideo(); });
})();
