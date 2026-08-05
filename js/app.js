// DTM Smart Quiz - js/app.js
// Oʻzbekcha interfeys, bloklar, anti-cheat, localStorage, PDF sertifikat

(() => {
  // Konfiguratsiya
  const TANLOV_BLOCK_COUNT = 2;
  const TANLOV_PER_BLOCK = 30;
  const TANLOV_POINT = 3.1;

  const MAJBURIY_BLOCKS = [
    { key: 'ona_tili', name: "Majburiy: Ona tili", questions: 10, point: 1.1 },
    { key: 'matematika', name: "Majburiy: Matematika", questions: 10, point: 1.1 },
    { key: 'tarix', name: "Majburiy: Tarix", questions: 10, point: 1.1 }
  ];

  const OPTIONS = ['A','B','C','D'];
  const STORAGE_KEY = 'dtm_quiz_state_v1';
  const MAX_CHEAT_ALLOWED = 1;

  // App state
  let state = {
    student: { name: '', group: '' },
    blocks: [], // { type: 'tanlov'|'majburiy', name, questions: [{text, options, correct}], pointsPerQuestion }
    currentBlockIndex: 0,
    currentQuestionIndex: 0,
    answers: {}, // "blockIndex-qIndex": selectedOption
    cheatCount: 0,
    isQuizActive: false,
    isDisqualified: false
  };

  // DOM
  const els = {
    startScreen: document.getElementById('start-screen'),
    startForm: document.getElementById('start-form'),
    restoreBtn: document.getElementById('restore-btn'),
    quizScreen: document.getElementById('quiz-screen'),
    resultScreen: document.getElementById('result-screen'),
    displayStudent: document.getElementById('display-student'),
    displayGroup: document.getElementById('display-group'),
    currentBlockName: document.getElementById('current-block-name'),
    questionText: document.getElementById('question-text'),
    questionMeta: document.getElementById('question-meta'),
    optionsContainer: document.getElementById('options-container'),
    progressText: document.getElementById('progress-text'),
    warningCounter: document.getElementById('warning-counter'),
    cheatModal: document.getElementById('cheat-modal'),
    cheatCountText: document.getElementById('cheat-count-text'),
    resScore: document.getElementById('res-score'),
    resStatus: document.getElementById('res-status'),
    maxScore: document.getElementById('max-score'),
    resultBreakdown: document.getElementById('result-breakdown'),
    certificateWrapper: document.getElementById('certificate-wrapper'),
    certTemplate: document.getElementById('certificate-template'),
    certName: document.getElementById('cert-student-name'),
    certGroup: document.getElementById('cert-student-group'),
    certDate: document.getElementById('cert-date'),
    certTotalScore: document.getElementById('cert-total-score'),
    certPercent: document.getElementById('cert-percent'),
    certTableBody: document.getElementById('cert-table-body'),
    nextBtn: document.getElementById('next-btn')
  };

  // Inits
  async function init() {
    await tryLoadExternalQuestions();
    buildBlocks();
    bindStartForm();
    loadState();
    setupKeyboard();
  }

  // Try to load external questions from js/questions.json
  async function tryLoadExternalQuestions() {
    try {
      const res = await fetch('/js/questions.json', { cache: 'no-store' });
      if (!res.ok) {
        // try raw.githubusercontent URL (useful when testing)
        const rawUrl = 'https://raw.githubusercontent.com/logickeys0220-ui/Dtm-quize/main/js/questions.json';
        const r2 = await fetch(rawUrl, { cache: 'no-store' });
        if (!r2.ok) return;
        const parsed = await r2.json();
        if (parsed && Array.isArray(parsed.blocks)) {
          window.EXTERNAL_QUESTIONS = parsed.blocks;
          console.log('Loaded external questions from raw.githubusercontent');
        }
        return;
      }
      const parsed = await res.json();
      if (parsed && Array.isArray(parsed.blocks)) {
        window.EXTERNAL_QUESTIONS = parsed.blocks;
        console.log('Loaded external questions from /js/questions.json');
      }
    } catch (e) {
      console.warn('External questions not loaded:', e);
    }
  }

  // Build blocks + sample questions (placeholder). If external questions are found, use them.
  function buildBlocks() {
    // If external questions loaded, use them directly
    if (window.EXTERNAL_QUESTIONS && Array.isArray(window.EXTERNAL_QUESTIONS) && window.EXTERNAL_QUESTIONS.length) {
      state.blocks = window.EXTERNAL_QUESTIONS;
      console.log('Using external questions, blocks:', state.blocks.length);
      return;
    }

    state.blocks = [];

    for (let b = 0; b < TANLOV_BLOCK_COUNT; b++) {
      const block = {
        type: 'tanlov',
        name: `Tanlov blok ${b+1}`,
        pointsPerQuestion: TANLOV_POINT,
        questions: []
      };
      for (let q = 0; q < TANLOV_PER_BLOCK; q++) {
        const qnum = q + 1;
        block.questions.push({
          text: `Tanlov blok ${b+1} — Savol ${qnum}: (Namuna savol) Bu savolning matni o'zgartiriladi.`,
          options: [
            `A) Javob A (Tanlov ${qnum})`,
            `B) Javob B (Tanlov ${qnum})`,
            `C) Javob C (Tanlov ${qnum})`,
            `D) Javob D (Tanlov ${qnum})`
          ],
          correct: OPTIONS[(q) % OPTIONS.length] // deterministik: A,B,C,D,...
        });
      }
      state.blocks.push(block);
    }

    // Majburiy bloklar: Ona tili, Matematika, Tarix
    MAJBURIY_BLOCKS.forEach(mb => {
      const block = {
        type: 'majburiy',
        name: mb.name,
        pointsPerQuestion: mb.point,
        questions: []
      };
      for (let q = 0; q < mb.questions; q++) {
        const qnum = q + 1;
        block.questions.push({
          text: `${mb.name} — Savol ${qnum}: (Namuna) Bu savol matni keyinchalik almashtiriladi.`,
          options: [
            `A) Javob A`,
            `B) Javob B`,
            `C) Javob C`,
            `D) Javob D`
          ],
          correct: OPTIONS[(q + 1) % OPTIONS.length]
        });
      }
      state.blocks.push(block);
    });
  }

  // Start quiz
  function startQuiz() {
    const nameIn = document.getElementById('student-name').value.trim();
    const groupIn = document.getElementById('student-group').value.trim();
    if (!nameIn || !groupIn) {
      alert("Iltimos, ismingiz va guruhingizni kiriting!");
      return;
    }
    state.student.name = nameIn;
    state.student.group = groupIn;
    state.isQuizActive = true;
    state.isDisqualified = false;
    state.cheatCount = 0;

    // Reset indexes if starting fresh
    state.currentBlockIndex = 0;
    state.currentQuestionIndex = 0;
    state.answers = {};

    saveState();
    showQuizScreen();
    renderQuestion();
    setupAntiCheatListeners();
  }

  // Restore button if saved state exists
  function bindStartForm() {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      els.restoreBtn.classList.remove('hidden');
      els.restoreBtn.addEventListener('click', () => {
        loadState();
        if (state.student.name) {
          document.getElementById('student-name').value = state.student.name;
          document.getElementById('student-group').value = state.student.group;
        }
        if (state.isQuizActive) {
          showQuizScreen();
          renderQuestion();
          setupAntiCheatListeners();
        }
      });
    }
  }

  // Show quiz screen
  function showQuizScreen() {
    els.startScreen.classList.add('hidden');
    els.quizScreen.classList.remove('hidden');
    els.resultScreen.classList.add('hidden');
    els.displayStudent.textContent = state.student.name;
    els.displayGroup.textContent = state.student.group;
    updateWarningCounter();
  }

  // Render current question
  function renderQuestion() {
    const block = state.blocks[state.currentBlockIndex];
    const q = block.questions[state.currentQuestionIndex];

    els.currentBlockName.textContent = block.name;
    els.questionText.textContent = q.text;
    els.questionMeta.textContent = `${block.name} — ${state.currentQuestionIndex + 1} / ${block.questions.length}`;
    els.progressText.textContent = `${getGlobalQuestionNumber()} / ${getTotalQuestions()}`;

    // Options
    els.optionsContainer.innerHTML = '';
    q.options.forEach((optText, idx) => {
      const opt = OPTIONS[idx];
      const btn = document.createElement('button');
      btn.className = 'w-full text-left p-4 rounded-xl border border-slate-200 hover:border-blue-600 hover:bg-blue-50 transition font-medium';
      btn.setAttribute('role','listitem');
      btn.setAttribute('data-option', opt);
      btn.innerHTML = `<span class="font-bold mr-2">${opt})</span> ${optText.replace(/^[A-D]\)\s*/, '')}`;
      btn.onclick = () => selectOption(opt);
      // highlight if already selected
      const key = `${state.currentBlockIndex}-${state.currentQuestionIndex}`;
      if (state.answers[key] === opt) {
        btn.classList.add('bg-blue-50','border-blue-600');
      }
      els.optionsContainer.appendChild(btn);
    });

    // Disable next if no answer (allow user to skip? here we allow next but recommend answer)
    // Update next button text
    els.nextBtn.textContent = isLastQuestion() ? 'Yakunlash' : 'Keyingi ▶';
  }

  function selectOption(option) {
    const key = `${state.currentBlockIndex}-${state.currentQuestionIndex}`;
    state.answers[key] = option;
    saveState();
    renderQuestion();
  }

  // Next question or finish
  function nextQuestion() {
    // If last question in last block => finish
    if (isLastQuestionGlobal()) {
      finishQuizNormally();
      return;
    }

    // Advance indices
    if (state.currentQuestionIndex + 1 < state.blocks[state.currentBlockIndex].questions.length) {
      state.currentQuestionIndex++;
    } else {
      // move to next block
      state.currentBlockIndex++;
      state.currentQuestionIndex = 0;
    }
    saveState();
    renderQuestion();
  }

  function isLastQuestion() {
    return state.currentQuestionIndex + 1 === state.blocks[state.currentBlockIndex].questions.length;
  }

  function isLastQuestionGlobal() {
    return getGlobalQuestionNumber() === getTotalQuestions();
  }

  function getTotalQuestions() {
    return state.blocks.reduce((s,b) => s + b.questions.length, 0);
  }

  function getGlobalQuestionNumber() {
    let count = 0;
    for (let i=0;i<state.blocks.length;i++) {
      if (i < state.currentBlockIndex) {
        count += state.blocks[i].questions.length;
      } else if (i === state.currentBlockIndex) {
        count += state.currentQuestionIndex + 1;
      }
    }
    return count;
  }

  // Finish normally
  function finishQuizNormally() {
    if (!confirm("Testni yakunlamoqchimisiz? Javoblar saqlanadi va baholanadi.")) return;
    state.isQuizActive = false;
    removeAntiCheatListeners();
    saveState();
    showResults();
  }

  // Compute scores and show results
  function showResults() {
    els.quizScreen.classList.add('hidden');
    els.resultScreen.classList.remove('hidden');

    if (state.isDisqualified) {
      els.resScore.textContent = "0.0";
      els.resStatus.textContent = "⚠️ Qoidabuzarlik sababli bekor qilindi";
      els.resStatus.className = "text-xs font-semibold text-red-600";
      els.maxScore.textContent = calculateMaxScore().toFixed(1);
      return;
    }

    const breakdown = [];
    let totalScore = 0;

    state.blocks.forEach((block, bi) => {
      const qCount = block.questions.length;
      let correct = 0;
      for (let qi=0; qi<qCount; qi++) {
        const key = `${bi}-${qi}`;
        const selected = state.answers[key];
        if (selected && selected === block.questions[qi].correct) correct++;
      }
      const blockScore = correct * block.pointsPerQuestion;
      totalScore += blockScore;
      breakdown.push({
        name: block.name,
        questions: qCount,
        correct,
        blockScore: blockScore
      });
    });

    els.resScore.textContent = totalScore.toFixed(1);
    els.maxScore.textContent = calculateMaxScore().toFixed(1);
    els.resStatus.textContent = "✅ Halol topshirildi";
    els.resStatus.className = "text-xs font-semibold text-green-600";

    // Breakdown UI
    els.resultBreakdown.innerHTML = `<h3 class="font-bold mb-2">Bloklar bo'yicha natija:</h3>`;
    const list = document.createElement('div');
    list.className = 'space-y-2';
    breakdown.forEach(b => {
      const div = document.createElement('div');
      div.className = 'p-3 border rounded-xl bg-white';
      div.innerHTML = `<div class="flex justify-between"><div><strong>${b.name}</strong><div class="text-xs text-slate-500">${b.correct} ta to'g'ri javob / ${b.questions} ta</div></div><div`;
      // simple breakdown - avoid heavy markup here
      list.appendChild(div);
    });
    els.resultBreakdown.appendChild(list);

    saveState(); // final state
  }

  function calculateMaxScore() {
    return state.blocks.reduce((s,b) => s + b.questions.length * b.pointsPerQuestion, 0);
  }

  // Anti-cheat listeners
  function setupAntiCheatListeners() {
    document.addEventListener('visibilitychange', handleUserLeave);
    window.addEventListener('blur', handleUserLeave);
    window.onbeforeunload = function(e) {
      if (state.isQuizActive) {
        e.preventDefault();
        e.returnValue = "Test davom etmoqda!";
        return "Test davom etmoqda!";
      }
    };
  }

  function removeAntiCheatListeners() {
    document.removeEventListener('visibilitychange', handleUserLeave);
    window.removeEventListener('blur', handleUserLeave);
    window.onbeforeunload = null;
  }

  function handleUserLeave() {
    if (!state.isQuizActive) return;
    if (document.hidden || !document.hasFocus()) {
      state.cheatCount++;
      els.warningCounter.textContent = state.cheatCount;
      const remaining = Math.max(0, MAX_CHEAT_ALLOWED - state.cheatCount + 1);
      els.cheatCountText.textContent = remaining;
      els.cheatModal.classList.remove('hidden');

      if (state.cheatCount > MAX_CHEAT_ALLOWED) {
        forceFinishQuiz("Boshqa ilovalarga o'tganligi sababli (Qoidabuzarlik)");
      }
      saveState();
    }
  }

  window.closeCheatModal = function() {
    els.cheatModal.classList.add('hidden');
  };

  function forceFinishQuiz(reason) {
    state.isQuizActive = false;
    state.isDisqualified = true;
    removeAntiCheatListeners();
    els.cheatModal.classList.add('hidden');
    alert(`⛔ TEST MAJBURAN YAKUNLANDI!\nSababi: ${reason}`);
    showResults();
    saveState();
  }

  // Save / Load state
  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      console.warn("State saqlanmadi:", e);
    }
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      // minimal validation
      if (parsed && parsed.blocks) {
        state = parsed;
        // ensure blocks exist if structure differs
        if (!state.blocks || state.blocks.length === 0) buildBlocks();
      }
    } catch (e) {
      console.warn("State yuklashda xato:", e);
    }
  }

  window.resetAll = function() {
    if (!confirm("Testni qayta boshlamoqchimisiz? Saqlangan holat o'chiriladi.")) return;
    localStorage.removeItem(STORAGE_KEY);
    location.reload();
  };

  // PDF sertifikat
  window.generatePDFCertificate = function() {
    // populate certificate fields
    els.certName.textContent = state.student.name ? state.student.name.toUpperCase() : '---';
    els.certGroup.textContent = state.student.group ? `Guruh / Sinf: ${state.student.group}` : '---';
    els.certDate.textContent = `SANA: ${new Date().toLocaleDateString('uz-UZ')}`;

    // calculate totals and breakdown
    let totalScore = 0;
    const breakdown = [];
    state.blocks.forEach((block, bi) => {
      const qCount = block.questions.length;
      let correct = 0;
      for (let qi=0; qi<qCount; qi++) {
        const key = `${bi}-${qi}`;
        const selected = state.answers[key];
        if (selected && selected === block.questions[qi].correct) correct++;
      }
      const blockScore = correct * block.pointsPerQuestion;
      totalScore += blockScore;
      breakdown.push({ name: block.name, questions: qCount, correct, blockScore });
    });

    els.certTotalScore.textContent = totalScore.toFixed(1);
    const percent = (totalScore / calculateMaxScore()) * 100;
    els.certPercent.textContent = `Umumiy ko'rsatkich: ${percent.toFixed(1)}%`;

    // fill table
    els.certTableBody.innerHTML = '';
    breakdown.forEach(b => {
      const tr = document.createElement('tr');
      tr.innerHTML = `<td class="p-2.5 border border-slate-300 font-bold text-slate-800">${escapeHtml(b.name)}</td>
        <td class="p-2.5 border border-slate-300 text-center">${b.questions} ta</td>
        <td class="p-2.5 border border-slate-300 text-center font-bold text-blue-700">${b.correct} ta</td>
        <td class="p-2.5 border border-slate-300 text-right font-extrabold text-slate-900">${b.blockScore.toFixed(1)}</td>`;
      els.certTableBody.appendChild(tr);
    });

    // Show element and generate pdf
    els.certificateWrapper.classList.remove('hidden');
    const element = els.certTemplate;
    const opt = {
      margin:       10,
      filename:     `DTM_Sertifikat_${(state.student.name || 'user').replace(/\s+/g, '_')}.pdf`,
      image:        { type: 'jpeg', quality: 0.98 },
      html2canvas:  { scale: 2, logging: false, useCORS: true },
      jsPDF:        { unit: 'pt', format: 'a4', orientation: 'landscape' }
    };

    html2pdf().set(opt).from(element).save().then(() => {
      els.certificateWrapper.classList.add('hidden');
    }).catch(err => {
      els.certificateWrapper.classList.add('hidden');
      alert('PDF yaratilishda xatolik yuz berdi.');
      console.error(err);
    });
  };

  function escapeHtml(s) {
    if (!s) return '';
    return s.replace(/[&<>'"]/g, function(m){ return ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":"&#39;"})[m]; });
  }

  // Keyboard
  function setupKeyboard() {
    document.addEventListener('keydown', (e) => {
      if (!state.isQuizActive) return;
      const key = e.key.toUpperCase();
      if (['A','B','C','D','1','2','3','4'].includes(key)) {
        e.preventDefault();
        if (['1','2','3','4'].includes(key)) {
          const idx = parseInt(key) - 1;
          selectOption(OPTIONS[idx]);
        } else {
          selectOption(key);
        }
      } else if (e.key === 'Enter') {
        e.preventDefault();
        nextQuestion();
      }
    });
  }

  // Utilities
  function updateWarningCounter() {
    els.warningCounter.textContent = state.cheatCount || 0;
  }

  // Init on load
  window.addEventListener('DOMContentLoaded', () => {
    // call async init and catch errors
    init().catch(err => console.error('Init error:', err));

    // If there is saved state and quiz active, offer restore
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.isQuizActive) {
          // show restore button already bound
        }
      } catch(e){}
    }
  });

  // Expose startQuiz to global for button inline call
  window.startQuiz = startQuiz;
  window.nextQuestion = nextQuestion;
  window.selectOption = selectOption;
  window.finishQuizNormally = finishQuizNormally;
})();
