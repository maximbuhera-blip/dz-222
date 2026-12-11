"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import Image from "next/image";
import { ArrowDownRight, ArrowRight, BarChart3, Bot, CalendarDays, Check, ChefHat, ChevronDown, ChevronLeft, ChevronRight, Clock3, Download, Heart, Leaf, ListChecks, Moon, Plus, Search, Settings2, ShoppingBasket, Sparkles, Sun, Timer, Utensils, UserRound, X } from "lucide-react";
import { categories, recipes, type Recipe } from "./recipes";

type Meal = "Сніданок" | "Обід" | "Вечеря" | "Перекус";
type PlannedMeal = { id: string; recipeId: string; meal: Meal; servings?: number };
type ShoppingItem = { id: string; name: string; amount: string; checked: boolean; atHome?: boolean; price?: number; category?: string };
type Tab = "home" | "recipes" | "planner" | "shopping" | "favorites" | "stats" | "profile" | "settings" | "assistant";
type Profile = { name: string; age: string; height: string; weight: string; activity: string; goal: string; diet: string; allergies: string; dislikes: string; favoriteFoods: string; favoriteMealsPerWeek: number; variety: string; mealsPerDay: number; dailyBudget: string; maxTime: string };
type Currency = "UAH" | "EUR" | "USD" | "PLN";
type Preferences = { theme: "light" | "dark"; currency: Currency; background: string; showHero: boolean; showToday: boolean; showRecommendations: boolean; showStats: boolean };
type AssistantResult = { answer: string; citations: { title: string; url: string }[]; verifiedAcrossSources: boolean; sourceCount: number };
type HistoryEntry = { recipeId: string; date: string };
type RecipeDraft = { name: string; description: string; category: string; time: string; servings: string; calories: string; protein: string; fat: string; carbs: string; difficulty: Recipe["difficulty"]; ingredientsText: string; stepsText: string; dietText: string };
const emptyRecipeDraft: RecipeDraft = { name: "", description: "", category: "Вечері", time: "30", servings: "2", calories: "400", protein: "25", fat: "15", carbs: "45", difficulty: "Легко", ingredientsText: "", stepsText: "", dietText: "" };
const defaultProfile: Profile = { name: "", age: "", height: "", weight: "", activity: "Помірна", goal: "Збалансоване харчування", diet: "Без обмежень", allergies: "", dislikes: "", favoriteFoods: "", favoriteMealsPerWeek: 7, variety: "Максимальна", mealsPerDay: 3, dailyBudget: "", maxTime: "45" };
const defaultPreferences: Preferences = { theme: "light", currency: "UAH", background: "cream", showHero: true, showToday: true, showRecommendations: true, showStats: true };
const STORE = "foodbook-v1";
const mealTypes: Meal[] = ["Сніданок", "Обід", "Вечеря", "Перекус"];
const exchangeRates: Record<Currency, number> = { UAH: 1, EUR: 0.023, USD: 0.026, PLN: 0.1 };
const currencySymbols: Record<Currency, string> = { UAH: "₴", EUR: "€", USD: "$", PLN: "zł" };
const formatMoney = (value: number, currency: Currency = "UAH") => {
  const fractionDigits = currency === "UAH" ? 0 : 2;
  const rounded = fractionDigits ? Math.round(value * exchangeRates[currency] * 100) / 100 : Math.round(value * exchangeRates[currency]);
  const amount = rounded.toFixed(fractionDigits).replace(".", ",").replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return `${amount} ${currencySymbols[currency]}`;
};
const priceKey = (name: string) => name.trim().toLocaleLowerCase("uk-UA");
const calculateRecipeCost = (recipe: Recipe, servings = 1, prices: Record<string, number> = {}) => Math.round(recipe.ingredients.reduce((sum, item) => sum + item.amount / recipe.servings * servings * (prices[priceKey(item.name)] ?? item.unitPrice), 0));

export default function Home() {
  const [tab, setTab] = useState<Tab>("home");
  const [today, setToday] = useState("");
  const [plans, setPlans] = useState<Record<string, PlannedMeal[]>>({});
  const [favorites, setFavorites] = useState<string[]>([]);
  const [shopping, setShopping] = useState<ShoppingItem[]>([]);
  const [profile, setProfile] = useState<Profile>(defaultProfile);
  const [preferences, setPreferences] = useState<Preferences>(defaultPreferences);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [customRecipes, setCustomRecipes] = useState<Recipe[]>([]);
  const [ratings, setRatings] = useState<Record<string, number>>({});
  const [priceOverrides, setPriceOverrides] = useState<Record<string, number>>({});
  const [recipeNotes, setRecipeNotes] = useState<Record<string, string>>({});
  const [recipeEditorOpen, setRecipeEditorOpen] = useState(false);
  const [editingRecipe, setEditingRecipe] = useState<Recipe | null>(null);
  const [recipeDraft, setRecipeDraft] = useState<RecipeDraft>(emptyRecipeDraft);
  const [activeCategory, setActiveCategory] = useState("Усі страви");
  const [query, setQuery] = useState("");
  const [filterTime, setFilterTime] = useState("90");
  const [filterDifficulty, setFilterDifficulty] = useState("Будь-яка");
  const [filterDiet, setFilterDiet] = useState("Будь-який тип");
  const [filterPrice, setFilterPrice] = useState("500");
  const [selected, setSelected] = useState<Recipe | null>(null);
  const [servings, setServings] = useState(1);
  const [pickerDate, setPickerDate] = useState("");
  const [replacingMeal, setReplacingMeal] = useState<{ date: string; id: string } | null>(null);
  const [planDate, setPlanDate] = useState("");
  const [planType, setPlanType] = useState<Meal>("Обід");
  const [loaded, setLoaded] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [quickQuery, setQuickQuery] = useState("");
  const [quickRecipes, setQuickRecipes] = useState<Recipe[]>([]);
  const [quickNote, setQuickNote] = useState("");
  const [notice, setNotice] = useState("");
  const [aiQuestion, setAiQuestion] = useState("");
  const [aiResult, setAiResult] = useState<AssistantResult | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [localAiQuery, setLocalAiQuery] = useState("");
  const [localAiPair, setLocalAiPair] = useState<Recipe[]>([]);
  const [localAiNote, setLocalAiNote] = useState("");
  const [bookPage, setBookPage] = useState(0);
  const [timerSeconds, setTimerSeconds] = useState(0);

  useEffect(() => {
    const now = new Date();
    const localDate = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    setToday(localDate);
    setPlanDate(localDate);
    try {
      const raw = localStorage.getItem(STORE);
      setShowOnboarding(!raw);
      if (raw) {
      const data = JSON.parse(raw) as { plans?: Record<string, PlannedMeal[]>; favorites?: string[]; shopping?: ShoppingItem[]; profile?: Profile; preferences?: Preferences; history?: (string | HistoryEntry)[]; customRecipes?: Recipe[]; ratings?: Record<string, number>; recipeNotes?: Record<string, string>; priceOverrides?: Record<string, number> };
        setPlans(data.plans ?? {});
        setFavorites(data.favorites ?? []);
        setShopping(data.shopping ?? []);
      setProfile({ ...defaultProfile, ...data.profile });
      setPreferences({ ...defaultPreferences, ...data.preferences });
      setHistory((data.history ?? []).map((item) => typeof item === "string" ? { recipeId: item, date: localDate } : item));
      setCustomRecipes(data.customRecipes ?? []);
      setRatings(data.ratings ?? {});
      setRecipeNotes(data.recipeNotes ?? {});
      setPriceOverrides(data.priceOverrides ?? {});
      }
    } catch {
      setNotice("Не вдалося прочитати збережені дані. Можна продовжити з новим планом.");
    }
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try { localStorage.setItem(STORE, JSON.stringify({ version: 5, plans, favorites, shopping, profile, preferences, history, customRecipes, ratings, recipeNotes, priceOverrides })); }
    catch { setNotice("Браузер не зміг зберегти дані. Перевірте вільне місце у сховищі."); }
  }, [plans, favorites, shopping, profile, preferences, history, customRecipes, ratings, recipeNotes, priceOverrides, loaded]);
  useEffect(() => { if (timerSeconds <= 0) return; const timer = window.setTimeout(() => setTimerSeconds((value) => Math.max(0, value - 1)), 1000); return () => window.clearTimeout(timer); }, [timerSeconds]);

  const allRecipes = useMemo(() => [...recipes, ...customRecipes], [customRecipes]);
  const money = (value: number) => formatMoney(value, preferences.currency);
  const costWithPrices = useCallback((recipe: Recipe, servings = 1) => calculateRecipeCost(recipe, servings, priceOverrides), [priceOverrides]);
  const editableIngredients = useMemo(() => Array.from(new Map(allRecipes.flatMap((recipe) => recipe.ingredients.map((item) => [priceKey(item.name), item] as const))).values()), [allRecipes]);

  useEffect(() => { if (!loaded) return; const id = new URLSearchParams(window.location.search).get("recipe"); const recipe = allRecipes.find((item) => item.id === id); if (recipe) { setServings(1); setSelected(recipe); } }, [loaded, allRecipes]);

  const visibleRecipes = useMemo(() => allRecipes.filter((recipe) =>
    (activeCategory === "Усі страви" || recipe.category === activeCategory) &&
    recipe.time <= Number(filterTime) && (filterDifficulty === "Будь-яка" || recipe.difficulty === filterDifficulty) &&
    (filterDiet === "Будь-який тип" || recipe.diet.includes(filterDiet)) && costWithPrices(recipe) * exchangeRates[preferences.currency] <= Number(filterPrice) &&
    `${recipe.name} ${recipe.description} ${recipe.ingredients.map((item) => item.name).join(" ")}`.toLowerCase().includes(query.toLowerCase())
  ), [activeCategory, query, filterTime, filterDifficulty, filterDiet, filterPrice, allRecipes, costWithPrices, preferences.currency]);
  const bookPageCount = Math.ceil(visibleRecipes.length / 2);
  const currentBookPage = Math.min(bookPage, Math.max(0, bookPageCount - 1));
  const recommendedRecipes = useMemo(() => ["salmon-quinoa", "chicken-curry", "lentil-soup", "tofu-wok", "frittata", "turkey-meatballs"].map((id) => allRecipes.find((recipe) => recipe.id === id)).filter((recipe): recipe is Recipe => Boolean(recipe)), [allRecipes]);

  const todayMeals = plans[today] ?? [];
  const todayTotal = todayMeals.reduce((sum, entry) => { const recipe = allRecipes.find((item) => item.id === entry.recipeId); return sum + (recipe ? costWithPrices(recipe, entry.servings ?? 1) : 0); }, 0);
  const todayMacros = todayMeals.reduce((sum, entry) => { const recipe = allRecipes.find((item) => item.id === entry.recipeId); if (!recipe) return sum; const servings = entry.servings ?? 1; return { protein: sum.protein + recipe.macros.protein * servings, fat: sum.fat + recipe.macros.fat * servings, carbs: sum.carbs + recipe.macros.carbs * servings, calories: sum.calories + recipe.calories * servings }; }, { protein: 0, fat: 0, carbs: 0, calories: 0 });
  const weekDates = useMemo(() => {
    if (!today) return [];
    const start = new Date(`${today}T12:00:00`);
    const day = (start.getDay() + 6) % 7;
    start.setDate(start.getDate() - day);
    return Array.from({ length: 7 }, (_, index) => {
      const date = new Date(start); date.setDate(start.getDate() + index);
      return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    });
  }, [today]);
  const weekEntries = weekDates.flatMap((date) => (plans[date] ?? []).map((entry) => ({ ...entry, date })));
  const completedMeals = weekEntries.filter((entry) => history.some((item) => item.recipeId === entry.recipeId && item.date === entry.date)).length;
  const cookedThisWeek = new Set(history.filter((item) => weekDates.includes(item.date)).map((item) => item.recipeId)).size;
  const completionPercent = weekEntries.length ? Math.round(completedMeals / weekEntries.length * 100) : 0;
  const categoryStats = categories.slice(1).map((category) => ({ category, count: weekEntries.filter((entry) => allRecipes.find((item) => item.id === entry.recipeId)?.category === category).length }));
  const weekNutrition = weekEntries.reduce((sum, entry) => { const recipe = allRecipes.find((item) => item.id === entry.recipeId); if (!recipe) return sum; const servings = entry.servings ?? 1; return { protein: sum.protein + recipe.macros.protein * servings, fat: sum.fat + recipe.macros.fat * servings, carbs: sum.carbs + recipe.macros.carbs * servings, calories: sum.calories + recipe.calories * servings }; }, { protein: 0, fat: 0, carbs: 0, calories: 0 });

  function addMeal(recipe: Recipe) {
    const date = planDate || today;
    if (!date) return;
    setPlans((current) => ({ ...current, [date]: [...(current[date] ?? []), { id: crypto.randomUUID(), recipeId: recipe.id, meal: planType, servings }] }));
    setSelected(null);
    setNotice(`${recipe.name} додано до плану`);
    window.setTimeout(() => setNotice(""), 2400);
  }
  function removeMeal(date: string, id: string) {
    setPlans((current) => ({ ...current, [date]: (current[date] ?? []).filter((meal) => meal.id !== id) }));
  }
  function choosePickerRecipe(recipe: Recipe) {
    if (replacingMeal) {
      const { date, id } = replacingMeal;
      setPlans((current) => ({ ...current, [date]: (current[date] ?? []).map((entry) => entry.id === id ? { ...entry, recipeId: recipe.id } : entry) }));
      setPickerDate(""); setReplacingMeal(null);
      setNotice(`Страву замінено на «${recipe.name}»`);
      window.setTimeout(() => setNotice(""), 2400);
      return;
    }
    setPlanDate(pickerDate); setPickerDate(""); openRecipe(recipe);
  }
  function generateWeekPlan() {
    if (weekDates.some((date) => (plans[date] ?? []).length > 0) && !window.confirm("Замінити вже заплановані страви на цей тиждень новим автоматичним планом?")) return;
    const favoriteWords = profile.favoriteFoods.split(/[;,\n]+/).map((part) => part.trim().toLocaleLowerCase("uk-UA")).filter(Boolean);
    const safe = allRecipes.filter((recipe) => matchesDietAndAvoids(recipe, profile) && recipe.time <= Number(profile.maxTime || 90));
    if (!safe.length) { setNotice("За цими обмеженнями рецептів не знайшлося. Перевір обмеження в профілі."); return; }
    const slots: Meal[] = profile.mealsPerDay <= 3 ? ["Сніданок", "Обід", "Вечеря"] : profile.mealsPerDay === 4 ? ["Сніданок", "Обід", "Перекус", "Вечеря"] : ["Сніданок", "Перекус", "Обід", "Перекус", "Вечеря"];
    const categoryByMeal: Record<Meal, string[]> = { "Сніданок": ["Сніданки", "Перекуси"], "Обід": ["Обіди", "Вечері"], "Вечеря": ["Вечері", "Обіди"], "Перекус": ["Перекуси", "Сніданки"] };
    const newPlans: Record<string, PlannedMeal[]> = {};
    const used = new Map<string, number>();
    const lastUsedDay = new Map<string, number>();
    const ingredientUse = new Map<string, number>();
    const favoriteTarget = Number(profile.favoriteMealsPerWeek || 0);
    let favoritePicked = 0;
    weekDates.forEach((date, dayIndex) => {
      let usedDayBudget = 0;
      let favoriteToday = false;
      newPlans[date] = slots.map((meal, slotIndex) => {
        const candidates = safe.filter((recipe) => categoryByMeal[meal].includes(recipe.category));
        const basePool = candidates.length ? candidates : safe;
        let pool = basePool;
        if (profile.variety === "Максимальна") {
          const fresh = basePool.filter((recipe) => !used.has(recipe.id));
          if (fresh.length) pool = fresh;
        } else if (profile.variety === "Збалансована") {
          const rested = basePool.filter((recipe) => dayIndex - (lastUsedDay.get(recipe.id) ?? -10) >= 3);
          if (rested.length) pool = rested;
        }
        const mainMeal = meal === "Обід" || meal === "Вечеря";
        const targetDay = favoriteTarget ? Math.floor((favoritePicked + 1) * 7 / favoriteTarget) - 1 : 7;
        const shouldIncludeFavorite = favoriteTarget > favoritePicked && !favoriteToday && mainMeal && dayIndex >= targetDay;
        const favoritePool = (shouldIncludeFavorite ? [...pool, ...basePool.filter((recipe) => !pool.includes(recipe))] : pool).filter((recipe) => matchesFavorite(recipe, favoriteWords));
        if (shouldIncludeFavorite && favoritePool.length) pool = favoritePool;
        const budget = Number(profile.dailyBudget || 0);
        const affordable = budget > 0 ? pool.filter((recipe) => costWithPrices(recipe) <= Math.max(0, budget - usedDayBudget)) : pool;
        const ranked = [...(affordable.length ? affordable : pool)].sort((a, b) => {
          const proteinFocus = profile.goal === "Спортивна активність" || profile.goal === "Набір м'язової маси";
          const varietyPenalty = profile.variety === "Максимальна" ? 2.2 : profile.variety === "Збалансована" ? 1 : .25;
          const score = (recipe: Recipe) => {
            const ingredientRepeat = recipe.ingredients.reduce((sum, item) => sum + (ingredientUse.get(priceKey(item.name)) ?? 0), 0);
            return (used.get(recipe.id) ?? 0) * (profile.variety === "Гнучка" ? 8 : 100) + costWithPrices(recipe) * (budget > 0 ? 1.6 : .08) + recipe.time * .06 + ingredientRepeat * varietyPenalty - (proteinFocus ? recipe.macros.protein * .22 : 0) - (matchesFavorite(recipe, favoriteWords) ? (favoriteTarget > favoritePicked ? 90 : 24) : 0) + ((allRecipes.indexOf(recipe) + dayIndex * 3 + slotIndex * 5) % 7) * .18;
          };
          return score(a) - score(b);
        });
        const recipe = ranked[0]; used.set(recipe.id, (used.get(recipe.id) ?? 0) + 1); lastUsedDay.set(recipe.id, dayIndex); usedDayBudget += costWithPrices(recipe); recipe.ingredients.forEach((item) => ingredientUse.set(priceKey(item.name), (ingredientUse.get(priceKey(item.name)) ?? 0) + 1));
        if (matchesFavorite(recipe, favoriteWords)) { favoritePicked += 1; favoriteToday = true; }
        return { id: crypto.randomUUID(), recipeId: recipe.id, meal };
      });
    });
    setPlans((current) => ({ ...current, ...newPlans }));
    setNotice("План на тиждень складено за твоїми вподобаннями. Переглянь і за потреби зміни страви.");
    window.setTimeout(() => setNotice(""), 5000);
  }
  function copyDay(sourceDate: string, targetDate: string) {
    const source = plans[sourceDate] ?? [];
    if (!source.length) { setNotice("У вибраному дні ще немає страв для копіювання."); return; }
    setPlans((current) => ({ ...current, [targetDate]: source.map((entry) => ({ ...entry, id: crypto.randomUUID() })) }));
    setNotice("Меню скопійовано на наступний день.");
  }
  function exportBackup() {
    const blob = new Blob([JSON.stringify({ version: 5, plans, favorites, shopping, profile, preferences, history, customRecipes, ratings, recipeNotes, priceOverrides }, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob); const link = document.createElement("a"); link.href = url; link.download = "foodbook-backup.json"; link.click(); URL.revokeObjectURL(url);
  }
  function importBackup(file?: File) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => { try { const data = JSON.parse(String(reader.result)); setPlans(data.plans ?? {}); setFavorites(data.favorites ?? []); setShopping(data.shopping ?? []); setProfile({ ...defaultProfile, ...data.profile }); setPreferences({ ...defaultPreferences, ...data.preferences }); setHistory((data.history ?? []).map((item: string | HistoryEntry) => typeof item === "string" ? { recipeId: item, date: today } : item)); setCustomRecipes(data.customRecipes ?? []); setRatings(data.ratings ?? {}); setRecipeNotes(data.recipeNotes ?? {}); setPriceOverrides(data.priceOverrides ?? {}); setNotice("Резервну копію відновлено."); } catch { setNotice("Не вдалося прочитати цей JSON-файл."); } };
    reader.readAsText(file);
  }
  function startRecipeEditor(recipe?: Recipe) {
    setSelected(null);
    setEditingRecipe(recipe ?? null);
    if (recipe) setRecipeDraft({ name: recipe.name, description: recipe.description, category: recipe.category, time: String(recipe.time), servings: String(recipe.servings), calories: String(recipe.calories), protein: String(recipe.macros.protein), fat: String(recipe.macros.fat), carbs: String(recipe.macros.carbs), difficulty: recipe.difficulty, ingredientsText: recipe.ingredients.map((item) => `${item.name} | ${item.amount} | ${item.unit} | ${item.unitPrice} | ${item.group}`).join("\n"), stepsText: recipe.steps.join("\n"), dietText: recipe.diet.join(", ") });
    else setRecipeDraft(emptyRecipeDraft);
    setRecipeEditorOpen(true);
  }
  function saveRecipe(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const ingredients = recipeDraft.ingredientsText.split("\n").map((line) => line.split("|").map((part) => part.trim())).filter((parts) => parts.length >= 4 && parts[0] && Number(parts[1]) > 0 && Number(parts[3]) >= 0).map(([name, amount, unit, price, group]) => ({ name, amount: Number(amount), unit: unit || "г", unitPrice: Number(price), group: group || "Інше" }));
    const steps = recipeDraft.stepsText.split("\n").map((step) => step.trim()).filter(Boolean);
    if (!ingredients.length || !steps.length) { setNotice("Додай щонайменше один інгредієнт і один крок приготування."); return; }
    const result: Recipe = { id: editingRecipe?.id ?? `custom-${crypto.randomUUID()}`, name: recipeDraft.name.trim(), description: recipeDraft.description.trim(), category: recipeDraft.category, emoji: editingRecipe?.emoji ?? "🍽️", color: editingRecipe?.color ?? "sage", image: editingRecipe?.image ?? "https://images.unsplash.com/photo-1490645935967-10de6ba17061?auto=format&fit=crop&w=900&q=82", time: Math.max(1, Number(recipeDraft.time)), servings: Math.max(1, Number(recipeDraft.servings)), calories: Math.max(0, Number(recipeDraft.calories)), macros: { protein: Math.max(0, Number(recipeDraft.protein)), fat: Math.max(0, Number(recipeDraft.fat)), carbs: Math.max(0, Number(recipeDraft.carbs)) }, difficulty: recipeDraft.difficulty, diet: recipeDraft.dietText.split(",").map((item) => item.trim()).filter(Boolean), ingredients, steps };
    setCustomRecipes((current) => editingRecipe ? current.map((item) => item.id === result.id ? result : item) : [...current, result]);
    setRecipeEditorOpen(false); setSelected(null); setNotice("Рецепт збережено у твоїй кулінарній книзі.");
  }
  function deleteCustomRecipe(recipe: Recipe) {
    if (!recipe.id.startsWith("custom-")) return;
    setCustomRecipes((current) => current.filter((item) => item.id !== recipe.id));
    setFavorites((current) => current.filter((id) => id !== recipe.id));
    setPlans((current) => Object.fromEntries(Object.entries(current).map(([date, entries]) => [date, entries.filter((entry) => entry.recipeId !== recipe.id)])));
    setSelected(null); setNotice("Власний рецепт видалено.");
  }
  function openRecipe(recipe: Recipe) { setServings(1); setSelected(recipe); }
  function openRandomRecipe() { if (allRecipes.length) openRecipe(allRecipes[Math.floor(Math.random() * allRecipes.length)]); }
  function recommendLocalPair(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    const query = localAiQuery.trim().toLocaleLowerCase("uk-UA");
    const minorOrAgeUnknown = !profile.age || Number(profile.age) < 18;
    if (minorOrAgeUnknown && /схуд|похуд|втрат\w* ваг|дефіцит калор|калор\w*\s+менш/iu.test(query)) {
      const safePair = allRecipes.filter((recipe) => matchesDietAndAvoids(recipe, profile) && recipe.time <= Number(profile.maxTime || 90)).sort((a, b) => a.time - b.time).slice(0, 2);
      setLocalAiPair(safePair);
      setLocalAiNote("Я не підбираю страви для схуднення підліткам. Нижче — звичайні збалансовані ідеї без цілей щодо ваги. Якщо тебе турбує харчування чи здоров’я, поговори з дорослим, якому довіряєш, або медичним фахівцем.");
      return;
    }
    const terms = query.split(/[^\p{L}\p{N}]+/u).filter((word) => word.length > 2);
    const favoriteWords = profile.favoriteFoods.split(/[;,\n]+/).map((word) => word.trim().toLocaleLowerCase("uk-UA")).filter(Boolean);
    const budget = Number(profile.dailyBudget || 0);
    const recentCounts = new Map<string, number>();
    Object.values(plans).flat().forEach((entry) => recentCounts.set(entry.recipeId, (recentCounts.get(entry.recipeId) ?? 0) + 1));
    const safe = allRecipes.filter((recipe) => matchesDietAndAvoids(recipe, profile) && recipe.time <= Number(profile.maxTime || 90));
    const affordable = budget > 0 ? safe.filter((recipe) => costWithPrices(recipe) <= budget) : safe;
    const pool = affordable.length >= 2 ? affordable : safe;
    const searchable = (recipe: Recipe) => `${recipe.name} ${recipe.description} ${recipe.ingredients.map((item) => `${item.name} ${item.group}`).join(" ")}`.toLocaleLowerCase("uk-UA");
    const matchesRequest = (recipe: Recipe) => {
      const text = searchable(recipe);
      return terms.some((term) => text.includes(term) || matchesFavorite(recipe, [term])) ||
        (/м[’'ʼ]?яс/u.test(query) && matchesFavorite(recipe, ["м'ясо"])) ||
        (/риб|лосос|тунц/u.test(query) && matchesFavorite(recipe, ["риба"])) ||
        (/овоч/u.test(query) && matchesFavorite(recipe, ["овочі"]));
    };
    const ranked = [...pool].sort((a, b) => {
      const score = (recipe: Recipe) => {
        const queryHits = matchesRequest(recipe) ? 6 : 0;
        const favoriteHits = favoriteWords.reduce((total, term) => total + (matchesFavorite(recipe, [term]) ? 3 : 0), 0);
        const savedBonus = favorites.includes(recipe.id) ? 1 : 0;
        const costPenalty = budget > 0 ? costWithPrices(recipe) / budget : costWithPrices(recipe) / 1000;
        return queryHits + favoriteHits + savedBonus - costPenalty - (recentCounts.get(recipe.id) ?? 0) * 1.5;
      };
      return score(b) - score(a);
    });
    const pair = ranked.slice(0, 2);
    setLocalAiPair(pair);
    setLocalAiNote(pair.length < 2 ? "За твоїми обмеженнями знайшлася лише одна страва. Перевір час, алергії та тип харчування у профілі." : affordable.length < 2 && budget > 0 ? "Бюджет за порцію не дав двох варіантів, тож показую найближчі доступні страви. Ціни приблизні." : terms.length && !pair.some((recipe) => matchesRequest(recipe)) ? "Точного збігу за запитом немає — нижче найближчі страви з каталогу, що підходять за твоїми обмеженнями." : "Підібрав за запитом, улюбленими продуктами, часом, бюджетом і стравами, які вже є у плані.");
  }
  function addLocalSuggestion(recipe: Recipe) {
    const date = planDate || today;
    if (!date) return;
    setPlans((current) => ({ ...current, [date]: [...(current[date] ?? []), { id: crypto.randomUUID(), recipeId: recipe.id, meal: planType, servings: 1 }] }));
    setNotice(`${recipe.name} додано до плану на ${date}`);
    window.setTimeout(() => setNotice(""), 2600);
  }
  function findQuickRecipes(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const terms = quickQuery.trim().toLocaleLowerCase("uk-UA").replace(/[’ʼ`]/g, "'").split(/[\s,;]+/).filter((term) => term.length > 2);
    const budget = Number(profile.dailyBudget || 0);
    const allowed = allRecipes.filter((recipe) => matchesDietAndAvoids(recipe, profile) && recipe.time <= Number(profile.maxTime || 90) && (!budget || costWithPrices(recipe) <= budget));
    const searchable = (recipe: Recipe) => `${recipe.name} ${recipe.description} ${recipe.ingredients.map((item) => item.name).join(" ")}`.toLocaleLowerCase("uk-UA");
    const ranked = [...allowed].sort((a, b) => {
      const hits = (recipe: Recipe) => terms.reduce((sum, term) => sum + (searchable(recipe).includes(term) || matchesFavorite(recipe, [term]) ? 1 : 0), 0);
      return hits(b) - hits(a) || a.time - b.time || costWithPrices(a) - costWithPrices(b);
    });
    const results = ranked.slice(0, 3);
    setQuickRecipes(results);
    setQuickNote(!results.length ? "Поки не знайшлися страви. Спробуй інший продукт або зміни обмеження у профілі." : terms.length && !results.some((recipe) => terms.some((term) => searchable(recipe).includes(term) || matchesFavorite(recipe, [term]))) ? "Точних збігів немає, показую найшвидші доступні рецепти за твоїми налаштуваннями." : terms.length ? "Ось страви з продуктами з твого списку. Відкрий рецепт, щоб переглянути кроки." : "Ось кілька ідей, які підходять до твого часу та бюджету.");
  }
  function finishOnboarding(openProfile = false) {
    setShowOnboarding(false);
    if (openProfile) setTab("profile");
  }
  async function askAssistant(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (aiQuestion.trim().length < 4 || aiLoading) return;
    setAiLoading(true); setAiResult(null); setNotice("");
    try {
      const response = await fetch("/api/food-assistant", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ question: aiQuestion, profile }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "AI-помічник тимчасово недоступний.");
      setAiResult(data as AssistantResult);
    } catch (error) { setNotice(error instanceof Error ? error.message : "Не вдалося отримати відповідь AI."); }
    finally { setAiLoading(false); }
  }
  function moveMeal(sourceDate: string, id: string, targetDate: string) {
    if (sourceDate === targetDate) return;
    const moved = (plans[sourceDate] ?? []).find((item) => item.id === id); if (!moved) return;
    setPlans((current) => ({ ...current, [sourceDate]: (current[sourceDate] ?? []).filter((item) => item.id !== id), [targetDate]: [...(current[targetDate] ?? []), moved] }));
  }
  function toggleFavorite(id: string) {
    setFavorites((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
  }
  function makeShoppingList() {
    const plannedEntries = weekDates.flatMap((date) => plans[date] ?? []);
    const totals = new Map<string, { amount: number; unit: string; price: number; category: string }>();
    plannedEntries.forEach((entry) => {
      const recipe = allRecipes.find((item) => item.id === entry.recipeId); if (!recipe) return;
      const plannedServings = entry.servings ?? 1;
      recipe.ingredients.forEach((item) => {
        const current = totals.get(item.name) ?? { amount: 0, unit: item.unit, price: 0, category: item.group };
        const amount = item.amount / recipe.servings * plannedServings;
        current.amount += amount; current.price += amount * item.unitPrice;
        totals.set(item.name, current);
      });
    });
    const previousItems = new Map(shopping.map((item) => [priceKey(item.name), item]));
    const newItems: ShoppingItem[] = Array.from(totals.entries()).map(([name, item]) => {
      const previous = previousItems.get(priceKey(name));
      return { id: crypto.randomUUID(), name, amount: `${Math.round(item.amount)} ${item.unit}`, checked: previous?.checked ?? false, atHome: previous?.atHome ?? false,
        price: Math.round(item.price), category: item.category };
    });
    setShopping(newItems);
    setTab("shopping");
    if (!newItems.length) setNotice("Спершу додайте страви до плану на цей тиждень.");
  }
  function exportMealPlan() {
    const rows = [`Дата;Прийом їжі;Страва;Порції;Вартість (${preferences.currency});Білки (г);Жири (г);Вуглеводи (г)`, ...weekDates.flatMap((date) => (plans[date] ?? []).map((entry) => {
      const recipe = allRecipes.find((item) => item.id === entry.recipeId); if (!recipe) return "";
      const portions = entry.servings ?? 1;
      return `"${date}";"${entry.meal}";"${recipe.name.replaceAll('"', '""')}";${portions};${Math.round(costWithPrices(recipe, portions) * exchangeRates[preferences.currency] * 100) / 100};${recipe.macros.protein * portions};${recipe.macros.fat * portions};${recipe.macros.carbs * portions}`;
    })).filter(Boolean)];
    const url = URL.createObjectURL(new Blob(["\ufeff", rows.join("\n")], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a"); link.href = url; link.download = "foodbook-week-plan.csv"; link.click(); URL.revokeObjectURL(url);
  }
  function updateIngredientPrice(name: string, displayPrice: string) {
    const value = Number(displayPrice);
    if (!Number.isFinite(value) || value < 0) return;
    setPriceOverrides((current) => ({ ...current, [priceKey(name)]: value / exchangeRates[preferences.currency] }));
  }
  function addManualItem() {
    const name = window.prompt("Що потрібно купити?");
    if (!name?.trim()) return;
    setShopping((current) => [...current, { id: crypto.randomUUID(), name: name.trim(), amount: "1 шт", checked: false, category: "Інше" }]);
  }
  function exportShoppingList() {
    const csv = [`Продукт;Кількість;Категорія;Є вдома;Орієнтовна ціна (${preferences.currency})`, ...shopping.map((item) => `"${item.name.replaceAll('"', '""')}";"${item.amount}";"${item.category ?? "Інше"}";"${item.atHome ? "Так" : "Ні"}";"${item.atHome ? 0 : Math.round((item.price ?? 0) * exchangeRates[preferences.currency] * 100) / 100}"`)].join("\n");
    const url = URL.createObjectURL(new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" })); const link = document.createElement("a"); link.href = url; link.download = "foodbook-shopping-list.csv"; link.click(); URL.revokeObjectURL(url);
  }

  const navItems: { id: Tab; label: string; icon: typeof Utensils }[] = [
    { id: "home", label: "Огляд", icon: Utensils }, { id: "recipes", label: "Рецепти", icon: ChefHat },
    { id: "planner", label: "Планер", icon: CalendarDays }, { id: "shopping", label: "Покупки", icon: ShoppingBasket },
    { id: "stats", label: "Статистика", icon: BarChart3 }, { id: "profile", label: "Мій профіль", icon: UserRound },
    { id: "assistant", label: "Помічник", icon: Bot }, { id: "settings", label: "Налаштування", icon: Settings2 },
  ];
  const title = tab === "home" ? "Твоя кулінарна книга. Твої правила." : tab === "recipes" ? "Знайди свою страву." : tab === "planner" ? "Твій план на тиждень." : tab === "shopping" ? "Усе потрібне — під рукою." : tab === "favorites" ? "Улюблене, до якого хочеться повертатись." : tab === "stats" ? "Твій харчовий щоденник." : tab === "profile" ? "Налаштуй під себе." : tab === "settings" ? "Зроби FoodBook своїм." : "AI-помічник.";

  return (
    <main className={`app-shell theme-${preferences.theme} bg-${preferences.background}`}>
      <aside className="sidebar">
        <a className="brand" href="#home" onClick={(event) => { event.preventDefault(); setTab("home"); }}><span className="brand-mark"><Leaf size={20} /></span><span>foodbook<span className="brand-dot">.</span><small>ТВОЯ КУЛІНАРНА КНИГА</small></span></a>
        <div className="side-label">МЕНЮ</div>
        <nav className="side-nav" aria-label="Основна навігація">
          {navItems.map(({ id, label, icon: Icon }) => <button key={id} className={tab === id ? "nav-link active" : "nav-link"} onClick={() => setTab(id)}><Icon size={18} strokeWidth={1.8} />{label}{id === "shopping" && shopping.length > 0 && <span className="nav-count">{shopping.length}</span>}</button>)}
          <button className={tab === "favorites" ? "nav-link active" : "nav-link"} onClick={() => setTab("favorites")}><Heart size={18} strokeWidth={1.8} />Обране</button>
        </nav>
        <div className="sidebar-spacer" />
        <div className="side-tip"><span className="tip-icon"><Sparkles size={16} /></span><p>Маленький крок до смачнішого тижня.</p><button onClick={() => setTab("planner")}>Скласти план <ArrowRight size={14} /></button></div>
        <div className="user-chip"><div className="avatar">{(profile.name || "М").slice(0,1).toUpperCase()}</div><div><b>{profile.name || "Моя кухня"}</b><small>Особистий простір</small></div><ChevronDown size={15} /></div>
      </aside>

      <section className="main-area">
        <header className="topbar"><div className="breadcrumb">FoodBook <span>/</span> {navItems.find((item) => item.id === tab)?.label ?? (tab === "favorites" ? "Обране" : "Огляд")}</div><div className="topbar-right"><span className="today-label">{today ? new Intl.DateTimeFormat("uk-UA", { day: "numeric", month: "long" }).format(new Date(`${today}T12:00:00`)) : ""}</span><button className="icon-btn" aria-label="Обране" onClick={() => setTab("favorites")}><Heart size={18} /></button><div className="avatar small-avatar">М</div></div></header>

        <div className="content">
          {notice && <div className="toast" role="status">{notice}<button aria-label="Закрити" onClick={() => setNotice("")}><X size={15} /></button></div>}
          <div className="page-heading"><div><div className="eyebrow"><span /> ВАША КУХНЯ, ВАШ РИТМ</div><h1>{title}</h1><p>Плануй без зайвого клопоту — і залишай місце для задоволення.</p></div><button className="button primary" onClick={() => setTab("planner")}><Plus size={17} /> Запланувати страву</button></div>

          {tab === "home" && <>
            {preferences.showHero && <section className="hero-card"><div className="hero-copy"><span className="hero-kicker"><Sparkles size={14} /> СМАКУЙ СВІЙ ДЕНЬ</span><h2>Добра їжа.<br /><em>Легше життя.</em></h2><p>Знайди натхнення, склади меню на тиждень і купуй тільки потрібне.</p><button className="button light" onClick={() => setTab("recipes")}>Переглянути рецепти <ArrowRight size={16} /></button><div className="hero-note"><span className="note-avatars">✦ ✦ ✦</span><span>Твоя персональна кулінарна книга</span></div></div><div className="hero-visual"><div className="hero-sun" /><Image className="hero-photo" src="https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=800&q=85" alt="Свіжий овочевий салат" width={800} height={600} priority sizes="(max-width: 760px) 45vw, 330px" /><div className="hero-tag"><span>СЬОГОДНІШНЄ НАТХНЕННЯ</span><b>Свіжо. Просто. Смачно.</b></div><span className="hero-sparkle sparkle-one">✳</span><span className="hero-sparkle sparkle-two">✦</span></div></section>}

            <section className="quick-cook-card"><div className="quick-cook-heading"><span className="quick-cook-icon"><ChefHat size={19} /></span><div><div className="eyebrow">ШВИДКИЙ СТАРТ</div><h2>Що приготувати зараз?</h2><p>Введи продукти, які маєш, або залиш поле порожнім для ідей.</p></div></div><form className="quick-cook-form" onSubmit={findQuickRecipes}><input aria-label="Продукти, які є вдома" value={quickQuery} onChange={(event) => setQuickQuery(event.target.value)} placeholder="Наприклад: курка, рис, томати" /><button className="button primary"><Search size={15} /> Знайти страви</button></form>{quickNote && <p className="quick-cook-note">{quickNote}</p>}{quickRecipes.length > 0 && <div className="quick-recipe-results">{quickRecipes.map((recipe) => <article className="quick-recipe" key={recipe.id}><span className={`quick-recipe-emoji ${recipe.color}`}>{recipe.emoji}</span><div className="quick-recipe-info"><b>{recipe.name}</b><small>{recipe.time} хв · ~{money(costWithPrices(recipe))} / порція</small></div><button className="text-link" onClick={() => openRecipe(recipe)}>Рецепт <ArrowRight size={13} /></button></article>)}</div>}</section>

            {preferences.showToday && <><div className="section-head"><div><div className="eyebrow">ТВОЯ СЬОГОДНІШНЯ ТАРІЛКА</div><h2>План на сьогодні</h2></div><button className="text-link" onClick={() => setTab("planner")}>Відкрити планер <ArrowRight size={15} /></button></div>
            <section className="today-panel"><div className="today-summary"><div className="summary-icon"><CalendarDays size={19} /></div><div><b>{today ? new Intl.DateTimeFormat("uk-UA", { weekday: "long", day: "numeric", month: "long" }).format(new Date(`${today}T12:00:00`)) : "Твій день"}</b><span>{todayMeals.length ? `${todayMeals.length} страви заплановано` : "Ще можна додати щось смачне"}</span></div><div className="summary-cost"><small>ОРІЄНТОВНО ЗА ДЕНЬ</small><b>{money(todayTotal)}</b></div></div>
              {todayMeals.length ? <div className="today-meals">{todayMeals.map((entry) => { const recipe = allRecipes.find((item) => item.id === entry.recipeId); if (!recipe) return null; return <div className="today-meal" key={entry.id}><span className={`mini-emoji ${recipe.color}`}>{recipe.emoji}</span><span><small>{entry.meal}</small><b>{recipe.name}</b></span><span className="meal-price">~{money(costWithPrices(recipe, entry.servings ?? 1))}</span><button className="replace-meal-btn" onClick={() => { setReplacingMeal({ date: today, id: entry.id }); setPickerDate(today); }}>Замінити</button><button className="remove-btn" aria-label="Видалити зі плану" onClick={() => removeMeal(today, entry.id)}><X size={15} /></button></div>; })}</div> : <div className="empty-inline"><span>🍋</span><p>План поки порожній. Додай страву — і все складеться.</p><button onClick={() => setTab("recipes")}>Обрати рецепт <ArrowRight size={14} /></button></div>}{preferences.showStats && <div className="home-nutrition"><div><b>Поживність плану на сьогодні</b><span>{todayMacros.calories} ккал сумарно</span></div><NutritionBars protein={todayMacros.protein} fat={todayMacros.fat} carbs={todayMacros.carbs} /></div>}<details className="guide-tip nutrition-guide"><summary>Що означають Б, Ж і В?</summary><p>Б — білки, Ж — жири, В — вуглеводи. Це приблизні значення для страв, які є у плані. Ціни також орієнтовні й залежать від продуктів та магазину.</p></details></section><section className="challenge-card"><div className="challenge-mark">✦</div><div className="challenge-copy"><div className="eyebrow">МАЛЕНЬКИЙ КРОК ДО НОВОГО СМАКУ</div><h3>Кулінарний виклик тижня</h3><p>Приготуй три різні страви цього тижня — у своєму темпі.</p><div className="challenge-progress"><span style={{ width: `${Math.min(100, cookedThisWeek / 3 * 100)}%` }} /></div><small>{Math.min(cookedThisWeek, 3)} з 3 страв відмічено як приготовані{cookedThisWeek >= 3 ? " · виклик виконано! 🎉" : ""}</small></div><button className="button secondary" onClick={() => setTab("recipes")}>Обрати страву <ArrowRight size={14} /></button></section></>}

            {preferences.showRecommendations && <><div className="section-head recipes-head"><div><div className="eyebrow">БІЛЬШЕ {allRecipes.length} РЕЦЕПТІВ У КНИЗІ</div><h2>Ідеї на кожен день</h2></div><button className="text-link" onClick={() => setTab("recipes")}>Усі рецепти <ArrowRight size={15} /></button></div>
            <div className="recipe-grid">{recommendedRecipes.map((recipe) => <RecipeCard key={recipe.id} recipe={recipe} favorite={favorites.includes(recipe.id)} onFavorite={toggleFavorite} onOpen={openRecipe} currency={preferences.currency} priceOverrides={priceOverrides} />)}</div></>}
          </>}

          {tab === "recipes" && <><div className="catalog-create-row"><p>Кулінарна книга: {allRecipes.length} страв із БЖВ, порціями та орієнтовною ціною.</p><div className="catalog-head-buttons"><button className="button secondary" onClick={openRandomRecipe}><Sparkles size={15} /> Випадкова страва</button><button className="button secondary" onClick={() => startRecipeEditor()}><Plus size={15} /> Додати свій рецепт</button></div></div><div className="catalog-tools"><label className="search-box"><Search size={18} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Знайти страву або інгредієнт..." /></label><div className="filter-pills">{categories.map((category) => <button key={category} className={activeCategory === category ? "filter-pill selected" : "filter-pill"} onClick={() => setActiveCategory(category)}>{category}</button>)}</div><div className="advanced-filters"><label>До хвилин<select value={filterTime} onChange={(e) => setFilterTime(e.target.value)}><option value="15">15</option><option value="30">30</option><option value="45">45</option><option value="60">60</option><option value="90">90</option></select></label><label>Складність<select value={filterDifficulty} onChange={(e) => setFilterDifficulty(e.target.value)}><option>Будь-яка</option><option>Легко</option><option>Середньо</option><option>Складно</option></select></label><label>Тип харчування<select value={filterDiet} onChange={(e) => setFilterDiet(e.target.value)}><option>Будь-який тип</option><option>Вегетаріанське</option><option>Веганське</option><option>Без глютену</option></select></label><label>До {preferences.currency} за порцію<input type="number" min="0" value={filterPrice} onChange={(e) => setFilterPrice(e.target.value)} /></label></div></div><div className="result-count">{visibleRecipes.length} рецептів у кулінарній книзі · показані БЖВ та вартість за порцію</div>{visibleRecipes.length > 0 && <section className="cookbook" aria-label="Кулінарна книга"><div className="book-topline"><span>FOODBOOK · МОЯ КУЛІНАРНА КНИГА</span><span>Розворот {currentBookPage + 1} / {bookPageCount}</span></div><div className="book-spread" key={currentBookPage}>{visibleRecipes.slice(currentBookPage * 2, currentBookPage * 2 + 2).map((recipe) => <RecipeCard key={recipe.id} recipe={recipe} favorite={favorites.includes(recipe.id)} onFavorite={toggleFavorite} onOpen={openRecipe} currency={preferences.currency} priceOverrides={priceOverrides} />)}</div><div className="book-controls"><button className="button secondary" onClick={() => setBookPage((page) => Math.max(0, page - 1))} disabled={currentBookPage === 0}><ChevronLeft size={16} /> Попередні сторінки</button><span>Сторінки {currentBookPage * 2 + 1}–{Math.min((currentBookPage + 1) * 2, visibleRecipes.length)} з {visibleRecipes.length}</span><button className="button secondary" onClick={() => setBookPage((page) => Math.min(bookPageCount - 1, page + 1))} disabled={currentBookPage >= bookPageCount - 1}>Гортати далі <ChevronRight size={16} /></button></div></section>}{!visibleRecipes.length && <div className="empty-state"><span>🔎</span><h3>Нічого не знайшли</h3><p>Спробуй іншу назву або зміни фільтри.</p></div>}</>}

          {tab === "planner" && <><div className="planner-intro"><div className="round-icon"><CalendarDays size={20} /></div><div><b>Плануй у своєму темпі</b><p>Натисни «Скласти мій тиждень», щоб оновити план за налаштуваннями. Страви можна відкрити, переглянути кроки й замінити. Вартість приблизна. Експортуй тиждень у CSV або збережи його через друк у PDF.</p></div><div className="planner-actions"><button className="button primary" onClick={generateWeekPlan}><Sparkles size={16} /> Скласти мій тиждень</button><button className="button secondary" onClick={() => { const next = new Date(`${today}T12:00:00`); next.setDate(next.getDate()+1); copyDay(today, new Date(next.getTime()-next.getTimezoneOffset()*60000).toISOString().slice(0,10)); }}><CalendarDays size={16} /> Копіювати на завтра</button><button className="button secondary" onClick={makeShoppingList}><ListChecks size={16} /> Список покупок</button><button className="button secondary" onClick={exportMealPlan}><Download size={15} /> CSV плану</button><button className="button secondary" onClick={() => window.print()}>Друк / PDF</button></div></div><div className="week-grid">{weekDates.map((date) => { const day = new Date(`${date}T12:00:00`); const items = plans[date] ?? []; const total = items.reduce((sum, entry) => sum + costWithPrices(allRecipes.find((item) => item.id === entry.recipeId)!, entry.servings ?? 1), 0); return <article className={`day-card ${date === today ? "is-today" : ""}`} key={date} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { const raw=e.dataTransfer.getData("text/plain"); if(raw){const moved=JSON.parse(raw); moveMeal(moved.date,moved.id,date);} }}><div className="day-heading"><div><small>{new Intl.DateTimeFormat("uk-UA", { weekday: "short" }).format(day)}</small><b>{day.getDate()}</b></div>{date === today && <span className="today-badge">СЬОГОДНІ</span>}<button className="add-day" aria-label={`Додати страву на ${date}`} onClick={() => { setReplacingMeal(null); setPickerDate(date); }}><Plus size={16} /></button></div>{items.length ? <div className="day-meals">{items.map((entry) => { const recipe = allRecipes.find((item) => item.id === entry.recipeId); if (!recipe) return null; return <div className="day-meal" key={entry.id} draggable onDragStart={(e) => e.dataTransfer.setData("text/plain", JSON.stringify({date,id:entry.id}))}><span>{recipe.emoji}</span><div><small>{entry.meal}</small><button className="day-recipe-title" onClick={() => { setPlanDate(date); openRecipe(recipe); }}>{recipe.name}</button><em>~{money(costWithPrices(recipe, entry.servings ?? 1))} · {entry.servings ?? 1} порц.</em><small className="plan-macros">Б {recipe.macros.protein*(entry.servings??1)}г · Ж {recipe.macros.fat*(entry.servings??1)}г · В {recipe.macros.carbs*(entry.servings??1)}г</small></div><button className="cooked-btn" title="Позначити як приготоване" onClick={() => setHistory((items) => [...items, { recipeId: recipe.id, date }])}><Check size={12}/></button><button className="replace-meal-btn" onClick={() => { setReplacingMeal({ date, id: entry.id }); setPickerDate(date); }}>Замінити</button><button onClick={() => removeMeal(date, entry.id)} aria-label="Видалити"><X size={14} /></button></div>; })}</div> : <button className="day-empty" onClick={() => setPickerDate(date)}>+ Додати страву</button>}<div className="day-total"><span>Орієнтовно{Number(profile.dailyBudget) > 0 && total > Number(profile.dailyBudget) && <small className="budget-alert">Вище бюджету</small>}</span><b>{money(total)}</b></div></article>; })}</div><p className="price-footnote">* Ціни в FoodBook демонстраційні та можуть відрізнятися від цін у магазинах.</p></>}

          {tab === "shopping" && <><div className="shopping-banner"><div className="shopping-banner-icon"><ShoppingBasket size={23} /></div><div><b>Список покупок</b><p>Зібрано з рецептів твого тижневого плану</p></div><div className="shopping-actions">{shopping.length > 0 && <><button className="button secondary" onClick={exportShoppingList}><Download size={15} /> CSV</button><button className="button secondary" onClick={() => window.print()}>Друк</button></>}<button className="button secondary" onClick={addManualItem}><Plus size={16} /> Додати вручну</button></div></div>{shopping.length ? <div className="shopping-card"><div className="shopping-card-head"><div><b>Твій список</b><span>{shopping.filter((item) => item.checked).length} із {shopping.length} придбано</span></div><button className="clear-link" onClick={() => setShopping([])}>Очистити список</button></div><div className="shopping-list">{shopping.map((item) => <div className={`shopping-row ${item.checked ? "checked" : ""} ${item.atHome ? "at-home" : ""}`} key={item.id}><button className="check-box" aria-label={item.checked ? "Позначити як не придбаний" : "Позначити придбаним"} onClick={() => setShopping((current) => current.map((entry) => entry.id === item.id ? { ...entry, checked: !entry.checked } : entry))}>{item.checked && <Check size={14} />}</button><span className="shopping-name">{item.name}<small>{item.category ?? "Інше"}{item.atHome ? " · уже є вдома, не купувати" : ""}</small></span><span className="shopping-amount">{item.amount}</span><button className={item.atHome ? "home-toggle selected" : "home-toggle"} onClick={() => setShopping((current) => current.map((entry) => entry.id === item.id ? { ...entry, atHome: !entry.atHome } : entry))} title="Позначити продукт, який уже є вдома">{item.atHome ? "Є вдома" : "Вдома?"}</button><span className="shopping-price">{item.atHome ? formatMoney(0, preferences.currency) : item.price == null ? "—" : `~${money(item.price)}`}</span><button className="remove-btn" aria-label="Видалити продукт" onClick={() => setShopping((current) => current.filter((entry) => entry.id !== item.id))}><X size={15} /></button></div>)}</div><div className="shopping-total"><div><span>Сума до покупки · продукти вдома виключено</span><small>Фактична вартість залежить від магазину</small></div><b>~{money(shopping.reduce((sum, item) => sum + (item.atHome ? 0 : item.price ?? 0), 0))}</b></div></div> : <div className="empty-state shopping-empty"><span>🧺</span><h3>Список ще порожній</h3><p>Склади план на тиждень — і ми зберемо потрібні продукти.</p><button className="button primary" onClick={() => setTab("planner")}>Перейти до планера <ArrowRight size={16} /></button></div>}</>}

          {tab === "favorites" && <><div className="result-count">{favorites.length} збережених рецептів</div>{favorites.length ? <div className="recipe-grid catalog-grid">{allRecipes.filter((recipe) => favorites.includes(recipe.id)).map((recipe) => <RecipeCard key={recipe.id} recipe={recipe} favorite onFavorite={toggleFavorite} onOpen={openRecipe} currency={preferences.currency} priceOverrides={priceOverrides} />)}</div> : <div className="empty-state"><span>♡</span><h3>Тут буде твоє улюблене</h3><p>Натисни сердечко на рецепті, щоб зберегти його.</p><button className="button primary" onClick={() => setTab("recipes")}>Знайти рецепт <ArrowRight size={16} /></button></div>}</>}

          {tab === "profile" && <section className="settings-card"><div className="settings-card-heading"><div className="settings-avatar"><UserRound size={22} /></div><div><h2>Особистий профіль</h2><p>Використовуємо ці дані лише для локальної персоналізації плану.</p></div></div><div className="form-grid">
            <label>Як до тебе звертатися<input value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} placeholder="Твоє ім'я" /></label>
            <label>Вік<input type="number" min="0" max="120" value={profile.age} onChange={(e) => setProfile({ ...profile, age: e.target.value, goal: Number(e.target.value) < 18 && profile.goal === "Схуднення" ? "Збалансоване харчування" : profile.goal })} placeholder="Необов'язково" /></label>
            <label>Зріст, см<input type="number" min="80" max="250" value={profile.height} onChange={(e) => setProfile({ ...profile, height: e.target.value })} placeholder="Необов'язково" /></label>
            <label>Вага, кг<input type="number" min="20" max="350" value={profile.weight} onChange={(e) => setProfile({ ...profile, weight: e.target.value })} placeholder="Необов'язково" /></label>
            <label>Рівень активності<select value={profile.activity} onChange={(e) => setProfile({ ...profile, activity: e.target.value })}><option>Мінімальна</option><option>Легка</option><option>Помірна</option><option>Висока</option><option>Дуже висока</option></select></label>
            <label>Мета харчування<select value={profile.goal} onChange={(e) => setProfile({ ...profile, goal: e.target.value })}><option>Збалансоване харчування</option><option>Підтримання ваги</option><option>Більше енергії</option><option>Спортивна активність</option><option>Набір м&apos;язової маси</option>{(!profile.age || Number(profile.age) >= 18) && <option>Схуднення</option>}<option>Просто смачно харчуватися</option></select></label>
            <label>Прийомів їжі на день<select value={profile.mealsPerDay} onChange={(e) => setProfile({ ...profile, mealsPerDay: Number(e.target.value) })}><option value={3}>3 прийоми</option><option value={4}>4 прийоми</option><option value={5}>5 прийомів</option></select></label>
            <label>Тип харчування<select value={profile.diet} onChange={(e) => setProfile({ ...profile, diet: e.target.value })}><option>Без обмежень</option><option>Вегетаріанське</option><option>Веганське</option><option>Без глютену</option></select></label>
            <label>Алергії / непереносимості <small>через кому</small><input value={profile.allergies} onChange={(e) => setProfile({ ...profile, allergies: e.target.value })} placeholder="наприклад, арахіс, молоко" /></label>
            <label>Не люблю / не їм <small>через кому</small><input value={profile.dislikes} onChange={(e) => setProfile({ ...profile, dislikes: e.target.value })} placeholder="наприклад, гриби, кінза" /></label>
            <label>Улюблені продукти <small>через кому</small><input value={profile.favoriteFoods} onChange={(e) => setProfile({ ...profile, favoriteFoods: e.target.value })} placeholder="наприклад, лосось, томати" /></label>
            <label>Як часто включати улюблене<select value={profile.favoriteMealsPerWeek} onChange={(e) => setProfile({ ...profile, favoriteMealsPerWeek: Number(e.target.value) })}><option value={0}>Лише якщо добре підходить</option><option value={3}>Приблизно 3 рази на тиждень</option><option value={5}>Приблизно 5 разів на тиждень</option><option value={7}>Щодня в основній страві</option></select></label>
            <label>Різноманітність меню<select value={profile.variety} onChange={(e) => setProfile({ ...profile, variety: e.target.value })}><option>Максимальна</option><option>Збалансована</option><option>Гнучка</option></select><small>Максимальна уникає повторів, доки є інші рецепти.</small></label>
            <label>Бюджет на день, {preferences.currency}<input type="number" min="0" value={profile.dailyBudget ? String(Math.round(Number(profile.dailyBudget) * exchangeRates[preferences.currency] * 100) / 100) : ""} onChange={(e) => setProfile({ ...profile, dailyBudget: e.target.value ? String(Number(e.target.value) / exchangeRates[preferences.currency]) : "" })} placeholder="Необов'язково" /></label>
            <label>Максимум часу на страву, хв<input type="number" min="5" max="240" value={profile.maxTime} onChange={(e) => setProfile({ ...profile, maxTime: e.target.value })} /></label>
          </div><p className="settings-note">Розрахунки поживності орієнтовні. FoodBook не встановлює дієтичних цілей для неповнолітніх і не замінює консультацію фахівця.</p></section>}

          {tab === "settings" && <section className="settings-card"><div className="settings-card-heading"><div className="settings-avatar"><Settings2 size={22} /></div><div><h2>Вигляд і дані</h2><p>Налаштуй простір під свій смак. Зміни зберігаються автоматично.</p></div></div><div className="setting-block"><h3>Валюта й ціни</h3><label className="currency-control">Показувати ціни у<select value={preferences.currency} onChange={(event) => setPreferences({ ...preferences, currency: event.target.value as Currency })}><option value="UAH">Гривня · ₴</option><option value="EUR">Євро · €</option><option value="USD">Долар США · $</option><option value="PLN">Злотий · zł</option></select></label><p className="settings-note">Конвертація приблизна, за фіксованим орієнтовним курсом. Введені ціни зберігаються як базові ціни в гривнях.</p><details className="price-editor"><summary>Редагувати ціни продуктів</summary><p className="settings-note">Задай свою ціну за одиницю в рецепті (г, мл або шт.). Вартість страв і списку покупок оновиться автоматично.</p><div className="ingredient-price-grid">{editableIngredients.map((ingredient) => { const basePrice = priceOverrides[priceKey(ingredient.name)] ?? ingredient.unitPrice; return <label className="ingredient-price-row" key={priceKey(ingredient.name)}><span>{ingredient.name}<small>{ingredient.unit} · {ingredient.group}</small></span><input type="number" min="0" step="0.0001" aria-label={`Ціна ${ingredient.name}`} value={Math.round(basePrice * exchangeRates[preferences.currency] * 10000) / 10000} onChange={(event) => updateIngredientPrice(ingredient.name, event.target.value)} /><small>{preferences.currency} / {ingredient.unit}</small></label>; })}</div></details></div><div className="setting-block"><h3>Тема оформлення</h3><div className="theme-options"><button className={preferences.theme === "light" ? "theme-choice chosen" : "theme-choice"} onClick={() => setPreferences({ ...preferences, theme: "light" })}><Sun size={17} /> Світла</button><button className={preferences.theme === "dark" ? "theme-choice chosen" : "theme-choice"} onClick={() => setPreferences({ ...preferences, theme: "dark" })}><Moon size={17} /> Темна</button></div></div><div className="setting-block"><h3>Фон на твій смак</h3><div className="background-options">{[{id:"cream",label:"Вершковий",color:"#faf9f6"},{id:"sage",label:"Шавлія",color:"#edf1e8"},{id:"rose",label:"Пудровий",color:"#f5ece8"},{id:"lavender",label:"Лаванда",color:"#f0edf5"},{id:"sand",label:"Пісочний",color:"#f4f0e5"}].map((item) => <button key={item.id} className={preferences.background === item.id ? "background-choice chosen" : "background-choice"} onClick={() => setPreferences({ ...preferences, background: item.id })}><span style={{ background: item.color }} />{item.label}</button>)}</div></div><div className="setting-block"><h3>Що показувати на головній</h3><div className="toggle-list">{([["showHero","Обкладинку FoodBook"],["showToday","План на сьогодні"],["showRecommendations","Рекомендовані рецепти"],["showStats","Коротку статистику БЖВ"]] as const).map(([key,label]) => <label key={key} className="toggle-row"><span>{label}</span><input type="checkbox" checked={preferences[key]} onChange={(e) => setPreferences({ ...preferences, [key]: e.target.checked })} /></label>)}</div></div><div className="setting-block"><h3>Резервна копія</h3><p className="settings-note">Експортуй меню та налаштування у JSON, щоб перенести їх на інший пристрій.</p><div className="backup-actions"><button className="button secondary" onClick={exportBackup}><Download size={16} /> Експортувати JSON</button><label className="button secondary upload-button">Імпортувати JSON<input type="file" accept="application/json,.json" onChange={(e) => importBackup(e.target.files?.[0])} /></label></div></div></section>}

          {tab === "stats" && <><div className="stats-intro"><div><div className="eyebrow">ТВОЇ ДАНІ, БЕЗ ВИГАДАНИХ ЦИФР</div><h2>План за цей тиждень</h2><p>Показники рахуються лише зі страв, які ти додав(ла) у план.</p></div><span className="stats-mark"><BarChart3 size={25} /></span></div><div className="stats-grid"><article className="stat-card"><small>ЗАПЛАНОВАНО СТРАВ</small><b>{weekEntries.length}</b><span>на поточний тиждень</span></article><article className="stat-card"><small>ЗБЕРЕЖЕНО В ОБРАНОМУ</small><b>{favorites.length}</b><span>твоїх рецептів</span></article><article className="stat-card"><small>ВАРТІСТЬ ПЛАНУ</small><b>{money(weekEntries.reduce((sum, entry) => { const r = allRecipes.find((item) => item.id === entry.recipeId); return sum + (r ? costWithPrices(r, entry.servings ?? 1) : 0); }, 0))}</b><span>приблизно за тиждень</span></article><article className="stat-card"><small>МЕНЮ ВИКОНАНО</small><b>{completionPercent}%</b><span>{completedMeals} із {weekEntries.length} страв цього тижня</span></article></div><section className="nutrition-card"><div className="nutrition-head"><div><h3>Сума БЖВ у плані</h3><p>Усього за заплановані порції цього тижня</p></div><span>{weekNutrition.calories} ккал</span></div><NutritionBars protein={weekNutrition.protein} fat={weekNutrition.fat} carbs={weekNutrition.carbs} /></section><section className="category-stats"><h3>Розподіл за категоріями</h3>{categoryStats.map((item) => <div className="category-stat-row" key={item.category}><span>{item.category}</span><div className="nutrition-track"><span style={{width:`${weekEntries.length ? item.count/weekEntries.length*100 : 0}%`}} /></div><b>{item.count}</b></div>)}</section><section className="settings-card stats-history"><h3>Заплановане меню</h3>{weekEntries.length ? weekEntries.map((entry) => { const recipe = allRecipes.find((item) => item.id === entry.recipeId); return recipe ? <div className="history-row" key={entry.id}><span>{recipe.emoji}</span><b>{recipe.name}</b><small>{entry.date} · {entry.meal}</small><span>Б {recipe.macros.protein} г · Ж {recipe.macros.fat} г · В {recipe.macros.carbs} г</span></div> : null; }) : <p className="settings-note">Додай страви в планер, щоб побачити статистику.</p>}</section><section className="settings-card stats-history"><h3>Нещодавно приготоване</h3>{history.length ? history.slice(-8).reverse().map((entry,index) => { const recipe=allRecipes.find((item)=>item.id===entry.recipeId); return recipe ? <div className="history-row" key={`${entry.recipeId}-${entry.date}-${index}`}><span>{recipe.emoji}</span><b>{recipe.name}</b><small>{entry.date}</small><span>Позначено готовим</span></div> : null; }) : <p className="settings-note">Відмічай страви як приготовані у планері, щоб вести історію.</p>}</section></>}

          {tab === "assistant" && <section className="assistant-layout"><div className="assistant-intro"><span className="assistant-icon"><Bot size={25} /></span><div><div className="eyebrow">FOODBOOK · ПОШУК В ІНТЕРНЕТІ ТА РЕЦЕПТИ</div><h2>Постав запитання або знайди страву</h2><p>Вебпошук нижче шукає актуальні джерела через AI-сервіс. Для вибору рецепта є безкоштовний локальний помічник, який працює без API-ключа.</p></div></div><details className="online-ai-details" open><summary><Search size={15} /> Пошук в інтернеті з посиланнями на джерела</summary><div className="assistant-intro online-ai-intro"><span className="assistant-icon"><Bot size={20} /></span><div><h2>Запитай із перевіркою джерел</h2><p>Ця додаткова функція надсилає запит сервером до налаштованого AI-сервісу та показує посилання на джерела.</p></div></div><form className="assistant-form" onSubmit={askAssistant}><label htmlFor="ai-question">Що хочеш дізнатися?</label><textarea id="ai-question" value={aiQuestion} onChange={(e) => setAiQuestion(e.target.value)} maxLength={1200} placeholder="Наприклад: порівняй вміст білка в сочевиці та нуті з посиланнями на надійні джерела." /><div className="assistant-form-bottom"><small>{aiQuestion.length}/1200</small><button className="button primary" disabled={aiLoading || aiQuestion.trim().length < 4}>{aiLoading ? <><span className="spinner" /> Шукаю джерела…</> : <><Search size={16} /> Знайти й перевірити</>}</button></div></form>{aiResult && <article className="ai-answer"><div className={aiResult.verifiedAcrossSources ? "verification-badge verified" : "verification-badge"}>{aiResult.verifiedAcrossSources ? <Check size={15} /> : <Settings2 size={15} />}{aiResult.verifiedAcrossSources ? `Зіставлено джерела (${aiResult.sourceCount})` : `Знайдено ${aiResult.sourceCount} незалежних джерел — перевірка обмежена`}</div><div className="answer-text">{aiResult.answer}</div>{aiResult.citations.length > 0 && <div className="citation-list"><h3>Джерела</h3>{aiResult.citations.map((citation) => <a key={citation.url} href={citation.url} target="_blank" rel="noreferrer">{citation.title}<ArrowRight size={14} /></a>)}</div>}</article>}<aside className="ai-setup"><b>Налаштування онлайн-пошуку</b><p>Щоб користуватися пошуком джерел після публікації, потрібен серверний <code>OPENAI_API_KEY</code>. Він може оплачуватися окремо. Локальний помічник вище безплатний і не потребує ключа.</p></aside></details><form className="assistant-form local-ai-form" onSubmit={recommendLocalPair}><label htmlFor="local-ai-question">Що хочеться сьогодні?</label><input id="local-ai-question" value={localAiQuery} onChange={(event) => setLocalAiQuery(event.target.value)} maxLength={160} placeholder="Наприклад: м’ясна вечеря до 30 хвилин або щось із куркою" /><div className="assistant-form-bottom"><small>Підказка: можна написати продукт, тип страви або побажання.</small><button className="button primary"><Sparkles size={16} /> Запропонувати пару</button></div></form>{localAiPair.length > 0 && <section className="local-ai-results"><div className="local-ai-result-head"><div><span className="eyebrow">ДВА ВАРІАНТИ НА ВИБІР</span><h3>Що обереш?</h3></div><button className="button secondary" onClick={() => recommendLocalPair()}><Sparkles size={14} /> Інша пара</button></div><p className="local-ai-note">{localAiNote}</p><div className="local-ai-cards">{localAiPair.map((recipe, index) => <article className="local-ai-card" key={recipe.id}><div className="local-ai-card-title"><span>{index === 0 ? "ВАРІАНТ 1" : "ВАРІАНТ 2"}</span><b>{recipe.emoji} {recipe.name}</b><p>{recipe.description}</p></div><div className="local-ai-meta"><span>{recipe.time} хв</span><span>~{money(costWithPrices(recipe))} / порція</span><span>Б {recipe.macros.protein} г · Ж {recipe.macros.fat} г · В {recipe.macros.carbs} г</span></div><div className="local-ai-actions"><button className="button secondary" onClick={() => openRecipe(recipe)}>Рецепт</button><button className="button primary" onClick={() => addLocalSuggestion(recipe)}><Plus size={15} /> До плану</button></div></article>)}</div><p className="local-ai-disclaimer">Це локальний алгоритм підбору, а не зовнішній мовний AI. Вартість і поживність орієнтовні.</p></section>}</section>}

          <footer className="footer"><span>© FoodBook 2026</span><span>Зроблено з любов’ю до щоденних смаків <span className="footer-heart">♥</span></span><span>Ціни орієнтовні · {preferences.currency}</span></footer>
        </div>
      </section>

      {loaded && showOnboarding && <div className="modal-backdrop onboarding-backdrop"><section className="onboarding-modal" role="dialog" aria-modal="true" aria-labelledby="welcome-title"><span className="onboarding-spark">✦</span><div className="eyebrow">ЛАСКАВО ПРОСИМО ДО FOODBOOK</div><h2 id="welcome-title">Почнімо за хвилину</h2><p>Тут можна швидко знайти рецепт, скласти план і зібрати список покупок.</p><ol className="onboarding-steps"><li><span>1</span><div><b>Знайди страву</b><small>Введи продукти, які вже маєш.</small></div></li><li><span>2</span><div><b>Налаштуй під себе</b><small>Вкажи улюблене та бюджет у профілі.</small></div></li><li><span>3</span><div><b>Склади план</b><small>Зміни будь-яку страву одним натисканням.</small></div></li></ol><div className="onboarding-actions"><button className="button text-link" onClick={() => finishOnboarding()}>Пропустити</button><button className="button secondary" onClick={() => finishOnboarding(true)}>Налаштувати профіль</button><button className="button primary" onClick={() => finishOnboarding()}>Почати <ArrowRight size={15} /></button></div></section></div>}
      {selected && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelected(null); }}><article className="recipe-modal" role="dialog" aria-modal="true" aria-labelledby="modal-title"><button className="modal-close" onClick={() => setSelected(null)} aria-label="Закрити"><X size={19} /></button><div className={`modal-art ${selected.color}`}><Image className="modal-photo" src={selected.image} alt={selected.name} fill sizes="(max-width: 760px) 100vw, 570px" /><button className={favorites.includes(selected.id) ? "modal-heart liked" : "modal-heart"} onClick={() => toggleFavorite(selected.id)} aria-label="Додати в обране"><Heart size={19} fill={favorites.includes(selected.id) ? "currentColor" : "none"} /></button></div><div className="modal-content"><div className="eyebrow">{selected.category.toUpperCase()} · {selected.difficulty.toUpperCase()}</div><h2 id="modal-title">{selected.name}</h2><p>{selected.description}</p><div className="recipe-meta"><span><Clock3 size={15} /> {selected.time} хв</span><span><Utensils size={15} /> {selected.servings} порц.</span><span><ArrowDownRight size={15} /> {selected.calories} ккал</span></div><div className="modal-cost"><span>Орієнтовна вартість · {servings} порц.</span><b>~{money(costWithPrices(selected, servings))} <small>· ~{money(costWithPrices(selected))} / порція</small></b></div><div className="macro-detail"><div><strong>{selected.macros.protein}г</strong><small>Білки</small></div><div><strong>{selected.macros.fat}г</strong><small>Жири</small></div><div><strong>{selected.macros.carbs}г</strong><small>Вуглеводи</small></div><div><strong>{selected.calories}</strong><small>ккал</small></div></div><div className="servings-control"><label>Кількість порцій<input type="number" min="1" max="20" value={servings} onChange={(e) => setServings(Math.max(1, Math.min(20, Number(e.target.value))))} /></label><span>БЖВ указано на 1 порцію</span></div><h3>Інгредієнти</h3><ul className="ingredient-list">{selected.ingredients.map((item) => <li key={item.name}><span>{item.name}</span><b>{Math.round(item.amount * servings / selected.servings * 10) / 10} {item.unit}</b></li>)}</ul><h3>Як приготувати</h3><ol className="steps-list">{selected.steps.map((step, index) => <li key={step}><span>{index + 1}</span>{step}</li>)}</ol><section className="personal-review"><label>Твоя оцінка</label><div className="rating-stars">{[1,2,3,4,5].map((score) => <button type="button" key={score} className={(ratings[selected.id] ?? 0) >= score ? "star active" : "star"} onClick={() => setRatings({ ...ratings, [selected.id]: score })} aria-label={`Оцінка ${score} з 5`}>★</button>)}</div><label>Особисті нотатки<textarea value={recipeNotes[selected.id] ?? ""} maxLength={500} onChange={(e) => setRecipeNotes({ ...recipeNotes, [selected.id]: e.target.value })} placeholder="Що змінив(ла), як сподобалося…" /></label></section><div className="timer-widget"><div><Timer size={17}/><span>{timerSeconds > 0 ? `${String(Math.floor(timerSeconds/60)).padStart(2,"0")}:${String(timerSeconds%60).padStart(2,"0")}` : `Таймер · ${selected.time} хв`}</span></div><button className="button secondary" onClick={() => setTimerSeconds(timerSeconds > 0 ? 0 : selected.time * 60)}>{timerSeconds > 0 ? "Зупинити" : "Запустити таймер"}</button></div><div className="add-plan-controls"><label>День<input type="date" value={planDate || today} onChange={(event) => setPlanDate(event.target.value)} /></label><label>Прийом їжі<select value={planType} onChange={(event) => setPlanType(event.target.value as Meal)}>{mealTypes.map((meal) => <option key={meal}>{meal}</option>)}</select></label></div><button className="button primary full-button" onClick={() => addMeal(selected)}><Plus size={17} /> Додати до плану</button><small className="price-disclaimer">Вартість і БЖВ приблизні. Ціни залежать від магазину, а нутрієнти — від продуктів.</small><div className="recipe-modal-actions"><button className="button secondary" onClick={() => { const url = new URL(window.location.href); url.searchParams.set("recipe", selected.id); if (selected.id.startsWith("custom-")) { const bytes = new TextEncoder().encode(JSON.stringify(selected)); const binary = Array.from(bytes, (byte) => String.fromCharCode(byte)).join(""); url.searchParams.set("shared", btoa(binary)); } navigator.clipboard.writeText(url.toString()).then(() => setNotice("Посилання на рецепт скопійовано.")); }}>Поділитися посиланням</button>{selected.id.startsWith("custom-") && <><button className="button secondary" onClick={() => startRecipeEditor(selected)}>Редагувати мій рецепт</button><button className="button danger" onClick={() => deleteCustomRecipe(selected)}>Видалити</button></>}</div></div></article></div>}

      {recipeEditorOpen && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setRecipeEditorOpen(false); }}><form className="recipe-editor" onSubmit={saveRecipe}><div className="picker-heading"><div><div className="eyebrow">ТВОЯ КУЛІНАРНА КНИГА</div><h2>{editingRecipe ? "Редагувати рецепт" : "Додати власний рецепт"}</h2></div><button type="button" className="modal-close picker-close" onClick={() => setRecipeEditorOpen(false)} aria-label="Закрити"><X size={19} /></button></div><div className="form-grid"><label>Назва<input required maxLength={90} value={recipeDraft.name} onChange={(e) => setRecipeDraft({ ...recipeDraft, name: e.target.value })} /></label><label>Категорія<select value={recipeDraft.category} onChange={(e) => setRecipeDraft({ ...recipeDraft, category: e.target.value })}>{categories.filter((item) => item !== "Усі страви").map((category) => <option key={category}>{category}</option>)}</select></label><label className="wide-field">Короткий опис<input required maxLength={180} value={recipeDraft.description} onChange={(e) => setRecipeDraft({ ...recipeDraft, description: e.target.value })} /></label><label>Час, хв<input type="number" min="1" value={recipeDraft.time} onChange={(e) => setRecipeDraft({ ...recipeDraft, time: e.target.value })} /></label><label>Порцій у рецепті<input type="number" min="1" value={recipeDraft.servings} onChange={(e) => setRecipeDraft({ ...recipeDraft, servings: e.target.value })} /></label><label>Ккал на порцію<input type="number" min="0" value={recipeDraft.calories} onChange={(e) => setRecipeDraft({ ...recipeDraft, calories: e.target.value })} /></label><label>Білки, г<input type="number" min="0" value={recipeDraft.protein} onChange={(e) => setRecipeDraft({ ...recipeDraft, protein: e.target.value })} /></label><label>Жири, г<input type="number" min="0" value={recipeDraft.fat} onChange={(e) => setRecipeDraft({ ...recipeDraft, fat: e.target.value })} /></label><label>Вуглеводи, г<input type="number" min="0" value={recipeDraft.carbs} onChange={(e) => setRecipeDraft({ ...recipeDraft, carbs: e.target.value })} /></label><label>Складність<select value={recipeDraft.difficulty} onChange={(e) => setRecipeDraft({ ...recipeDraft, difficulty: e.target.value as Recipe["difficulty"] })}><option>Легко</option><option>Середньо</option><option>Складно</option></select></label><label>Тип харчування<input value={recipeDraft.dietText} onChange={(e) => setRecipeDraft({ ...recipeDraft, dietText: e.target.value })} placeholder="Вегетаріанське, Без глютену" /></label><label className="wide-field">Інгредієнти <small>Один рядок на інгредієнт: назва | кількість | од | ціна за од. у ₴ | категорія</small><textarea required rows={5} value={recipeDraft.ingredientsText} onChange={(e) => setRecipeDraft({ ...recipeDraft, ingredientsText: e.target.value })} placeholder="Нут | 200 | г | 0.13 | Бакалія" /></label><label className="wide-field">Кроки приготування <small>Один крок на рядок</small><textarea required rows={4} value={recipeDraft.stepsText} onChange={(e) => setRecipeDraft({ ...recipeDraft, stepsText: e.target.value })} /></label></div><div className="editor-actions"><button type="button" className="button secondary" onClick={() => setRecipeEditorOpen(false)}>Скасувати</button><button type="submit" className="button primary"><Check size={16} /> Зберегти рецепт</button></div></form></div>}

      {pickerDate && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) { setPickerDate(""); setReplacingMeal(null); } }}><section className="picker-modal" role="dialog" aria-modal="true" aria-labelledby="picker-title"><div className="picker-heading"><div><div className="eyebrow">{replacingMeal ? "ЗАМІНИТИ СТРАВУ" : "ОБЕРИ РЕЦЕПТ"}</div><h2 id="picker-title">{replacingMeal ? "На що замінимо?" : "Що плануємо?"}</h2></div><button className="modal-close picker-close" onClick={() => { setPickerDate(""); setReplacingMeal(null); }} aria-label="Закрити"><X size={19} /></button></div><label className="picker-meal">Прийом їжі<select value={planType} onChange={(event) => setPlanType(event.target.value as Meal)}>{mealTypes.map((meal) => <option key={meal}>{meal}</option>)}</select></label><div className="picker-list">{allRecipes.filter((recipe) => matchesDietAndAvoids(recipe, profile)).map((recipe) => <button key={recipe.id} className="picker-recipe" onClick={() => choosePickerRecipe(recipe)}><span className={`picker-emoji ${recipe.color}`}>{recipe.emoji}</span><span><b>{recipe.name}</b><small>{recipe.time} хв · ~{money(costWithPrices(recipe))} / порція</small></span><ArrowRight size={16} /></button>)}</div></section></div>}
    </main>
  );
}

function RecipeCard({ recipe, favorite, onFavorite, onOpen, currency, priceOverrides }: { recipe: Recipe; favorite: boolean; onFavorite: (id: string) => void; onOpen: (recipe: Recipe) => void; currency: Currency; priceOverrides: Record<string, number> }) {
  return <article className="recipe-card"><button className={`recipe-art ${recipe.color}`} onClick={() => onOpen(recipe)} aria-label={`Відкрити рецепт ${recipe.name}`}><Image className="recipe-photo" src={recipe.image} alt={recipe.name} fill sizes="(max-width: 760px) 50vw, 33vw" /><span className="art-label">{recipe.category}</span><span className="art-spark">✳</span></button><button className={favorite ? "favorite-btn favorited" : "favorite-btn"} aria-label={favorite ? "Прибрати з обраного" : "Додати в обране"} onClick={() => onFavorite(recipe.id)}><Heart size={17} fill={favorite ? "currentColor" : "none"} /></button><div className="recipe-info"><div className="recipe-info-top"><span><Clock3 size={13} /> {recipe.time} хв</span><span>{recipe.difficulty}</span></div><button className="recipe-title" onClick={() => onOpen(recipe)}>{recipe.name}</button><p>{recipe.description}</p><div className="macro-strip"><span>Б <b>{recipe.macros.protein}г</b></span><span>Ж <b>{recipe.macros.fat}г</b></span><span>В <b>{recipe.macros.carbs}г</b></span><span>{recipe.calories} ккал</span></div><div className="recipe-bottom"><span><b>~{formatMoney(calculateRecipeCost(recipe, 1, priceOverrides), currency)}</b> / порція</span><button aria-label="Відкрити рецепт" onClick={() => onOpen(recipe)}><ArrowRight size={16} /></button></div></div></article>;
}

function NutritionBars({ protein, fat, carbs }: { protein: number; fat: number; carbs: number }) {
  const max = Math.max(protein, fat, carbs, 1);
  return <div className="nutrition-bars">{[["Білки", protein], ["Жири", fat], ["Вуглеводи", carbs]].map(([label, amount]) => <div className="nutrition-line" key={String(label)}><span>{label}</span><div className="nutrition-track"><span style={{ width: `${Math.max(2, Number(amount) / max * 100)}%` }} /></div><b>{amount} г</b></div>)}</div>;
}

function matchesDietAndAvoids(recipe: Recipe, profile: Profile) {
  const dietAllowed = profile.diet === "Вегетаріанське" ? recipe.diet.some((tag) => tag === "Вегетаріанське" || tag === "Веганське") : profile.diet === "Веганське" ? recipe.diet.includes("Веганське") : profile.diet === "Без глютену" ? recipe.diet.includes("Без глютену") : true;
  const words = `${profile.allergies},${profile.dislikes}`.split(/[;,\n]+/).map((word) => word.trim().toLocaleLowerCase("uk-UA")).filter(Boolean);
  return dietAllowed && !recipe.ingredients.some((item) => words.some((word) => item.name.toLocaleLowerCase("uk-UA").includes(word)));
}

function matchesFavorite(recipe: Recipe, favoriteWords: string[]) {
  if (!favoriteWords.length) return false;
  const normalize = (value: string) => value.toLocaleLowerCase("uk-UA").replace(/[\s'’ʼ`-]/g, "");
  const fields = [recipe.name, ...recipe.ingredients.flatMap((item) => [item.name, item.group])].map(normalize);
  const synonymGroups: Record<string, string[]> = {
    мясо: ["мясо", "кур", "індич", "ялов", "свин", "баран", "фарш", "теля"],
    мясом: ["мясо", "кур", "індич", "ялов", "свин", "баран", "фарш", "теля"],
    курка: ["кур", "індич"], куркою: ["кур", "індич"], курятина: ["кур", "індич"],
    риба: ["риб", "лосос", "тріск", "тунц", "форел", "оселед"], рибою: ["риб", "лосос", "тріск", "тунц", "форел", "оселед"],
    овочі: ["овоч", "перець", "броколі", "томат", "помід", "огір", "морк", "шпинат", "батат"],
    помідори: ["томат", "помід"], помідорами: ["томат", "помід"], томати: ["томат", "помід"],
  };
  return favoriteWords.some((word) => {
    const token = normalize(word);
    const synonyms = synonymGroups[token] ?? [token];
    return synonyms.some((synonym) => fields.some((field) => field.includes(synonym)));
  });
}
