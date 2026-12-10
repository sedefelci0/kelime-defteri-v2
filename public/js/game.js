const DECKS = [
  { slug: 'yokdil', title: 'YÖKDİL' },
  { slug: '5-sinif', title: '5. Sınıf' },
  { slug: '6-sinif', title: '6. Sınıf' },
  { slug: '7-sinif', title: '7. Sınıf' },
  { slug: '8-sinif', title: '8. Sınıf' },
];

const params = new URLSearchParams(location.search);
const deckSelect = document.getElementById('deck-select');
const unitSelect = document.getElementById('unit-select');
const startBtn = document.getElementById('start-btn');
const setupPanel = document.getElementById('setup-panel');
const roundPanel = document.getElementById('round-panel');
const resultsPanel = document.getElementById('results-panel');
const setupError = document.getElementById('setup-error');
const letterBank = document.getElementById('letter-bank');
const answerBoard = document.getElementById('answer-board');
const choiceBank = document.getElementById('choice-bank');
const gameFeedback = document.getElementById('game-feedback');
const wordKey = (deck, unit) => `word-game-best:${deck}:${unit}`;

let currentDeck = null;
let currentUnit = null;
let currentMode = 'letters';
let currentWords = [];
let roundWords = [];
let questionIndex = 0;
let score = 0;
let streak = 0;
let knownWords = [];
let missedWords = [];
let tiles = [];
let selectedTileIds = [];
let selectedChoice = null;
let hintTranslationShown = false;
let questionPenalty = 0;
let answered = false;

async function getJSON(url) {
  const response = await fetch(url, { credentials: 'same-origin' });
  if (response.status === 401) { location.href = '/'; throw new Error('Oturum açman gerekiyor.'); }
  const body = await response.json();
  if (!response.ok) throw new Error(body.error || 'Veriler yüklenemedi.');
  return body;
}

function shuffle(items) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function setSetupError(message) {
  setupError.textContent = message || '';
  setupError.hidden = !message;
}

function updateStartState() {
  startBtn.disabled = !(deckSelect.value && unitSelect.value);
}

async function loadUnits(deckSlug, requestedUnit) {
  unitSelect.disabled = true;
  unitSelect.innerHTML = '<option value="">Üniteler yükleniyor…</option>';
  startBtn.disabled = true;
  setSetupError('');
  try {
    const units = await getJSON(`/api/decks/${encodeURIComponent(deckSlug)}/units`);
    unitSelect.innerHTML = '<option value="">Ünite seç</option>';
    units.forEach((unit) => {
      const option = document.createElement('option');
      option.value = unit.unit;
      option.textContent = `${unit.name || `Ünite ${unit.unit}`} · ${unit.wordCount} kelime`;
      unitSelect.appendChild(option);
    });
    unitSelect.disabled = units.length === 0;
    if (requestedUnit && units.some((unit) => String(unit.unit) === String(requestedUnit))) {
      unitSelect.value = String(requestedUnit);
    }
    updateStartState();
  } catch (error) {
    unitSelect.innerHTML = '<option value="">Üniteler yüklenemedi</option>';
    setSetupError(error.message);
  }
}

function renderRoundHeader() {
  const deck = DECKS.find((item) => item.slug === currentDeck);
  document.getElementById('round-category').textContent = deck?.title || '';
  document.getElementById('round-unit').textContent = unitSelect.selectedOptions[0]?.textContent.split(' · ')[0] || `Ünite ${currentUnit}`;
  document.getElementById('best-value').textContent = localStorage.getItem(wordKey(currentDeck, currentUnit)) || '0';
}

function beginRound(words) {
  roundWords = shuffle(words).slice(0, 10);
  questionIndex = 0;
  score = 0;
  streak = 0;
  knownWords = [];
  missedWords = [];
  resultsPanel.hidden = true;
  setupPanel.hidden = true;
  roundPanel.hidden = false;
  renderRoundHeader();
  renderQuestion();
}

async function startGame() {
  currentDeck = deckSelect.value;
  currentUnit = unitSelect.value;
  setSetupError('');
  startBtn.disabled = true;
  startBtn.textContent = 'Yükleniyor…';
  try {
    const data = await getJSON(`/api/words?deck=${encodeURIComponent(currentDeck)}&unit=${encodeURIComponent(currentUnit)}`);
    currentWords = data.words.filter((word) => word.english && word.turkish_meaning);
    if (!currentWords.length) throw new Error('Bu ünitede oynanacak kelime bulunamadı.');
    if (currentWords.length < 10) setSetupError(`Bu ünitede ${currentWords.length} kelime var; turun tamamı kullanılacak.`);
    else setSetupError('');
    beginRound(currentWords);
  } catch (error) {
    setSetupError(error.message);
  } finally {
    startBtn.innerHTML = 'Oyuna başla <span aria-hidden="true">→</span>';
    updateStartState();
  }
}

function currentWord() { return roundWords[questionIndex]; }
function wordLetters(word) { return [...word.english].filter((char) => /[a-z0-9]/i.test(char)); }
function normalizeAnswer(value) { return value.toLocaleLowerCase('en-US').replace(/[^a-z0-9]/g, ''); }
function hideAnswer(text, answer) {
  if (!text || !answer) return text || '';
  const escapedAnswer = answer.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const answerPattern = new RegExp(`(^|[^a-z])(${escapedAnswer})(?=$|[^a-z])`, 'i');
  return text.replace(answerPattern, '$1_____');
}

function renderQuestion() {
  const word = currentWord();
  if (!word) return finishRound();
  answered = false;
  hintTranslationShown = false;
  questionPenalty = 0;
  selectedChoice = null;
  selectedTileIds = [];
  const letters = wordLetters(word);
  tiles = shuffle(letters.map((char, id) => ({ id, char })));
  document.getElementById('question-count').textContent = `${questionIndex + 1} / ${roundWords.length}`;
  document.getElementById('score-value').textContent = score;
  document.getElementById('streak-value').textContent = streak;
  document.getElementById('round-progress-fill').style.width = `${(questionIndex / roundWords.length) * 100}%`;
  document.getElementById('question-translation').hidden = true;
  const isYokdil = currentDeck === 'yokdil';
  const context = hideAnswer(word.example_sentence, word.english);
  const englishDefinition = hideAnswer(word.english_explanation, word.english);
  const englishClue = englishDefinition || context || 'Use the English clue to find the word.';
  const questionPrompt = isYokdil
    ? context || englishDefinition || 'Find the word from its academic context.'
    : englishClue;
  document.getElementById('question-translation').textContent = isYokdil
    ? `Türkçesi: ${word.turkish_meaning}`
    : `Example: ${context || 'Think of the word in context.'}`;
  document.getElementById('question-label').textContent = isYokdil
    ? 'Akademik örnek'
    : englishDefinition ? 'English definition' : 'English example';
  document.getElementById('question-prompt').textContent = questionPrompt;
  document.getElementById('meaning-hint-btn').textContent = isYokdil ? 'Türkçesini gör' : 'Örnek cümleyi gör';
  gameFeedback.textContent = '';
  gameFeedback.classList.remove('is-wrong');
  document.getElementById('play-actions').hidden = false;
  document.getElementById('next-btn').hidden = true;
  answerBoard.hidden = currentMode === 'choice';
  letterBank.hidden = currentMode === 'choice';
  choiceBank.hidden = currentMode !== 'choice';
  document.getElementById('letter-hint-btn').hidden = currentMode === 'choice';
  document.getElementById('clear-answer-btn').hidden = currentMode === 'choice';
  if (currentMode === 'choice') renderChoices(word);
  else renderTiles(word);
}

function renderTiles(word) {
  answerBoard.innerHTML = '';
  let slotIndex = 0;
  [...word.english].forEach((char) => {
    if (/[a-z0-9]/i.test(char)) {
      const slot = document.createElement('span');
      slot.className = 'answer-slot';
      slot.dataset.slot = String(slotIndex++);
      answerBoard.appendChild(slot);
    } else if (char === ' ') {
      const space = document.createElement('span');
      space.className = 'answer-space';
      answerBoard.appendChild(space);
    } else {
      const punctuation = document.createElement('span');
      punctuation.textContent = char;
      punctuation.className = 'answer-space';
      answerBoard.appendChild(punctuation);
    }
  });
  letterBank.innerHTML = '';
  tiles.forEach((tile) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'letter-tile';
    button.textContent = tile.char;
    button.setAttribute('aria-label', `Harf ${tile.char}`);
    button.addEventListener('click', () => selectTile(tile.id));
    letterBank.appendChild(button);
  });
}

function renderChoices(word) {
  const candidates = shuffle(currentWords.filter((item) => item.id !== word.id && item.english.toLowerCase() !== word.english.toLowerCase())).slice(0, 3);
  const options = shuffle([word, ...candidates]);
  choiceBank.innerHTML = '';
  options.forEach((option) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'choice-btn';
    button.textContent = option.english;
    button.addEventListener('click', () => {
      if (answered) return;
      selectedChoice = option;
      [...choiceBank.children].forEach((item) => item.classList.toggle('is-selected', item === button));
    });
    choiceBank.appendChild(button);
  });
}

function selectTile(id) {
  if (answered || selectedTileIds.includes(id)) return;
  selectedTileIds.push(id);
  updateTileDisplay();
}

function updateTileDisplay() {
  const slots = [...answerBoard.querySelectorAll('.answer-slot')];
  slots.forEach((slot, index) => {
    const tile = tiles.find((item) => item.id === selectedTileIds[index]);
    slot.textContent = tile?.char || '';
    slot.classList.toggle('is-filled', Boolean(tile));
  });
  [...letterBank.children].forEach((button, index) => {
    button.disabled = selectedTileIds.includes(tiles[index].id);
  });
}

function removeLastLetter() {
  selectedTileIds.pop();
  updateTileDisplay();
}

function revealLetter() {
  if (answered) return;
  const target = wordLetters(currentWord());
  const selectedLetters = selectedTileIds.map((id) => tiles.find((item) => item.id === id)?.char.toLowerCase());
  let index = selectedLetters.findIndex((char, position) => char !== target[position]?.toLowerCase());
  if (index === -1) index = selectedLetters.length;
  if (index >= target.length) return;
  selectedTileIds = selectedTileIds.slice(0, index);
  const tile = tiles.find((item) => item.char.toLowerCase() === target[index].toLowerCase() && !selectedTileIds.includes(item.id));
  if (!tile) return;
  selectedTileIds.push(tile.id);
  questionPenalty += 2;
  updateTileDisplay();
}

function showTranslation() {
  if (answered || hintTranslationShown) return;
  hintTranslationShown = true;
  questionPenalty += 3;
  document.getElementById('question-translation').hidden = false;
}

function speakWord(word) {
  if (!('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(word.english);
  utterance.lang = 'en-US';
  window.speechSynthesis.speak(utterance);
}

function checkAnswer() {
  if (answered) return;
  const word = currentWord();
  const correct = currentMode === 'choice'
    ? selectedChoice?.id === word.id
    : normalizeAnswer(selectedTileIds.map((id) => tiles.find((tile) => tile.id === id)?.char || '').join('')) === normalizeAnswer(word.english);
  if (!correct) {
    answered = true;
    streak = 0;
    score = Math.max(0, score - questionPenalty);
    missedWords.push(word);
    document.getElementById('score-value').textContent = score;
    document.getElementById('streak-value').textContent = streak;
    gameFeedback.textContent = `Doğru cevap: ${word.english}`;
    gameFeedback.classList.add('is-wrong');
    revealCorrectChoice(word);
    showNextButton();
    return;
  }
  answered = true;
  streak += 1;
  const earned = Math.max(0, 10 + Math.min(streak - 1, 5) * 2 - questionPenalty);
  score += earned;
  knownWords.push(word);
  document.getElementById('score-value').textContent = score;
  document.getElementById('streak-value').textContent = streak;
  gameFeedback.textContent = `Doğru! +${earned}${streak > 1 ? ' · Seri bonusu!' : ''}`;
  speakWord(word);
  revealCorrectChoice(word);
  showNextButton();
}

function revealCorrectChoice(word) {
  if (currentMode !== 'choice') return;
  [...choiceBank.children].forEach((button) => {
    button.disabled = true;
    if (button.textContent === word.english) button.classList.add('is-selected');
  });
}

function showNextButton() {
  document.getElementById('play-actions').hidden = true;
  document.getElementById('next-btn').hidden = false;
  document.getElementById('round-progress-fill').style.width = `${((questionIndex + 1) / roundWords.length) * 100}%`;
}

function nextQuestion() {
  questionIndex += 1;
  renderQuestion();
}

function finishRound() {
  roundPanel.hidden = true;
  resultsPanel.hidden = false;
  document.getElementById('results-title').textContent = missedWords.length ? 'Tur bitti!' : 'Hepsi doğru!';
  document.getElementById('results-score').innerHTML = `Skorun: <strong>${score}</strong> · ${knownWords.length} doğru · ${missedWords.length} kaçan`;
  const best = Number(localStorage.getItem(wordKey(currentDeck, currentUnit)) || 0);
  if (score > best) localStorage.setItem(wordKey(currentDeck, currentUnit), String(score));
  document.getElementById('best-value').textContent = Math.max(score, best);
  renderWordList('known-list', knownWords, 'Bu turda henüz bilinen kelime yok.');
  renderWordList('missed-list', missedWords, 'Kaçırılan kelime yok.');
  document.getElementById('retry-missed-btn').hidden = missedWords.length === 0;
}

function renderWordList(id, words, emptyMessage) {
  const list = document.getElementById(id);
  list.innerHTML = '';
  if (!words.length) {
    const empty = document.createElement('li');
    empty.textContent = emptyMessage;
    list.appendChild(empty);
    return;
  }
  words.forEach((word) => {
    const item = document.createElement('li');
    const english = document.createElement('strong');
    english.textContent = word.english;
    item.append(english, document.createTextNode(word.turkish_meaning));
    list.appendChild(item);
  });
}

document.querySelectorAll('.game-mode-toggle button').forEach((button) => {
  button.addEventListener('click', () => {
    currentMode = button.dataset.mode;
    document.querySelectorAll('.game-mode-toggle button').forEach((item) => item.classList.toggle('is-active', item === button));
  });
});

deckSelect.addEventListener('change', () => {
  const isYokdil = deckSelect.value === 'yokdil';
  document.getElementById('mode-row').hidden = !isYokdil;
  if (!isYokdil) {
    currentMode = 'letters';
    document.querySelectorAll('.game-mode-toggle button').forEach((button) => button.classList.toggle('is-active', button.dataset.mode === 'letters'));
  }
  if (deckSelect.value) loadUnits(deckSelect.value);
  else {
    unitSelect.disabled = true;
    unitSelect.innerHTML = '<option value="">Önce kategori seç</option>';
    updateStartState();
  }
});
unitSelect.addEventListener('change', updateStartState);
startBtn.addEventListener('click', startGame);
document.getElementById('change-unit-btn').addEventListener('click', () => {
  roundPanel.hidden = true;
  setupPanel.hidden = false;
  resultsPanel.hidden = true;
});
document.getElementById('letter-hint-btn').addEventListener('click', revealLetter);
document.getElementById('meaning-hint-btn').addEventListener('click', showTranslation);
document.getElementById('clear-answer-btn').addEventListener('click', removeLastLetter);
document.getElementById('submit-btn').addEventListener('click', checkAnswer);
document.getElementById('next-btn').addEventListener('click', nextQuestion);
document.getElementById('play-again-btn').addEventListener('click', () => beginRound(currentWords));
document.getElementById('retry-missed-btn').addEventListener('click', () => beginRound(missedWords));

document.addEventListener('keydown', (event) => {
  if (roundPanel.hidden || answered || event.ctrlKey || event.altKey || event.metaKey) return;
  if (event.key === 'Enter') { event.preventDefault(); checkAnswer(); return; }
  if (event.key === 'Backspace') { event.preventDefault(); removeLastLetter(); return; }
  if (currentMode !== 'letters' || !/^[a-z0-9]$/i.test(event.key)) return;
  const tile = tiles.find((item) => item.char.toLowerCase() === event.key.toLowerCase() && !selectedTileIds.includes(item.id));
  if (tile) selectTile(tile.id);
});

async function init() {
  try {
    const availableDecks = await getJSON('/api/decks');
    const available = DECKS.filter((deck) => availableDecks.some((item) => item.slug === deck.slug));
    available.forEach((deck) => {
      const option = document.createElement('option');
      option.value = deck.slug;
      option.textContent = deck.title;
      deckSelect.appendChild(option);
    });
    if (params.get('deck') && available.some((deck) => deck.slug === params.get('deck'))) {
      deckSelect.value = params.get('deck');
      document.getElementById('mode-row').hidden = deckSelect.value !== 'yokdil';
      await loadUnits(deckSelect.value, params.get('unit'));
    }
  } catch (error) {
    setSetupError(error.message);
  }
}

init();