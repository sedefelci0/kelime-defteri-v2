let students = [];

const loadingEl = document.getElementById('loading');
const noAccessEl = document.getElementById('no-access');
const adminContentEl = document.getElementById('admin-content');
const tbodyEl = document.getElementById('students-tbody');
const emptyStudentsEl = document.getElementById('empty-students');
const classFilterEl = document.getElementById('class-filter');
const summaryCardsEl = document.getElementById('summary-cards');

// Konu Özetleri artık birden çok sınıf destesinde olabildiği için ünite adları
// deste (deckSlug) bazında ayrı haritalarda tutulur.
const ALL_UNIT_NAMES = {
  '5-sinif': {
    1: 'Okul Hayatı', 2: 'Sınıf Hayatı', 3: 'Kişisel Hayat', 4: 'Aile Hayatı',
    5: 'Mahalle ve Şehir Hayatı', 6: 'Dünyada Hayat', 7: 'Doğada Hayat', 8: 'Evren ve Gelecekte Hayat',
  },
  '6-sinif': {
    1: 'Zaman ve Rutinler', 2: 'Kahvaltı ve Miktarlar', 3: 'Şehir Hayatı: Kıyaslamalar ve Şimdiki Zaman',
    4: 'Hava Durumu ve Duygular', 5: 'Lunaparkta', 6: 'Meslekler', 7: 'Tatiller ve Geçmiş Zaman',
    8: 'Kitap Kurtları ve Yer Edatları', 9: 'Gezegenimizi Koruyalım', 10: 'Demokrasi ve Seçimler',
  },
  '8-sinif': {
    1: 'Arkadaşlık', 2: 'Genç Yaşamı', 3: 'Mutfakta', 4: 'Telefonda', 5: 'İnternet',
    6: 'Maceralar ve Ekstrem Sporlar', 7: 'Turizm ve En Üstünlük Hâli', 8: 'Ev İşleri ve Sorumluluklar',
    9: 'Bilim ve Buluşlar', 10: 'Doğal Afetler ve Gelecek',
  },
};

const DECK_TITLES = {
  '5-sinif': '5. Sınıf', '6-sinif': '6. Sınıf', '7-sinif': '7. Sınıf', '8-sinif': '8. Sınıf',
};

function deckTitleFor(deckSlug) {
  return DECK_TITLES[deckSlug] || deckSlug || '';
}

const AVATAR_COLORS = [
  { bg: '#EEEDFE', fg: '#7C6CE0' },
  { bg: '#E1F5EE', fg: '#2D9B6F' },
  { bg: '#FAECE7', fg: '#D96B38' },
  { bg: '#FEF3DC', fg: '#C99010' },
  { bg: '#fce7f3', fg: '#be185d' },
  { bg: '#dbeafe', fg: '#1d4ed8' },
];

function getInitials(name) {
  return (name || '?')
    .split(' ')
    .filter(Boolean)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

async function getJSON(url) {
  const res = await fetch(url, { credentials: 'same-origin' });
  if (res.status === 401) {
    window.location.href = '/';
    throw new Error('Giriş gerekli');
  }
  if (res.status === 403) {
    showOnly(noAccessEl);
    throw new Error('Erişim yok');
  }
  if (!res.ok) throw new Error('İstek başarısız');
  return res.json();
}

async function sendJSON(url, method, body) {
  const res = await fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'İstek başarısız');
  return data;
}

function showOnly(el) {
  [loadingEl, noAccessEl, adminContentEl].forEach((e) => {
    e.style.display = e === el ? '' : 'none';
  });
}

function formatDuration(totalSeconds) {
  const mins = Math.floor((totalSeconds || 0) / 60);
  if (mins < 60) return `${mins} dk`;
  const hours = Math.floor(mins / 60);
  const rem = mins % 60;
  return `${hours} sa ${rem} dk`;
}

function formatDate(iso) {
  const d = new Date(iso);
  return d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

function renderWheelCell(student) {
  const last = student.wheelHistory[0];
  if (!last) return `<button class="notes-count-btn wheel-cell-btn" disabled>Henüz çevirmedi</button>`;
  const isLegendary = last.prizeTier === 'legendary';
  return `<button class="notes-count-btn wheel-cell-btn ${isLegendary ? 'wheel-cell-legendary' : ''}">
    ${isLegendary ? '✨ ' : ''}${last.prizeLabel} <span class="muted-dash">· ${formatDate(last.spunAt)}</span>
  </button>`;
}

function renderStudents() {
  tbodyEl.innerHTML = '';

  const totalQuizCorrect = students.reduce((sum, s) => sum + (s.quizCorrect || 0), 0);
  const totalQuizWrong = students.reduce((sum, s) => sum + (s.quizWrong || 0), 0);
  const totalAns = totalQuizCorrect + totalQuizWrong;
  const accuracy = totalAns > 0 ? Math.round(totalQuizCorrect / totalAns * 100) : 0;

  if (students.length > 0) {
    document.getElementById('sum-students').textContent = students.length;
    document.getElementById('sum-correct').textContent = totalQuizCorrect.toLocaleString('tr-TR');
    document.getElementById('sum-accuracy').textContent = `%${accuracy}`;
    document.getElementById('sum-accuracy').nextElementSibling.textContent =
      `Quiz başarı · ${totalQuizWrong.toLocaleString('tr-TR')} yanlış`;
    summaryCardsEl.style.display = '';
  } else {
    summaryCardsEl.style.display = 'none';
  }

  if (students.length === 0) {
    emptyStudentsEl.style.display = '';
    return;
  }
  emptyStudentsEl.style.display = 'none';

  students.forEach((s, i) => {
    const color = AVATAR_COLORS[i % AVATAR_COLORS.length];
    const initials = getInitials(s.displayName);
    const quizCorrect = s.quizCorrect || 0;
    const quizWrong = s.quizWrong || 0;
    const examCorrect = s.examCorrect || 0;
    const examWrong = s.examWrong || 0;
    const quizAns = quizCorrect + quizWrong;
    const quizAcc = quizAns > 0 ? Math.round(quizCorrect / quizAns * 100) : 0;
    const examAns = examCorrect + examWrong;
    const examAcc = examAns > 0 ? Math.round(examCorrect / examAns * 100) : null;

    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>
        <div class="student-cell">
          <div class="student-avatar" style="background:${color.bg};color:${color.fg}">${initials}</div>
          <div>
            <div class="student-name">${s.displayName}</div>
            <div class="student-email">${s.email}</div>
          </div>
        </div>
      </td>
      <td>${s.className ? `<span class="class-badge">${s.className}</span>` : '<span class="muted-dash">—</span>'}</td>
      <td>${formatDuration(s.totalStudySeconds)}</td>
      <td>
        <span class="score-correct">${quizCorrect}</span>
        <span class="score-sep"> / </span>
        <span class="${quizWrong === 0 ? 'score-wrong-zero' : 'score-wrong'}">${quizWrong}</span>
      </td>
      <td>
        ${examAns > 0
          ? `<span class="score-correct">${examCorrect}</span><span class="score-sep"> / </span><span class="${examWrong === 0 ? 'score-wrong-zero' : 'score-wrong'}">${examWrong}</span>`
          : '<span class="muted-dash">—</span>'}
      </td>
      <td>
        <div class="accuracy-cell">
          <div class="accuracy-bar-track">
            <div class="accuracy-bar-fill" style="width:${quizAcc}%"></div>
          </div>
          <span class="accuracy-pct">%${quizAcc}</span>
          ${examAcc !== null ? `<span class="accuracy-exam-pct">Sınav %${examAcc}</span>` : ''}
        </div>
      </td>
      <td>
        <button class="notes-count-btn topic-detail-btn" ${s.topicUnitsCompleted === 0 ? 'disabled' : ''}>
          ${s.topicUnitsCompleted > 0 ? `${s.topicUnitsCompleted} ünite · %${s.topicAvgPercent}` : '0 ünite'}
        </button>
      </td>
      <td><button class="notes-count-btn personal-answers-count-btn" ${s.personalAnswers.length === 0 ? 'disabled' : ''}>${s.personalAnswers.length} cevap</button></td>
      <td><button class="notes-count-btn notes-only-btn" ${s.notes.length === 0 ? 'disabled' : ''}>${s.notes.length} not</button></td>
      <td>${renderWheelCell(s)}</td>
      <td><button class="btn-reset-student" type="button">Sıfırla</button></td>
    `;
    tr.querySelector('.notes-only-btn').addEventListener('click', () => {
      if (s.notes.length > 0) openNotesModal(s);
    });
    tr.querySelector('.topic-detail-btn').addEventListener('click', () => {
      if (s.topicUnitsCompleted > 0) openTopicDetailModal(s);
    });
    tr.querySelector('.btn-reset-student').addEventListener('click', () => resetStudent(s));
    tr.querySelector('.personal-answers-count-btn').addEventListener('click', () => {
      if (s.personalAnswers.length > 0) openPersonalAnswersModal(s);
    });
    tr.querySelector('.wheel-cell-btn').addEventListener('click', () => openWheelModal(s));
    tr.querySelector('.student-name').addEventListener('click', () => openWrongWordsModal(s));
    tbodyEl.appendChild(tr);
  });
}

async function loadStudents(classFilter) {
  try {
    const url = classFilter ? `/api/admin/students?class=${encodeURIComponent(classFilter)}` : '/api/admin/students';
    students = await getJSON(url);
    renderStudents();
  } catch (err) {
    // 401/403 zaten yönlendirdi ya da no-access gösterdi
  }
}

async function loadClassFilterOptions() {
  try {
    const classes = await getJSON('/api/admin/classes');
    classes.forEach((c) => {
      const opt = document.createElement('option');
      opt.value = c;
      opt.textContent = c;
      classFilterEl.appendChild(opt);
    });
  } catch (err) {
    // sessizce geç
  }
}

classFilterEl.addEventListener('change', () => {
  loadStudents(classFilterEl.value);
});

// Notlar modalı
const notesModal = document.getElementById('notes-modal');
const notesModalTitle = document.getElementById('notes-modal-title');
const notesModalList = document.getElementById('notes-modal-list');

function openNotesModal(student) {
  notesModalTitle.textContent = `${student.displayName} — Notlar`;
  notesModalList.innerHTML = '';
  student.notes.forEach((note) => {
    const div = document.createElement('div');
    div.className = 'notes-modal-note';
    const title = note.title && note.title.trim() ? note.title : '(Başlıksız not)';
    div.innerHTML = `
      <div class="note-title">${title}</div>
      <div class="note-content">${(note.content || '').replace(/</g, '&lt;')}</div>
      <div class="note-date">${formatDate(note.updatedAt)}</div>
    `;
    notesModalList.appendChild(div);
  });
  notesModal.style.display = 'flex';
}

document.getElementById('notes-modal-close').addEventListener('click', () => {
  notesModal.style.display = 'none';
});

// Kişisel Cevaplar modalı
const personalAnswersModal = document.getElementById('personal-answers-modal');
const personalAnswersModalTitle = document.getElementById('personal-answers-modal-title');
const personalAnswersModalList = document.getElementById('personal-answers-modal-list');

function unitLabelFor(deckSlug, unit) {
  const name = (ALL_UNIT_NAMES[deckSlug] || {})[unit];
  const base = name ? `Ünite ${unit} — ${name}` : `Ünite ${unit}`;
  return deckSlug ? `${deckTitleFor(deckSlug)} · ${base}` : base;
}

// Kişisel Cevaplar modalı — ünite ünite gruplu, her grup içinde tarihe göre (en yeni önce)
function openPersonalAnswersModal(student) {
  personalAnswersModalTitle.textContent = `${student.displayName} — Kişisel Cevaplar`;
  personalAnswersModalList.innerHTML = '';

  const byGroup = {};
  student.personalAnswers.forEach((a) => {
    const key = `${a.deckSlug || ''}::${a.unit}`;
    if (!byGroup[key]) byGroup[key] = { deckSlug: a.deckSlug, unit: a.unit, answers: [] };
    byGroup[key].answers.push(a);
  });
  const groups = Object.values(byGroup).sort((a, b) => {
    const d = deckTitleFor(a.deckSlug).localeCompare(deckTitleFor(b.deckSlug));
    return d !== 0 ? d : a.unit - b.unit;
  });

  if (groups.length === 0) {
    personalAnswersModalList.innerHTML = '<p class="q-empty-hint">Henüz kişisel cevap göndermemiş.</p>';
  }

  groups.forEach((group) => {
    const groupEl = document.createElement('div');
    groupEl.className = 'personal-answers-group';

    const heading = document.createElement('div');
    heading.className = 'personal-answers-group-heading';
    heading.textContent = unitLabelFor(group.deckSlug, group.unit);
    groupEl.appendChild(heading);

    const sortedAnswers = [...group.answers].sort((a, b) => new Date(b.submittedAt) - new Date(a.submittedAt));
    sortedAnswers.forEach((a) => {
      const div = document.createElement('div');
      div.className = 'notes-modal-note';
      div.innerHTML = `
        <div class="note-title">${a.question}</div>
        <div class="note-content">${(a.answer || '').replace(/</g, '&lt;')}</div>
        <div class="note-date">${formatDate(a.submittedAt)}</div>
      `;
      groupEl.appendChild(div);
    });

    personalAnswersModalList.appendChild(groupEl);
  });

  personalAnswersModal.style.display = 'flex';
}

document.getElementById('personal-answers-modal-close').addEventListener('click', () => {
  personalAnswersModal.style.display = 'none';
});

// Konu Özetleri detay modalı — 2 görünüm: liste → ünite detayı
const topicDetailModal = document.getElementById('topic-detail-modal');
const topicDetailModalTitle = document.getElementById('topic-detail-modal-title');
const topicDetailModalList = document.getElementById('topic-detail-modal-list');
const topicDetailBackBtn = document.getElementById('topic-detail-back-btn');

let topicModalStudent = null;

function openTopicDetailModal(student) {
  topicModalStudent = student;
  topicDetailBackBtn.style.display = 'none';
  renderTopicModalList();
  topicDetailModal.style.display = 'flex';
}

// Bir aktivite sonucunun doğru/yanlış/boş puan dağılımı (topics.js'deki tallyFor ile aynı mantık).
// mc/tf: cevaplanmadıysa hepsi boş, cevaplandıysa doğru ya da yanlış. fill_blank/matching'de
// kalıcı bir "yanlış" durumu yok, doğru yapılmayan her puan boş sayılır (yarıda kalan eşleştirme
// çiftleri gibi).
function tallyForResult(r) {
  const correct = r.correctPoints;
  if (r.type === 'mc' || r.type === 'tf') {
    if (r.answered) return { correct, wrong: r.points - correct, blank: 0 };
    return { correct: 0, wrong: 0, blank: r.points };
  }
  return { correct, wrong: 0, blank: r.points - correct };
}

function unitBlankCount(deckSlug, unit) {
  const results = topicModalStudent.topicActivityResults.filter((r) => r.deckSlug === deckSlug && r.unit === unit);
  return results.reduce((sum, r) => sum + tallyForResult(r).blank, 0);
}

function renderTopicModalList() {
  topicDetailBackBtn.style.display = 'none';
  topicDetailBackBtn.onclick = null;
  topicDetailModalTitle.textContent = `${topicModalStudent.displayName} — Konu Özetleri`;
  topicDetailModalList.innerHTML = '';

  const sorted = [...topicModalStudent.topicProgressDetail].sort((a, b) => {
    const d = deckTitleFor(a.deckSlug).localeCompare(deckTitleFor(b.deckSlug));
    return d !== 0 ? d : a.unit - b.unit;
  });
  sorted.forEach((t) => {
    const pct = t.bestTotal > 0 ? Math.round((t.bestScore / t.bestTotal) * 100) : 0;
    const blank = unitBlankCount(t.deckSlug, t.unit);
    const row = document.createElement('button');
    row.className = 'topic-modal-row';
    row.type = 'button';
    row.innerHTML = `
      <div class="topic-modal-row-main">
        <div class="topic-modal-row-title">${unitLabelFor(t.deckSlug, t.unit)}</div>
        <div class="topic-modal-row-sub">${t.bestScore} / ${t.bestTotal} doğru · %${pct}${blank > 0 ? ` · ${blank} boş` : ''} · ${t.attempts} deneme</div>
      </div>
      <span class="topic-modal-row-arrow">›</span>
    `;
    row.addEventListener('click', () => renderTopicModalUnitDetail(t.deckSlug, t.unit));
    topicDetailModalList.appendChild(row);
  });

  if (sorted.length === 0) {
    topicDetailModalList.innerHTML = '<p class="q-empty-hint">Henüz konu özeti çözmemiş.</p>';
  }
}

// Belirli bir deste/ünitede, belirli bir aktivite tipi için "ilk denemede doğru" yüzdesini hesaplar.
function firstTryStatsFor(deckSlug, unit, type) {
  const entries = (topicModalStudent.attemptDetail || []).filter((e) => e.deckSlug === deckSlug && e.unit === unit && e.type === type);
  if (entries.length === 0) return null;
  const firstTry = entries.filter((e) => e.attempts === 1).length;
  return { count: entries.length, pct: Math.round((firstTry / entries.length) * 100) };
}

function renderTopicModalUnitDetail(deckSlug, unit) {
  topicDetailBackBtn.style.display = '';
  topicDetailBackBtn.onclick = renderTopicModalList;

  const t = topicModalStudent.topicProgressDetail.find((x) => x.deckSlug === deckSlug && x.unit === unit);
  const pct = t.bestTotal > 0 ? Math.round((t.bestScore / t.bestTotal) * 100) : 0;
  const blank = unitBlankCount(deckSlug, unit);
  topicDetailModalTitle.textContent = `${unitLabelFor(deckSlug, unit)} · ${t.bestScore}/${t.bestTotal} (%${pct})${blank > 0 ? ` · ${blank} boş` : ''}`;
  topicDetailModalList.innerHTML = '';

  // Boşluk doldurma / eşleştirme için "ilk denemede doğru %" özeti
  const fillBlankStats = firstTryStatsFor(deckSlug, unit, 'fill_blank');
  const matchingStats = firstTryStatsFor(deckSlug, unit, 'matching');
  if (fillBlankStats || matchingStats) {
    const summaryEl = document.createElement('div');
    summaryEl.className = 'topic-attempt-summary';
    let summaryHtml = '';
    if (fillBlankStats) {
      summaryHtml += `<div>📝 Boşluk Doldurma: <strong>%${fillBlankStats.pct}</strong> ilk denemede doğru (${fillBlankStats.count} soru)</div>`;
    }
    if (matchingStats) {
      summaryHtml += `<div>🔗 Eşleştirme: <strong>%${matchingStats.pct}</strong> ilk denemede doğru (${matchingStats.count} eşleştirme)</div>`;
    }
    summaryEl.innerHTML = summaryHtml;
    topicDetailModalList.appendChild(summaryEl);
  }

  const results = topicModalStudent.topicActivityResults
    .filter((r) => r.deckSlug === deckSlug && r.unit === unit)
    .sort((a, b) => a.index - b.index);

  if (results.length === 0) {
    topicDetailModalList.innerHTML += '<p class="q-empty-hint">Bu ünite için soru bazlı döküm kaydedilmemiş (eski bir sonuç olabilir).</p>';
    return;
  }

  results.forEach((r, i) => {
    const div = document.createElement('div');
    let icon, statusClass;
    if (!r.answered) {
      icon = '⬜'; statusClass = 'topic-q-blank';
    } else if (r.isCorrect) {
      icon = '✓'; statusClass = 'topic-q-correct';
    } else if (r.correctPoints > 0) {
      icon = '◐'; statusClass = 'topic-q-partial';
    } else {
      icon = '✗'; statusClass = 'topic-q-wrong';
    }

    let attemptNote = '';
    if (r.type === 'fill_blank' || r.type === 'matching') {
      const entry = (topicModalStudent.attemptDetail || []).find((e) => e.deckSlug === deckSlug && e.unit === unit && e.type === r.type && e.prompt === r.prompt);
      if (entry) attemptNote = ` · ${entry.attempts}. denemede`;
    }
    const pointsNote = r.points > 1 ? ` (${r.correctPoints}/${r.points})` : '';

    div.className = `notes-modal-note ${statusClass}`;
    div.innerHTML = `
      <div class="note-title">${icon} Soru ${i + 1}${pointsNote}${attemptNote}</div>
      <div class="note-content">${r.prompt}</div>
      ${!r.isCorrect && r.explanation ? `<div class="note-date">${r.explanation}</div>` : ''}
    `;
    topicDetailModalList.appendChild(div);
  });
}

document.getElementById('topic-detail-modal-close').addEventListener('click', () => {
  topicDetailModal.style.display = 'none';
});

// Ödül Çarkı detay modalı (son 7 gün + verildi işaretleme + çarkı şimdi aç)
const qzDetailModal = document.getElementById('qz-detail-modal');
const qzDetailTitle = document.getElementById('qz-detail-title');
const qzDetailBody = document.getElementById('qz-detail-body');

const wheelModal = document.getElementById('wheel-modal');
const wheelModalTitle = document.getElementById('wheel-modal-title');
const wheelModalList = document.getElementById('wheel-modal-list');
let wheelModalStudent = null;

function renderWheelModalList(student) {
  wheelModalList.innerHTML = '';
  if (student.wheelHistory.length === 0) {
    wheelModalList.innerHTML = '<p class="q-empty-hint">Son 7 günde çark çevirmemiş.</p>';
    return;
  }
  student.wheelHistory.forEach((h) => {
    const div = document.createElement('div');
    div.className = `notes-modal-note ${h.prizeTier === 'legendary' ? 'wheel-note-legendary' : ''}`;
    div.innerHTML = `
      <div class="note-title">${h.prizeTier === 'legendary' ? '✨ ' : ''}${h.prizeLabel}</div>
      <div class="note-date">${formatDate(h.spunAt)}</div>
      <button class="wheel-given-btn ${h.given ? 'is-given' : ''}" type="button">${h.given ? '✓ Verildi' : 'Verildi olarak işaretle'}</button>
    `;
    div.querySelector('.wheel-given-btn').addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      btn.disabled = true;
      try {
        const result = await sendJSON(`/api/admin/wheel/${h.id}/given`, 'POST');
        h.given = result.given;
        btn.classList.toggle('is-given', h.given);
        btn.textContent = h.given ? '✓ Verildi' : 'Verildi olarak işaretle';
      } catch (err) {
        alert(err.message || 'İşaretlenirken hata oluştu.');
      } finally {
        btn.disabled = false;
      }
    });
    wheelModalList.appendChild(div);
  });
}

function openWheelModal(student) {
  wheelModalStudent = student;
  wheelModalTitle.textContent = `${student.displayName} — Ödül Çarkı`;
  renderWheelModalList(student);
  wheelModal.style.display = 'flex';
}

document.getElementById('wheel-modal-close').addEventListener('click', () => {
  wheelModal.style.display = 'none';
});

document.getElementById('wheel-modal-reset-btn').addEventListener('click', async () => {
  if (!wheelModalStudent) return;
  try {
    await sendJSON(`/api/admin/students/${wheelModalStudent.id}/wheel-reset`, 'POST');
    wheelModal.style.display = 'none';
    await loadStudents(classFilterEl.value);
  } catch (err) {
    alert(err.message || 'Çark sıfırlanırken hata oluştu.');
  }
});

document.getElementById('wheel-reset-all-btn').addEventListener('click', async () => {
  if (!confirm('Tüm öğrencilerin ödül çarkını şimdi açılabilir hale getirmek istediğine emin misin?')) return;
  try {
    await sendJSON('/api/admin/wheel-reset-all', 'POST');
    await loadStudents(classFilterEl.value);
  } catch (err) {
    alert(err.message || 'Toplu çark sıfırlama sırasında hata oluştu.');
  }
});

// --- Yanlış Yapılan Kelimeler modalı ---
// Bir öğrencinin en az bir kez yanlış yaptığı kelimeleri, her kelime için
// tarih sıralı ✗/✓ geçmişiyle gösterir (bkz. GET /api/admin/students/:id/wrong-words).
// Not: bu geçmiş sadece word_review_events tablosunun eklendiği tarihten
// itibaren tutuluyor — daha önceki denemeler için kayıt yok.
const wrongWordsModal = document.getElementById('wrong-words-modal');
const wrongWordsModalTitle = document.getElementById('wrong-words-modal-title');
const wrongWordsModalList = document.getElementById('wrong-words-modal-list');

async function openWrongWordsModal(student) {
  wrongWordsModalTitle.textContent = `${student.displayName} — Yanlış Yapılan Kelimeler`;
  wrongWordsModalList.innerHTML = '<p class="q-empty-hint">Yükleniyor…</p>';
  wrongWordsModal.style.display = 'flex';

  let words;
  try {
    words = await getJSON(`/api/admin/students/${student.id}/wrong-words`);
  } catch (err) {
    wrongWordsModalList.innerHTML = `<p class="q-empty-hint">${err.message || 'Yüklenirken hata oluştu.'}</p>`;
    return;
  }

  if (words.length === 0) {
    wrongWordsModalList.innerHTML = '<p class="q-empty-hint">Bu öğrenci henüz hiç kelimede yanlış yapmamış, ya da yanlış yaptığı tüm kelimeleri üst üste 4 doğruyla tam öğrendi (kayıt tutulmaya başladığından beri).</p>';
    return;
  }

  wrongWordsModalList.innerHTML = '';
  words.forEach((w) => {
    const row = document.createElement('div');
    row.className = 'wrong-word-row';

    const marksHtml = w.events.map((e) => {
      const cls = e.isCorrect ? 'wrong-word-mark--correct' : 'wrong-word-mark--wrong';
      const symbol = e.isCorrect ? '✓' : '✗';
      return `<span class="wrong-word-mark ${cls}" title="${formatDate(e.reviewedAt)}">${symbol}</span>`;
    }).join('');

    // Üst üste streakGoal (4) doğru yapılınca kelime backend'de listeden zaten
    // tamamen kaldırılıyor — burada sadece "hâlâ yanlış" (streak 0) ile "üst
    // üste 1-3 doğru yaptı, düzeliyor" durumları ayırt ediliyor.
    const badgeHtml = w.stillWrong
      ? '<span class="wrong-word-badge wrong-word-badge--still">Hâlâ Yanlış Yapıyor</span>'
      : `<span class="wrong-word-badge wrong-word-badge--improving">Düzeliyor · ${w.correctStreak}/${w.streakGoal} doğru</span>`;

    row.innerHTML = `
      <div class="wrong-word-top">
        <div class="wrong-word-title">${w.english} <span class="wrong-word-meaning">— ${w.turkishMeaning}</span></div>
        ${badgeHtml}
      </div>
      <div class="wrong-word-sequence">${marksHtml}</div>
    `;
    wrongWordsModalList.appendChild(row);
  });
}

document.getElementById('wrong-words-modal-close').addEventListener('click', () => {
  wrongWordsModal.style.display = 'none';
});

// --- Veri sıfırlama ---
async function resetStudent(student) {
  if (!confirm(`${student.displayName} adlı öğrencinin tüm quiz, sınav, çalışma süresi, konu özeti, kişisel cevap ve not verilerini silmek istediğine emin misin? Bu işlem geri alınamaz.`)) {
    return;
  }
  try {
    await sendJSON(`/api/admin/students/${student.id}/reset`, 'POST');
    await loadStudents(classFilterEl.value);
  } catch (err) {
    alert(err.message || 'Sıfırlanırken hata oluştu.');
  }
}

document.getElementById('reset-all-btn').addEventListener('click', async () => {
  if (students.length === 0) return;
  if (!confirm(`Listelenen ${students.length} öğrencinin TÜMÜNÜN verilerini sıfırlamak istediğine emin misin? Bu işlem geri alınamaz.`)) {
    return;
  }
  try {
    await sendJSON('/api/admin/students/reset-all', 'POST');
    await loadStudents(classFilterEl.value);
  } catch (err) {
    alert(err.message || 'Toplu sıfırlama sırasında hata oluştu.');
  }
});

document.getElementById('back-to-decks-btn').addEventListener('click', () => {
  window.location.href = '/decks.html';
});
document.getElementById('logout-btn').addEventListener('click', async () => {
  await fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' });
  window.location.href = '/';
});

// --- Sekmeler ---
const tabBtnStudents  = document.getElementById('tab-btn-students');
const tabBtnQuestions = document.getElementById('tab-btn-questions');
const tabBtnRequests  = document.getElementById('tab-btn-requests');
const tabBtnAnalytics = document.getElementById('tab-btn-analytics');
const tabBtnQuiz      = document.getElementById('tab-btn-quiz');
const tabStudents     = document.getElementById('tab-students');
const tabQuestions    = document.getElementById('tab-questions');
const tabRequests     = document.getElementById('tab-requests');
const tabAnalytics    = document.getElementById('tab-analytics');
const tabQuiz         = document.getElementById('tab-quiz');

let analyticsLoaded = false;
let quizTabLoaded = false;

function activateTab(name) {
  [tabBtnStudents, tabBtnQuestions, tabBtnRequests, tabBtnAnalytics, tabBtnQuiz].forEach((b, i) => {
    const names = ['students', 'questions', 'requests', 'analytics', 'quiz'];
    b.classList.toggle('is-active', names[i] === name);
  });
  tabStudents.style.display   = name === 'students'  ? '' : 'none';
  tabQuestions.style.display  = name === 'questions' ? '' : 'none';
  tabRequests.style.display   = name === 'requests'  ? '' : 'none';
  tabAnalytics.style.display  = name === 'analytics' ? '' : 'none';
  tabQuiz.style.display       = name === 'quiz'      ? '' : 'none';

  if (name === 'questions' && !questionsLoaded) {
    loadDecksForRestrictOptions();
    loadAllQuestions();
  }
  if (name === 'requests') loadWordRequests();
  if (name === 'analytics' && !analyticsLoaded) loadAnalytics();
  if (name === 'quiz' && !quizTabLoaded) initQuizTab();
}

tabBtnStudents.addEventListener('click',  () => activateTab('students'));
tabBtnQuestions.addEventListener('click', () => activateTab('questions'));
tabBtnRequests.addEventListener('click',  () => activateTab('requests'));
tabBtnAnalytics.addEventListener('click', () => activateTab('analytics'));
tabBtnQuiz.addEventListener('click',      () => activateTab('quiz'));

// --- Analitik sekmesi ---
async function loadAnalytics() {
  const loadingEl = document.getElementById('analytics-loading');
  const contentEl = document.getElementById('analytics-content');
  loadingEl.style.display = '';
  contentEl.style.display = 'none';
  try {
    const data = await getJSON('/api/admin/analytics');
    renderAnalytics(data);
    analyticsLoaded = true;
    loadingEl.style.display = 'none';
    contentEl.style.display = '';
  } catch (err) {
    loadingEl.textContent = 'Yüklenemedi.';
  }
}

function renderAnalytics(data) {
  const { users, classDistribution, mostStudied, hardestWords, easiestWords } = data;

  // Kullanıcı kartları
  const userCardsEl = document.getElementById('analytics-user-cards');
  userCardsEl.innerHTML = `
    <div class="analytics-stat-card">
      <div class="analytics-stat-value">${users.total_users}</div>
      <div class="analytics-stat-label">Toplam Öğrenci</div>
    </div>
    <div class="analytics-stat-card analytics-stat-card--green">
      <div class="analytics-stat-value">${users.active_7d}</div>
      <div class="analytics-stat-label">Son 7 Günde Aktif</div>
    </div>
    <div class="analytics-stat-card analytics-stat-card--blue">
      <div class="analytics-stat-value">${users.active_today}</div>
      <div class="analytics-stat-label">Bugün Çalışan</div>
    </div>
  `;

  // Sınıf dağılımı bar chart
  const chartEl = document.getElementById('class-dist-chart');
  if (classDistribution.length) {
    const maxCount = Math.max(...classDistribution.map((r) => r.count));
    chartEl.innerHTML = classDistribution.map((r) => {
      const pct = maxCount > 0 ? Math.round((r.count / maxCount) * 100) : 0;
      return `
        <div class="dist-bar-row">
          <span class="dist-bar-label">${r.class_name}</span>
          <div class="dist-bar-track"><div class="dist-bar-fill" style="width:${pct}%"></div></div>
          <span class="dist-bar-count">${r.count}</span>
        </div>
      `;
    }).join('');
  }

  // En zorlanılan kelimeler
  const hardestTbody = document.querySelector('#hardest-words-table tbody');
  hardestTbody.innerHTML = hardestWords.map((w) => `
    <tr>
      <td class="word-en">${w.english}</td>
      <td><span class="score-wrong">${w.total_wrong}</span></td>
      <td>${w.accuracy !== null ? `%${w.accuracy}` : '—'}</td>
    </tr>
  `).join('');

  // En çok doğru yapılan
  const easiestTbody = document.querySelector('#easiest-words-table tbody');
  easiestTbody.innerHTML = easiestWords.map((w) => `
    <tr>
      <td class="word-en">${w.english}</td>
      <td><span class="score-correct">${w.total_correct}</span></td>
      <td style="font-size:12px;color:var(--muted)">${w.deck_title}</td>
    </tr>
  `).join('');

  // En çok çalışılan
  const studiedTbody = document.querySelector('#most-studied-table tbody');
  studiedTbody.innerHTML = mostStudied.map((w) => `
    <tr>
      <td class="word-en">${w.english}</td>
      <td style="font-size:13px;color:var(--muted)">${w.turkish_meaning}</td>
      <td style="font-size:12px;color:var(--muted)">${w.deck_title}</td>
      <td><strong>${w.times_studied}</strong></td>
    </tr>
  `).join('');
}

// --- Kelime Talepleri sekmesi ---
const requestsListEl = document.getElementById('requests-list');
const requestsEmptyEl = document.getElementById('requests-empty-hint');
const requestsBadgeEl = document.getElementById('requests-badge');
let wordRequestsCache = [];

async function loadWordRequests() {
  try {
    wordRequestsCache = await getJSON('/api/admin/word-requests');
    renderWordRequests();
  } catch (err) {
    // sessizce geç
  }
}

function updateRequestsBadge() {
  if (wordRequestsCache.length > 0) {
    requestsBadgeEl.textContent = wordRequestsCache.length;
    requestsBadgeEl.style.display = '';
  } else {
    requestsBadgeEl.style.display = 'none';
  }
}

function renderWordRequests() {
  updateRequestsBadge();
  requestsListEl.innerHTML = '';
  if (wordRequestsCache.length === 0) {
    requestsEmptyEl.style.display = '';
    return;
  }
  requestsEmptyEl.style.display = 'none';
  wordRequestsCache.forEach((r) => {
    const item = document.createElement('div');
    item.className = 'request-item';
    item.innerHTML = `
      <div>
        <div class="request-word">${r.word}</div>
        <div class="request-meta">${r.userName || 'Bilinmeyen'} · ${r.className || '—'} · ${formatDate(r.requestedAt)}</div>
      </div>
      <div class="request-actions">
        <button class="req-approve-btn" type="button">Onayla</button>
        <button class="req-reject-btn" type="button">Reddet</button>
      </div>
    `;
    item.querySelector('.req-approve-btn').addEventListener('click', () => approveRequest(r.id));
    item.querySelector('.req-reject-btn').addEventListener('click', () => rejectRequest(r.id));
    requestsListEl.appendChild(item);
  });
}

async function approveRequest(id) {
  try {
    await sendJSON(`/api/admin/word-requests/${id}/approve`, 'POST');
    wordRequestsCache = wordRequestsCache.filter((r) => r.id !== id);
    renderWordRequests();
  } catch (err) {
    alert(err.message || 'Onaylanırken hata oluştu.');
  }
}

async function rejectRequest(id) {
  if (!confirm('Bu talebi reddet ve sil?')) return;
  try {
    await sendJSON(`/api/admin/word-requests/${id}/reject`, 'POST');
    wordRequestsCache = wordRequestsCache.filter((r) => r.id !== id);
    renderWordRequests();
  } catch (err) {
    alert(err.message || 'Reddedilirken hata oluştu.');
  }
}

// --- Soru Ekle sekmesi (genel soru havuzu, kelimeye bağlı değil) ---
const qQuestionText = document.getElementById('q-question-text');
const qOptionA = document.getElementById('q-option-a');
const qOptionB = document.getElementById('q-option-b');
const qOptionC = document.getElementById('q-option-c');
const qOptionD = document.getElementById('q-option-d');
const qOptionE = document.getElementById('q-option-e');
const qCorrectOption = document.getElementById('q-correct-option');
const qExplanation = document.getElementById('q-explanation');
const qSource = document.getElementById('q-source');
const qRestrictDeck = document.getElementById('q-restrict-deck');
const qFormError = document.getElementById('q-form-error');
const qFormTitle = document.getElementById('q-form-title');
const qSaveBtn = document.getElementById('q-save-btn');
const qCancelEditBtn = document.getElementById('q-cancel-edit-btn');
const questionsListEl = document.getElementById('questions-list');
const questionsEmptyHintEl = document.getElementById('questions-empty-hint');

let editingQuestionId = null;
let questionsLoaded = false;
let decksForRestrictLoaded = false;
const deckTitleBySlug = {};

async function loadDecksForRestrictOptions() {
  if (decksForRestrictLoaded) return;
  try {
    const decks = await getJSON('/api/decks');
    decks.forEach((d) => {
      deckTitleBySlug[d.slug] = d.title;
      const opt = document.createElement('option');
      opt.value = d.slug;
      opt.textContent = `Sadece: ${d.title}`;
      qRestrictDeck.appendChild(opt);
    });
    decksForRestrictLoaded = true;
    renderQuestionsList();
  } catch (err) {
    // sessizce geç
  }
}

function resetQuestionForm() {
  editingQuestionId = null;
  qFormTitle.textContent = 'Yeni Soru Ekle';
  qSaveBtn.textContent = 'Kaydet';
  qCancelEditBtn.style.display = 'none';
  qQuestionText.value = '';
  qOptionA.value = '';
  qOptionB.value = '';
  qOptionC.value = '';
  qOptionD.value = '';
  qOptionE.value = '';
  qCorrectOption.value = 'A';
  qExplanation.value = '';
  qSource.value = '';
  qRestrictDeck.value = '';
  qFormError.style.display = 'none';
}

qCancelEditBtn.addEventListener('click', resetQuestionForm);

qSaveBtn.addEventListener('click', async () => {
  qFormError.style.display = 'none';

  const body = {
    questionText: qQuestionText.value.trim(),
    optionA: qOptionA.value.trim(),
    optionB: qOptionB.value.trim(),
    optionC: qOptionC.value.trim(),
    optionD: qOptionD.value.trim(),
    optionE: qOptionE.value.trim(),
    correctOption: qCorrectOption.value,
    explanation: qExplanation.value.trim(),
    source: qSource.value.trim(),
    restrictDeckSlug: qRestrictDeck.value,
  };
  if (!body.questionText || !body.optionA || !body.optionB || !body.optionC || !body.optionD) {
    qFormError.textContent = 'Soru metni ve 4 şıkkın hepsi zorunludur.';
    qFormError.style.display = '';
    return;
  }
  if (body.correctOption === 'E' && !body.optionE) {
    qFormError.textContent = 'Doğru şık E seçildi ama E şıkkı boş.';
    qFormError.style.display = '';
    return;
  }

  qSaveBtn.disabled = true;
  try {
    if (editingQuestionId) {
      await sendJSON(`/api/admin/questions/${editingQuestionId}`, 'PUT', body);
    } else {
      await sendJSON('/api/admin/questions', 'POST', body);
    }
    resetQuestionForm();
    await loadAllQuestions();
  } catch (err) {
    qFormError.textContent = err.message || 'Soru kaydedilemedi.';
    qFormError.style.display = '';
  } finally {
    qSaveBtn.disabled = false;
  }
});

let allQuestionsCache = [];

async function loadAllQuestions() {
  try {
    allQuestionsCache = await getJSON('/api/admin/questions');
    questionsLoaded = true;
    renderQuestionsList();
  } catch (err) {
    // sessizce geç
  }
}

function renderQuestionsList() {
  questionsListEl.innerHTML = '';
  if (allQuestionsCache.length === 0) {
    questionsEmptyHintEl.style.display = '';
    return;
  }
  questionsEmptyHintEl.style.display = 'none';

  allQuestionsCache.forEach((q) => {
    const item = document.createElement('div');
    item.className = 'question-item';
    const restrictLabel = q.restrictDeckSlug
      ? ` · Sadece: ${deckTitleBySlug[q.restrictDeckSlug] || q.restrictDeckSlug}`
      : '';
    item.innerHTML = `
      <div class="question-item-top">
        <div>
          <div class="question-item-meta">${q.source || 'Kaynak belirtilmemiş'}${restrictLabel}</div>
          <div class="question-item-text">${q.questionText}</div>
        </div>
        <div class="question-item-actions">
          <button class="q-edit-btn" type="button">Düzenle</button>
          <button class="q-delete-btn" type="button">Sil</button>
        </div>
      </div>
    `;
    item.querySelector('.q-edit-btn').addEventListener('click', () => editQuestion(q));
    item.querySelector('.q-delete-btn').addEventListener('click', () => deleteQuestion(q));
    questionsListEl.appendChild(item);
  });
}

function editQuestion(q) {
  editingQuestionId = q.id;
  qFormTitle.textContent = 'Soruyu Düzenle';
  qSaveBtn.textContent = 'Güncelle';
  qCancelEditBtn.style.display = '';

  qQuestionText.value = q.questionText;
  qOptionA.value = q.optionA;
  qOptionB.value = q.optionB;
  qOptionC.value = q.optionC;
  qOptionD.value = q.optionD;
  qOptionE.value = q.optionE || '';
  qCorrectOption.value = q.correctOption;
  qExplanation.value = q.explanation || '';
  qSource.value = q.source || '';
  qRestrictDeck.value = q.restrictDeckSlug || '';
  qFormError.style.display = 'none';

  document.querySelector('.question-form-card').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

async function deleteQuestion(q) {
  if (!confirm('Bu soruyu silmek istediğine emin misin?')) return;
  try {
    await sendJSON(`/api/admin/questions/${q.id}`, 'DELETE');
    if (editingQuestionId === q.id) resetQuestionForm();
    await loadAllQuestions();
  } catch (err) {
    alert(err.message || 'Soru silinemedi.');
  }
}

// --- Yarışma Testleri sekmesi ---
const qzClassGridEl = document.getElementById('qz-class-grid');
const qzDeckEl = document.getElementById('qz-deck');
const qzUnitEl = document.getElementById('qz-unit');
const qzStartsEl = document.getElementById('qz-starts');
const qzEndsEl = document.getElementById('qz-ends');
const qzDurationEl = document.getElementById('qz-duration');
const qzQuestionCountEl = document.getElementById('qz-question-count');
const qzFormErrorEl = document.getElementById('qz-form-error');
const qzCreateBtn = document.getElementById('qz-create-btn');
const qzWindowsListEl = document.getElementById('qz-windows-list');
const qzWindowsEmptyHintEl = document.getElementById('qz-windows-empty-hint');

function qzFormatDuration(secs) {
  if (secs === null || secs === undefined) return '—';
  if (secs < 60) return `${secs}s`;
  return `${Math.floor(secs / 60)}d ${secs % 60}s`;
}

function qzFormatDateTime(iso) {
  return new Date(iso).toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
}

// STUDENT_CLASSES ('YOKDIL', '5-A'..'8-F') sınıf-numarasına göre grupluyoruz,
// her grup için "Tümü" hızlı seçim butonuyla birlikte tıklanabilir rozet
// (buton-şeklinde checkbox) listesi oluşturuyoruz. Birden çok sınıf/şube
// seçilebilir — hepsi aynı pencerede birbiriyle eşleşip yarışabilir.
function renderClassGrid(classes) {
  const groups = {};
  const groupOrder = [];
  classes.forEach((c) => {
    const m = /^(\d)-/.exec(c);
    const key = m ? m[1] : c;
    if (!groups[key]) { groups[key] = []; groupOrder.push(key); }
    groups[key].push(c);
  });

  qzClassGridEl.innerHTML = groupOrder.map((key) => {
    const title = /^\d$/.test(key) ? `${key}. Sınıf` : key;
    return `
      <div class="qz-class-group" data-group="${key}">
        <span class="qz-class-group-title">${title}</span>
        <button type="button" class="qz-class-group-all" data-group-all="${key}">Tümü</button>
        ${groups[key].map((c) => `<button type="button" class="qz-class-check-btn" data-class="${c}">${c}</button>`).join('')}
      </div>`;
  }).join('');

  qzClassGridEl.querySelectorAll('.qz-class-check-btn').forEach((btn) => {
    btn.addEventListener('click', () => btn.classList.toggle('is-checked'));
  });
  qzClassGridEl.querySelectorAll('[data-group-all]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const group = qzClassGridEl.querySelector(`.qz-class-group[data-group="${btn.dataset.groupAll}"]`);
      const btns = group.querySelectorAll('.qz-class-check-btn');
      const allChecked = Array.from(btns).every((b) => b.classList.contains('is-checked'));
      btns.forEach((b) => b.classList.toggle('is-checked', !allChecked));
    });
  });
}

function getSelectedClassNames() {
  return Array.from(qzClassGridEl.querySelectorAll('.qz-class-check-btn.is-checked')).map((b) => b.dataset.class);
}

async function initQuizTab() {
  quizTabLoaded = true;
  try {
    const classes = await getJSON('/api/admin/classes');
    renderClassGrid(classes);
    const decks = await getJSON('/api/decks');
    decks.forEach((d) => {
      const opt = document.createElement('option');
      opt.value = d.slug; opt.textContent = d.title;
      qzDeckEl.appendChild(opt);
    });
  } catch (err) {
    // getJSON zaten yönlendirdi/no-access gösterdi
  }
  await loadQuizWindows();
  await loadQuizDuels();
}

qzDeckEl.addEventListener('change', async () => {
  qzUnitEl.innerHTML = '';
  if (!qzDeckEl.value) {
    qzUnitEl.disabled = true;
    qzUnitEl.appendChild(new Option('Önce deste seç', ''));
    return;
  }
  try {
    const units = await getJSON(`/api/decks/${qzDeckEl.value}/units`);
    qzUnitEl.disabled = false;
    units.forEach((u) => {
      const label = `Ünite ${u.unit}${u.name ? ' — ' + u.name : ''} (${u.wordCount} kelime)`;
      const opt = new Option(label, u.unit);
      if (u.wordCount < 4) opt.disabled = true;
      qzUnitEl.appendChild(opt);
    });
  } catch (err) {
    alert(err.message || 'Üniteler yüklenemedi.');
  }
});

qzCreateBtn.addEventListener('click', async () => {
  qzFormErrorEl.style.display = 'none';
  const classNames = getSelectedClassNames();
  const deckSlug = qzDeckEl.value;
  const unit = Number(qzUnitEl.value);
  const startsAt = qzStartsEl.value;
  const endsAt = qzEndsEl.value;
  const durationSeconds = Number(qzDurationEl.value) || 300;
  const questionCount = Number(qzQuestionCountEl.value) || 4;

  if (!classNames.length || !deckSlug || !Number.isInteger(unit) || !startsAt || !endsAt) {
    qzFormErrorEl.textContent = 'En az bir sınıf, deste, ünite, başlangıç ve bitiş zamanı zorunlu.';
    qzFormErrorEl.style.display = '';
    return;
  }

  try {
    await sendJSON('/api/admin/quiz/windows', 'POST', {
      classNames, deckSlug, unit,
      startsAt: new Date(startsAt).toISOString(),
      endsAt: new Date(endsAt).toISOString(),
      durationSeconds, questionCount,
    });
    qzStartsEl.value = '';
    qzEndsEl.value = '';
    qzClassGridEl.querySelectorAll('.qz-class-check-btn.is-checked').forEach((b) => b.classList.remove('is-checked'));
    await loadQuizWindows();
  } catch (err) {
    qzFormErrorEl.textContent = err.message || 'Pencere oluşturulamadı.';
    qzFormErrorEl.style.display = '';
  }
});

function qzWindowStatus(w) {
  const now = new Date();
  if (now < new Date(w.starts_at)) return { key: 'upcoming', label: 'Yaklaşan' };
  if (now > new Date(w.ends_at)) return { key: 'ended', label: 'Bitti' };
  return { key: 'active', label: 'Aktif' };
}

async function renderQuizWindowsInto(source, listEl, emptyHintEl) {
  try {
    const windows = await getJSON(`/api/admin/quiz/windows?source=${source}`);
    emptyHintEl.style.display = windows.length ? 'none' : '';
    if (!windows.length) { listEl.innerHTML = ''; return; }

    listEl.innerHTML = `
      <table class="qz-windows-table">
        <thead>
          <tr><th>Sınıf</th><th>Deste / Ünite</th><th>Başlangıç</th><th>Bitiş</th><th>Katılım</th><th>Durum</th></tr>
        </thead>
        <tbody>
          ${windows.map((w) => {
            const status = qzWindowStatus(w);
            return `
              <tr class="qz-row--clickable" data-window-id="${w.id}">
                <td>${(w.class_names || []).join(', ')}</td>
                <td>${deckTitleFor(w.deck_slug)} · Ünite ${w.unit}</td>
                <td>${qzFormatDateTime(w.starts_at)}</td>
                <td>${qzFormatDateTime(w.ends_at)}</td>
                <td>${w.finished_count}/${w.attempt_count}</td>
                <td><span class="qz-status-pill qz-status-pill--${status.key}">${status.label}</span></td>
              </tr>`;
          }).join('')}
        </tbody>
      </table>`;

    listEl.querySelectorAll('tr[data-window-id]').forEach((row) => {
      row.addEventListener('click', () => openQuizDetail(Number(row.dataset.windowId)));
    });
  } catch (err) {
    // getJSON zaten yönlendirdi/no-access gösterdi
  }
}

async function loadQuizWindows() {
  await renderQuizWindowsInto('teacher', qzWindowsListEl, qzWindowsEmptyHintEl);
}

async function loadQuizDuels() {
  const listEl = document.getElementById('qz-duels-list');
  const emptyEl = document.getElementById('qz-duels-empty-hint');
  await renderQuizWindowsInto('student', listEl, emptyEl);
}

async function openQuizDetail(windowId) {
  try {
    const data = await getJSON(`/api/admin/quiz/windows/${windowId}`);
    qzDetailTitle.textContent = `${deckTitleFor(data.window.deck_slug)} · Ünite ${data.window.unit} · ${(data.window.class_names || []).join(', ')}`;

    const unmatched = data.attempts.filter((a) => a.status !== 'in_progress' && !a.matchId);

    const attemptsRows = data.attempts.map((a) => `
      <tr>
        <td>${a.displayName}</td>
        <td>${a.status === 'in_progress' ? 'Devam ediyor' : a.status === 'expired' ? 'Süre doldu' : 'Bitti'}</td>
        <td>${a.correctCount === null || a.correctCount === undefined ? '—' : a.correctCount}</td>
        <td>${qzFormatDuration(a.durationSeconds)}</td>
        <td>${a.matchId ? 'Eşleşti' : '—'}</td>
      </tr>`).join('');

    const matchesRows = data.matches.map((m) => {
      const resultText = m.isTie ? 'Berabere'
        : m.winnerAttemptId === m.attempt1.id ? `${m.attempt1.displayName} kazandı`
        : m.attempt2 && m.winnerAttemptId === m.attempt2.id ? `${m.attempt2.displayName} kazandı`
        : 'Bekleniyor';
      return `<div class="qz-match-row"><span>${m.attempt1.displayName} vs ${m.attempt2 ? m.attempt2.displayName : '(bekleniyor)'} <em>(${m.method})</em></span><strong>${resultText}</strong></div>`;
    }).join('') || '<p class="q-empty-hint">Henüz eşleşme yok.</p>';

    // Öğrenci düellolarında öğretmen manuel eşleştirme yapamaz (backend de
    // bunu reddediyor) — bu yüzden UI'da da hiç gösterilmiyor.
    const isDuelWindow = data.window.source === 'student';
    const manualMatchHtml = !isDuelWindow && unmatched.length >= 2 ? `
      <div class="qz-match-select">
        <select id="qz-manual-a">${unmatched.map((a) => `<option value="${a.id}">${a.displayName}</option>`).join('')}</select>
        <span>vs</span>
        <select id="qz-manual-b">${unmatched.map((a) => `<option value="${a.id}">${a.displayName}</option>`).join('')}</select>
        <button class="btn btn-secondary" id="qz-manual-match-btn" type="button">Eşleştir</button>
      </div>` : '';

    qzDetailBody.innerHTML = `
      <h4 class="analytics-heading">Denemeler</h4>
      <table class="qz-windows-table">
        <thead><tr><th>Öğrenci</th><th>Durum</th><th>Doğru</th><th>Süre</th><th>Eşleşme</th></tr></thead>
        <tbody>${attemptsRows || '<tr><td colspan="5">Henüz katılım yok.</td></tr>'}</tbody>
      </table>
      <h4 class="analytics-heading">Eşleşmeler</h4>
      ${matchesRows}
      ${manualMatchHtml ? `<h4 class="analytics-heading">Manuel Eşleştir</h4>${manualMatchHtml}` : ''}
    `;

    const manualBtn = document.getElementById('qz-manual-match-btn');
    if (manualBtn) {
      manualBtn.addEventListener('click', async () => {
        const a = Number(document.getElementById('qz-manual-a').value);
        const b = Number(document.getElementById('qz-manual-b').value);
        if (a === b) { alert('Aynı öğrenciyi iki kez seçemezsin.'); return; }
        try {
          await sendJSON(`/api/admin/quiz/windows/${windowId}/match`, 'POST', { attempt1Id: a, attempt2Id: b });
          await openQuizDetail(windowId);
          await loadQuizWindows();
        } catch (err) {
          alert(err.message || 'Eşleştirme yapılamadı.');
        }
      });
    }

    qzDetailModal.style.display = '';
  } catch (err) {
    alert(err.message || 'Detay yüklenemedi.');
  }
}

document.getElementById('qz-detail-close').addEventListener('click', () => { qzDetailModal.style.display = 'none'; });

// --- Tüm popup'lar için: ESC ile kapatma + arka plana tıklayınca kapatma ---
const ALL_MODALS = [notesModal, personalAnswersModal, topicDetailModal, wheelModal, qzDetailModal, wrongWordsModal];

document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  ALL_MODALS.forEach((m) => { if (m && m.style.display !== 'none') m.style.display = 'none'; });
});

ALL_MODALS.forEach((modal) => {
  if (!modal) return;
  modal.addEventListener('click', (e) => {
    if (e.target === modal) modal.style.display = 'none';
  });
});

(async function init() {
  try {
    const me = await getJSON('/api/auth/me');
    document.getElementById('user-name').textContent = me.displayName;
    if (!me.isOwner) {
      showOnly(noAccessEl);
      return;
    }
    showOnly(adminContentEl);
    await loadClassFilterOptions();
    await loadStudents();
    // Badge için bekleyen talep sayısını arka planda çek
    loadWordRequests();
  } catch (err) {
    // getJSON zaten yönlendirdi/no-access gösterdi
  }
})();
