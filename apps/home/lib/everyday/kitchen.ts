import { formatNumber, parseNumber } from "./calculations";

export const recipeExample = "쌀 300g\n물 400mL\n간장 1 1/2큰술\n달걀 2개\n후추 약간";
type Ingredient = { name: string; amount: number | null; unit: string; raw: string };
const units: Record<string, string> = {
  그램: "g", 킬로그램: "kg", 리터: "L", 밀리리터: "mL",
  ml: "mL", l: "L", g: "g", kg: "kg", tbsp: "큰술", tsp: "작은술", t: "작은술",
  개: "개", 큰술: "큰술", 작은술: "작은술", 컵: "컵", 장: "장", 줄기: "줄기", 꼬집: "꼬집",
  마리: "마리", 쪽: "쪽", 봉: "봉", 팩: "팩", 모: "모", 줌: "줌",
};

export function recipeAmount(input: string): number | null {
  const match = input.trim().match(/^(?:(\d+)\s+)?(\d+)\s*\/\s*(\d+)$/);
  if (!match) return parseNumber(input);
  const value = Number(match[1] ?? 0) + Number(match[2]) / Number(match[3]);
  return Number.isFinite(value) && value <= 1e12 ? value : null;
}

export function readIngredients(text: string): Ingredient[] {
  return text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean).map((raw) => {
    const normalized = raw.replace(/[½¼¾⅓⅔⅛]/g, (character) =>
      " " + ({ "½": "1/2", "¼": "1/4", "¾": "3/4", "⅓": "1/3", "⅔": "2/3", "⅛": "1/8" }[character]));
    const match = normalized.match(/^(.+?)\s+(?:(\d+\s+\d+\s*\/\s*\d+|\d+\s*\/\s*\d+|(?:\d[\d,]*(?:\.\d+)?|\.\d+))\s*([a-zA-Z가-힣]+)?)(?:\s*)$/);
    if (!match) return { name: raw, amount: null, unit: "", raw };
    const unit = match[3] === "T" ? "큰술" : units[match[3]?.toLowerCase() ?? ""] ?? match[3] ?? "";
    return { name: match[1].trim(), amount: recipeAmount(match[2]), unit, raw };
  });
}

export function ingredientText(ingredient: Ingredient, scale = 1) {
  return ingredient.amount === null ? ingredient.raw : ingredient.name + " " + formatNumber(ingredient.amount * scale, 3) + ingredient.unit;
}

export function mergeIngredients(text: string) {
  const groups = new Map<string, Ingredient>();
  for (const ingredient of readIngredients(text)) {
    const ratio = ingredient.unit === "kg" || ingredient.unit === "L" ? 1000 : 1;
    const unit = ingredient.unit === "kg" ? "g" : ingredient.unit === "L" ? "mL" : ingredient.unit;
    const key = ingredient.name.replace(/\s+/g, "").toLowerCase() + "|" + (ingredient.amount === null ? "unmeasured" : unit);
    const existing = groups.get(key);
    if (ingredient.amount !== null && existing && existing.amount !== null) existing.amount += ingredient.amount * ratio;
    else if (!existing) groups.set(key, { ...ingredient, unit, amount: ingredient.amount === null ? null : ingredient.amount * ratio });
  }
  return [...groups.values()].map((row) => ingredientText(row));
}

export const pantryRecipes = [
  ["달걀볶음밥", "달걀,밥,대파"], ["김치볶음밥", "김치,밥,달걀"], ["참치마요덮밥", "참치,밥,마요네즈"],
  ["간장계란밥", "달걀,밥,간장"], ["두부조림", "두부,간장,대파"], ["감자채볶음", "감자,양파"],
  ["토마토 달걀볶음", "토마토,달걀"], ["양배추 참치덮밥", "양배추,참치,밥"], ["비빔국수", "소면,고추장,오이"],
  ["버터간장우동", "우동,버터,간장"], ["카레라이스", "카레,밥,감자,양파"], ["토마토 파스타", "파스타,토마토,마늘"],
  ["오이무침", "오이,고춧가루,식초"], ["참치 김치찌개", "참치,김치,두부"], ["버섯 크림파스타", "파스타,버섯,우유"],
].map(([name, ingredients]) => ({ name, ingredients: ingredients.split(",") }));

export function pantryMatches(text: string) {
  const available = new Set(text.split(/[,\s]+/).map((item) => ({ 계란: "달걀", 햇반: "밥", 참치캔: "참치" }[item] ?? item)));
  return pantryRecipes.map((item) => ({ ...item, missing: item.ingredients.filter((ingredient) => !available.has(ingredient)) }))
    .filter((item) => item.missing.length < item.ingredients.length)
    .sort((a, b) => a.missing.length - b.missing.length
      || (b.ingredients.length - b.missing.length) - (a.ingredients.length - a.missing.length))
    .slice(0, 6);
}
