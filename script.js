const STORAGE_KEY = "habitly-habits-v2";
const FALLBACK_QUOTES = [
  { quote: "Great things are done by a series of small things brought together.", author: "Vincent van Gogh" },
  { quote: "It always seems impossible until it's done.", author: "Nelson Mandela" },
  { quote: "Success is the sum of small efforts, repeated day in and day out.", author: "Robert Collier" },
  { quote: "The secret of getting ahead is getting started.", author: "Mark Twain" }
];

const starterHabits = [
  { id: "read", name: "Read 20 minutes", emoji: "📚", completedDates: [] },
  { id: "water", name: "Drink enough water", emoji: "💧", completedDates: [] },
  { id: "meditate", name: "Meditate daily", emoji: "🧘", completedDates: [] },
  { id: "exercise", name: "Morning exercise", emoji: "🏃", completedDates: [] },
  { id: "coding", name: "Practice coding", emoji: "💻", completedDates: [] }
];

let habits = loadHabits();
let selectedEmoji = "🌱";
let activeFilter = "all";

const elements = {
  date: document.getElementById("todayDate"),
  form: document.getElementById("habitForm"),
  input: document.getElementById("habitName"),
  message: document.getElementById("formMessage"),
  emojiPicker: document.getElementById("emojiPicker"),
  grid: document.getElementById("habitsGrid"),
  empty: document.getElementById("emptyState"),
  done: document.getElementById("doneToday"),
  total: document.getElementById("totalHabits"),
  percent: document.getElementById("todayPercent"),
  count: document.getElementById("habitCount"),
  quote: document.getElementById("quoteText"),
  author: document.getElementById("quoteAuthor"),
  refreshQuote: document.getElementById("refreshQuote"),
  chart: document.getElementById("weeklyChart"),
  bestStreak: document.getElementById("bestStreak"),
  weeklyRate: document.getElementById("weeklyRate")
};

function getTodayKey() {
  return new Date().toLocaleDateString("en-CA");
}

function loadHabits() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === null) return starterHabits.map(habit => ({ ...habit, completedDates: [] }));

    const parsed = JSON.parse(saved);
    if (!Array.isArray(parsed)) throw new Error("Saved habit data is not an array.");

    return parsed
      .filter(habit => habit && typeof habit.name === "string")
      .map(habit => ({
        id: String(habit.id || createId()),
        name: habit.name.trim(),
        emoji: typeof habit.emoji === "string" ? habit.emoji : "🌱",
        completedDates: Array.isArray(habit.completedDates)
          ? habit.completedDates.filter(date => typeof date === "string")
          : []
      }))
      .filter(habit => habit.name.length > 0);
  } catch (error) {
    console.warn("Habitly could not read saved habits:", error);
    return starterHabits.map(habit => ({ ...habit, completedDates: [] }));
  }
}

function saveHabits() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(habits));
    return true;
  } catch (error) {
    console.error("Habitly could not save habits:", error);
    showMessage("Your browser could not save changes. Check storage settings.", false);
    return false;
  }
}

function createId() {
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
  })[character]);
}

function isCompletedToday(habit) {
  return habit.completedDates.includes(getTodayKey());
}

function getDateString(daysAgo) {
  const date = new Date();
  date.setHours(12, 0, 0, 0);
  date.setDate(date.getDate() - daysAgo);
  return [date.getFullYear(), String(date.getMonth()+1).padStart(2,"0"), String(date.getDate()).padStart(2,"0")].join("-");
}
function calculateStreak(completedDates) {
  const dates = new Set(completedDates);
  let daysAgo = dates.has(getDateString(0)) ? 0 : 1, streak = 0;
  while (dates.has(getDateString(daysAgo))) { streak++; daysAgo++; }
  return streak;
}
function getWeeklyCompletionRate() {
  if (!habits.length) return 0;
  let completed = 0;
  for (let daysAgo=0; daysAgo<7; daysAgo++) {
    const date = getDateString(daysAgo);
    completed += habits.filter(habit => habit.completedDates.includes(date)).length;
  }
  return Math.round(completed / (habits.length * 7) * 100);
}
function renderWeeklyChart() {
  if (!elements.chart) return;
  const days = [];
  for (let daysAgo=6; daysAgo>=0; daysAgo--) {
    const date = getDateString(daysAgo);
    const count = habits.filter(habit => habit.completedDates.includes(date)).length;
    const percent = habits.length ? Math.round(count / habits.length * 100) : 0;
    const label = new Date(date + "T12:00:00").toLocaleDateString("en-US", {weekday:"short"});
    days.push({date,label,percent,today:daysAgo===0});
  }
  elements.chart.innerHTML = days.map(day => `<div class="week-day ${day.today ? "today" : ""}" title="${day.date}: ${day.percent}%"><span class="week-percent">${day.percent}%</span><div class="week-track"><div class="week-bar" style="height:${day.percent}%"></div></div><span class="week-label">${day.label}</span></div>`).join("");
}

function createHabitCard(habit) {
  const completed = isCompletedToday(habit);
  const safeName = escapeHTML(habit.name);
  const safeEmoji = escapeHTML(habit.emoji);

  return `
    <article class="habit-card ${completed ? "completed" : ""}" data-id="${escapeHTML(habit.id)}">
      <div class="habit-top">
        <span class="habit-emoji" aria-hidden="true">${safeEmoji}</span>
        <span class="streak">🔥 ${calculateStreak(habit.completedDates)} day streak</span>
      </div>
      <h3>${safeName}</h3>
      <p>${completed ? "You showed up for yourself today. Well done!" : "One small step is still a step forward."}</p>
      <div class="habit-bottom">
        <span class="habit-category">DAILY HABIT</span>
        <div class="habit-actions">
          <button class="complete-btn" type="button" data-action="toggle" aria-pressed="${completed}">
            ${completed ? "✓ Completed" : "Complete"}
          </button>
          <button class="delete-btn" type="button" data-action="delete" aria-label="Delete ${safeName}" title="Delete habit">×</button>
        </div>
      </div>
    </article>`;
}

function renderHabits() {
  const visible = habits.filter(habit => activeFilter === "all" || (activeFilter === "done" ? isCompletedToday(habit) : !isCompletedToday(habit)));
  elements.grid.innerHTML = visible.map(createHabitCard).join("");
  elements.empty.hidden = visible.length !== 0;
  elements.grid.hidden = visible.length === 0;
  if (!visible.length && habits.length) {
    elements.empty.querySelector("h3").textContent = activeFilter === "done" ? "No habits completed today" : "All caught up!";
    elements.empty.querySelector("p").textContent = activeFilter === "done" ? "Complete a habit to see it here." : "There are no pending habits for today.";
  } else if (!habits.length) {
    elements.empty.querySelector("h3").textContent = "Your habit list is waiting";
    elements.empty.querySelector("p").textContent = "Add your first habit above. Small beginnings count.";
  }
  document.querySelectorAll(".habit-filter").forEach(button => {
    const selected = button.dataset.filter === activeFilter;
    button.classList.toggle("active", selected);
    button.setAttribute("aria-pressed", String(selected));
  });
  updateSummary();
  renderWeeklyChart();
}

function updateSummary() {
  const completedCount = habits.filter(isCompletedToday).length;
  const totalCount = habits.length;
  const percentage = totalCount === 0 ? 0 : Math.round((completedCount / totalCount) * 100);

  elements.done.innerHTML = `${completedCount}<span>/${totalCount}</span>`;
  elements.total.textContent = totalCount;
  elements.percent.innerHTML = `${percentage}<small>%</small>`;
  elements.count.textContent = `${totalCount} ${totalCount === 1 ? "HABIT" : "HABITS"}`;
  const best = habits.reduce((max, habit) => Math.max(max, calculateStreak(habit.completedDates)), 0);
  if (elements.bestStreak) elements.bestStreak.textContent = `${best} ${best === 1 ? "day" : "days"}`;
  if (elements.weeklyRate) elements.weeklyRate.textContent = `${getWeeklyCompletionRate()}%`;
}

function showMessage(message, success = false) {
  elements.message.textContent = message;
  elements.message.classList.toggle("success", success);
}

function addHabit(name) {
  const cleanName = name.trim().replace(/\s+/g, " ");
  if (!cleanName) {
    showMessage("Please enter a habit name before adding it.");
    elements.input.focus();
    return;
  }

  const duplicate = habits.some(habit => habit.name.toLocaleLowerCase() === cleanName.toLocaleLowerCase());
  if (duplicate) {
    showMessage("That habit is already on your list. Try a different one.");
    elements.input.focus();
    return;
  }

  habits.push({ id: createId(), name: cleanName, emoji: selectedEmoji, completedDates: [] });
  saveHabits();
  renderHabits();
  elements.form.reset();
  elements.input.focus();
  showMessage("Your new habit has been added. Nice start!", true);
}

function toggleHabit(id) {
  const habit = habits.find(item => item.id === id);
  if (!habit) return;

  const today = getTodayKey();
  if (habit.completedDates.includes(today)) {
    habit.completedDates = habit.completedDates.filter(date => date !== today);
  } else {
    habit.completedDates.push(today);
  }

  saveHabits();
  renderHabits();
}

function deleteHabit(id) {
  const habit = habits.find(item => item.id === id);
  if (!habit) return;

  if (!window.confirm(`Delete "${habit.name}" from your habits?`)) return;
  habits = habits.filter(item => item.id !== id);
  saveHabits();
  renderHabits();
  showMessage("Habit deleted.", true);
}

async function loadDailyQuote() {
  elements.quote.textContent = "Loading...";
  elements.author.textContent = "";

  try {
    const response = await fetch("https://dummyjson.com/quotes/random");
    if (!response.ok) throw new Error(`Quote request failed: ${response.status}`);
    const data = await response.json();
    if (!data || typeof data.quote !== "string") throw new Error("Quote response was not valid.");

    elements.quote.textContent = `“${data.quote}”`;
    elements.author.textContent = data.author ? `— ${data.author}` : "";
  } catch (error) {
    console.warn("Using a local quote because the quote API is unavailable:", error);
    const fallback = FALLBACK_QUOTES[Math.floor(Math.random() * FALLBACK_QUOTES.length)];
    elements.quote.textContent = `“${fallback.quote}”`;
    elements.author.textContent = `— ${fallback.author} · Offline quote`;
  }
}

function setDate() {
  elements.date.textContent = new Date().toLocaleDateString("en-IN", {
    weekday: "long", day: "numeric", month: "long", year: "numeric"
  });
}

elements.form.addEventListener("submit", event => {
  event.preventDefault();
  addHabit(elements.input.value);
});

elements.emojiPicker.addEventListener("click", event => {
  const button = event.target.closest("[data-emoji]");
  if (!button) return;

  selectedEmoji = button.dataset.emoji;
  elements.emojiPicker.querySelectorAll(".emoji-option").forEach(option => {
    const selected = option === button;
    option.classList.toggle("selected", selected);
    option.setAttribute("aria-pressed", String(selected));
  });
});

elements.grid.addEventListener("click", event => {
  const actionButton = event.target.closest("button[data-action]");
  if (!actionButton) return;

  const card = actionButton.closest(".habit-card");
  if (!card) return;

  if (actionButton.dataset.action === "toggle") toggleHabit(card.dataset.id);
  if (actionButton.dataset.action === "delete") deleteHabit(card.dataset.id);
});

document.querySelector(".habit-filters").addEventListener("click", event => {
  const button = event.target.closest(".habit-filter");
  if (!button) return;
  activeFilter = button.dataset.filter;
  renderHabits();
});
elements.refreshQuote.addEventListener("click", loadDailyQuote);

setDate();
renderHabits();
loadDailyQuote();
