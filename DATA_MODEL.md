# FoodBook — Data Model

**Версія:** 1.0 · **Дата:** 11 грудня 2026 року  
**Обсяг:** сутності, потрібні для MVP, описаного у [PROJECT_DESIGN.md](./PROJECT_DESIGN.md)

## 1. Межі моделі

MVP працює для одного користувача в одному браузері. Акаунтів, спільного доступу й серверної бази даних немає; стан зберігається локально через `localStorage`. Каталог містить рецепти, план посилається на рецепт за його `id`, а список покупок формується з інгредієнтів запланованих страв. Профіль містить тільки параметри, потрібні для вподобань і відбору страв. Вік, зріст, вага та цілі схуднення не потрібні для цього MVP.

> Ціни та поживні значення рецепта приблизні. Вони не є магазинними котируваннями чи медичними рекомендаціями.

## 2. Сутності та поля

Позначення: **так** — обов’язкове поле; **ні** — необов’язкове. Типи нижче описують доменну модель TypeScript.

### Recipe — рецепт

| Поле | Тип | Обов’язкове | Призначення |
|---|---|---:|---|
| `id` | `string` | так | Унікальний ідентифікатор рецепта. |
| `name` | `string` | так | Назва, яку показує каталог і план. |
| `description` | `string` | так | Короткий опис страви. |
| `category` | `string` | так | Категорія: сніданок, обід, вечеря або перекус. |
| `imageUrl` | `string \| null` | ні | URL зображення; `null`, якщо зображення немає. |
| `prepTimeMinutes` | `number` | так | Орієнтовний час приготування, ціле число більше нуля. |
| `baseServings` | `number` | так | Кількість порцій, на яку задано інгредієнти. |
| `caloriesPerServing` | `number` | так | Приблизна енергетична цінність однієї порції, ккал. |
| `macrosPerServing` | `Macros` | так | Приблизна кількість білків, жирів і вуглеводів на порцію, грами. |
| `difficulty` | `Difficulty` | так | Складність рецепта. |
| `dietTags` | `string[]` | так | Теги типу харчування; порожній масив, якщо тегів немає. |
| `ingredients` | `Ingredient[]` | так | Складники рецепта; для коректного рецепта масив не порожній. |
| `steps` | `string[]` | так | Послідовні кроки приготування; масив не порожній. |

`Macros` — вкладений об’єкт значень на порцію: `protein: number` (білки, г), `fat: number` (жири, г), `carbs: number` (вуглеводи, г). Усі три поля обов’язкові й невід’ємні.

### Ingredient — складник рецепта

Складник є дочірнім елементом рецепта, а не самостійним записом каталогу.

| Поле | Тип | Обов’язкове | Призначення |
|---|---|---:|---|
| `name` | `string` | так | Назва продукту для пошуку, списку покупок і виключень. |
| `amount` | `number` | так | Кількість для `baseServings`, число більше нуля. |
| `unit` | `string` | так | Одиниця кількості: `г`, `мл`, `шт` тощо. |
| `estimatedUnitPriceUAH` | `number` | так | Навчальна оцінка вартості одиниці в гривнях; значення не від’ємне. |
| `category` | `string` | так | Група продукту для сортування покупок. |

### UserPreferences — локальні вподобання

Профіль не є обліковим записом. Він зберігається в браузері та впливає на фільтрування/планування.

| Поле | Тип | Обов’язкове | Призначення |
|---|---|---:|---|
| `diet` | `string` | так | Вибраний тип харчування або `"Без обмежень"`. |
| `allergies` | `string[]` | так | Продукти, які потрібно виключати через алергію/непереносимість; порожній масив за замовчуванням. |
| `dislikedFoods` | `string[]` | так | Продукти, які користувач не хоче бачити в підборі. |
| `favoriteFoods` | `string[]` | так | Улюблені продукти для підказок і відбору; може бути порожнім. |
| `dailyBudgetUAH` | `number \| null` | ні | Орієнтовний бюджет на день; `null` означає, що обмеження не задане. |
| `maxPrepTimeMinutes` | `number` | так | Максимальний бажаний час на одну страву. |
| `mealsPerDay` | `number` | так | Бажана кількість прийомів їжі на день; у MVP від 1 до 5. |
| `variety` | `VarietyLevel` | так | Наскільки план має уникати повторення страв. |

### PlannedMeal — страва в плані

Кожен запис відповідає одній страві для конкретної дати й прийому їжі. Тижневий план — це набір таких записів за датами.

| Поле | Тип | Обов’язкове | Призначення |
|---|---|---:|---|
| `id` | `string` | так | Унікальний ідентифікатор запланованого запису. |
| `date` | `ISODate` | так | Дата у форматі `YYYY-MM-DD`. |
| `recipeId` | `string` | так | Ідентифікатор рецепта з каталогу. |
| `mealType` | `MealType` | так | Сніданок, обід, вечеря або перекус. |
| `servings` | `number` | так | Кількість порцій; більше нуля. |

### ShoppingItem — позиція списку покупок

Позиції створюються агрегуванням однакових складників запланованих рецептів. Їх можна позначати як наявні вдома або придбані.

| Поле | Тип | Обов’язкове | Призначення |
|---|---|---:|---|
| `id` | `string` | так | Унікальний ідентифікатор позиції. |
| `name` | `string` | так | Назва продукту. |
| `amount` | `number` | так | Сумарна кількість, потрібна за планом. |
| `unit` | `string` | так | Одиниця виміру; різні одиниці не об’єднуються автоматично. |
| `estimatedPriceUAH` | `number \| null` | ні | Приблизна сума для потрібної кількості; `null`, якщо її не обчислено. |
| `category` | `string` | так | Група продукту. |
| `atHome` | `boolean` | так | Чи є продукт уже вдома. |
| `checked` | `boolean` | так | Чи позначено позицію як придбану. |

## 3. TypeScript-інтерфейси

```ts
export type ISODate = string; // YYYY-MM-DD
export type Difficulty = "Легко" | "Середньо" | "Складно";
export type MealType = "Сніданок" | "Обід" | "Вечеря" | "Перекус";
export type VarietyLevel = "Максимальна" | "Збалансована" | "Гнучка";

export interface Macros {
  protein: number; // г на порцію
  fat: number;     // г на порцію
  carbs: number;   // г на порцію
}

export interface Ingredient {
  name: string;
  amount: number;
  unit: string;
  estimatedUnitPriceUAH: number;
  category: string;
}

export interface Recipe {
  id: string;
  name: string;
  description: string;
  category: string;
  imageUrl?: string | null;
  prepTimeMinutes: number;
  baseServings: number;
  caloriesPerServing: number;
  macrosPerServing: Macros;
  difficulty: Difficulty;
  dietTags: string[];
  ingredients: Ingredient[];
  steps: string[];
}

export interface UserPreferences {
  diet: string;
  allergies: string[];
  dislikedFoods: string[];
  favoriteFoods: string[];
  dailyBudgetUAH?: number | null;
  maxPrepTimeMinutes: number;
  mealsPerDay: number;
  variety: VarietyLevel;
}

export interface PlannedMeal {
  id: string;
  date: ISODate;
  recipeId: string;
  mealType: MealType;
  servings: number;
}

export interface ShoppingItem {
  id: string;
  name: string;
  amount: number;
  unit: string;
  estimatedPriceUAH?: number | null;
  category: string;
  atHome: boolean;
  checked: boolean;
}

/** Дані одного локального профілю FoodBook у браузері. */
export interface FoodBookData {
  schemaVersion: number;
  preferences: UserPreferences;
  plannedMeals: PlannedMeal[];
  shoppingItems: ShoppingItem[];
}
```

## 4. Зв’язки

- Один `Recipe` має від одного до багатьох `Ingredient`.
- Один `Recipe` може з’являтися в багатьох `PlannedMeal`.
- Один `PlannedMeal` посилається рівно на один рецепт через `recipeId`.
- `ShoppingItem` формується з інгредієнтів усіх запланованих страв; це похідний список, тому він не має обов’язкового прямого зв’язку з одним рецептом.
- `UserPreferences` впливають на відбір рецептів і зберігаються для одного локального користувача.

## 5. Приклади об’єктів

```ts
const recipe: Recipe = {
  id: "chicken-rice-bowl",
  name: "Курка з рисом і овочами",
  description: "Тепла страва з куркою, рисом і запеченими овочами.",
  category: "Обіди",
  imageUrl: null,
  prepTimeMinutes: 40,
  baseServings: 2,
  caloriesPerServing: 540,
  macrosPerServing: { protein: 42, fat: 15, carbs: 61 },
  difficulty: "Середньо",
  dietTags: [],
  ingredients: [
    { name: "Куряче філе", amount: 300, unit: "г", estimatedUnitPriceUAH: 0.28, category: "М’ясо" },
    { name: "Рис", amount: 140, unit: "г", estimatedUnitPriceUAH: 0.08, category: "Крупи" },
  ],
  steps: [
    "Промийте рис, залийте водою та відваріть до м’якості.",
    "Наріжте курку однаковими шматочками, посоліть і приготуйте на пательні до повної готовності.",
    "Додайте овочі, прогрійте разом і подайте з рисом.",
  ],
};

const preferences: UserPreferences = {
  diet: "Без обмежень",
  allergies: ["арахіс"],
  dislikedFoods: ["кінза"],
  favoriteFoods: ["курка", "м’ясо"],
  dailyBudgetUAH: 400,
  maxPrepTimeMinutes: 45,
  mealsPerDay: 3,
  variety: "Максимальна",
};

const plannedMeal: PlannedMeal = {
  id: "plan-2026-12-12-lunch-01",
  date: "2026-12-12",
  recipeId: "chicken-rice-bowl",
  mealType: "Обід",
  servings: 1,
};

const shoppingItem: ShoppingItem = {
  id: "shopping-chicken-01",
  name: "Куряче філе",
  amount: 150,
  unit: "г",
  estimatedPriceUAH: 42,
  category: "М’ясо",
  atHome: false,
  checked: false,
};
```

## 6. ER-діаграма

```mermaid
erDiagram
  USER_PREFERENCES ||--o{ PLANNED_MEAL : "впливають на підбір"
  RECIPE ||--|{ INGREDIENT : "містить"
  RECIPE ||--o{ PLANNED_MEAL : "запланований як"
  PLANNED_MEAL }o..o{ SHOPPING_ITEM : "інгредієнти агрегуються у"

  USER_PREFERENCES {
    string diet
    string[] allergies
    string[] dislikedFoods
    string[] favoriteFoods
    number dailyBudgetUAH
    number maxPrepTimeMinutes
    number mealsPerDay
    string variety
  }
  RECIPE {
    string id PK
    string name
    string category
    number prepTimeMinutes
    number baseServings
    number caloriesPerServing
    object macrosPerServing
    string difficulty
    string[] steps
  }
  INGREDIENT {
    string recipeId FK
    string name
    number amount
    string unit
    number estimatedUnitPriceUAH
    string category
  }
  PLANNED_MEAL {
    string id PK
    string recipeId FK
    date date
    string mealType
    number servings
  }
  SHOPPING_ITEM {
    string id PK
    string name
    number amount
    string unit
    number estimatedPriceUAH
    boolean atHome
    boolean checked
  }
```

## 7. Збереження

У поточному клієнтському застосунку стан FoodBook зберігається одним JSON-об’єктом у браузері (`localStorage`, ключ `foodbook-v1`, поточне поле версії — `version: 5`). У майбутній моделі версію схеми потрібно зберігати окремо від версії інтерфейсу; під час читання відсутні або старі поля треба заповнювати безпечними значеннями. Копіювання/синхронізація між пристроями не входить у MVP.

Поточний код зберігає деякі поля в поданні для інтерфейсу: наприклад, кількість у списку покупок як один текст (`"300 г"`), а дату запису плану — як ключ об’єкта. Запропонована доменна модель розділяє кількість та одиницю, а дату зберігає в самому `PlannedMeal`; під час майбутньої реалізації потрібне контрольоване перетворення зі старої форми.
