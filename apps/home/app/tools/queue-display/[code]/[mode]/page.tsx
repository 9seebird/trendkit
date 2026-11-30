import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { queueCode } from "@/lib/everyday/queue";
import Header from "../../../../_components/Header";
import { QueueRoomScreen } from "../../../_everyday/QueueTool";

export const metadata: Metadata = {
  title: "현장 대기표",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function Page({ params }: { params: Promise<{ code: string; mode: string }> }) {
  const { code, mode } = await params;
  if (!queueCode.test(code) || (mode !== "join" && mode !== "operator" && mode !== "board")) notFound();
  return <><Header /><QueueRoomScreen code={code} mode={mode} /></>;
}
