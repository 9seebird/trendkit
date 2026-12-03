import { notFound } from "next/navigation";
import { everydayTools } from "@/lib/everyday/catalog";
import { EverydayPage, everydayMetadata } from "../_everyday/EverydayPage";
import { DiscountRate, FractionTool } from "../_everyday/CalculatorTools";
import { CleanLink, CsvPreview, FileCompare } from "../_everyday/FileTools";
import { RecipeServings } from "../_everyday/KitchenTools";
import KitchenRoute from "../_everyday/KitchenRoute";
import { Flashcards, PackingChecklist } from "../_everyday/ListsAndStudy";
import UnitPriceTool from "../_everyday/UnitPriceTool";

import { PhotoTable, PosterCalendar } from "../_everyday/PhotoTools";
import WarrantyTracker from "../_everyday/WarrantyTracker";
import Availability from "../_everyday/Availability";
import SignatureTool from "../_everyday/SignatureTool";
import { TextDiff, TextCleaner } from "../_everyday/QuickTextTools";
import { RandomPicker, SplitBill } from "../_everyday/QuickGroupTools";
import { NoticeMaker, NameLabels } from "../_everyday/NoticeAndLabels";

const panels: Record<string, React.ComponentType> = {
  signature: SignatureTool,
  "text-diff": TextDiff,
  "text-cleaner": TextCleaner,
  "random-picker": RandomPicker,
  "split-bill": SplitBill,
  "notice-maker": NoticeMaker,
  "name-labels": NameLabels,
  "photo-table": PhotoTable,
  "poster-calendar": PosterCalendar,
  "warranty-tracker": WarrantyTracker,
  availability: Availability,
  "unit-price": UnitPriceTool,
  "discount-rate": DiscountRate,
  "recipe-servings": RecipeServings,
  "kitchen-tools": KitchenRoute,
  "packing-checklist": PackingChecklist,
  "clean-link": CleanLink,
  "file-compare": FileCompare,
  "csv-preview": CsvPreview,
  flashcards: Flashcards,
  "fraction-visualizer": FractionTool,
};

type Params = { params: Promise<{ slug: string }> };
export const dynamicParams = false;
export function generateStaticParams() {
  return everydayTools.filter((item) => Object.hasOwn(panels, item.slug)).map((item) => ({ slug: item.slug }));
}

export async function generateMetadata({ params }: Params) {
  return everydayMetadata((await params).slug);
}

export default async function Page({ params }: Params) {
  const { slug } = await params;
  if (!Object.hasOwn(panels, slug)) notFound();
  const Panel = panels[slug];
  return <EverydayPage slug={slug}><Panel /></EverydayPage>;
}
