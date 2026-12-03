import { NextResponse } from "next/server";
import { isAdminLoggedIn } from "@/lib/admin-auth";
import { analyticsSnapshot } from "@/lib/analytics-server";

export async function GET(request: Request) {
  if (!await isAdminLoggedIn()) return NextResponse.json({ message: "로그인이 필요합니다." }, { status: 401 });
  const days = Number(new URL(request.url).searchParams.get("days") ?? 7);
  if (![7, 14, 30].includes(days)) return NextResponse.json({ message: "7일·14일·30일 중에서 선택하세요." }, { status: 400 });
  try { return NextResponse.json(await analyticsSnapshot(days), { headers: { "Cache-Control": "no-store" } }); }
  catch { return NextResponse.json({ message: "통계 저장소에 연결하지 못했습니다. DB 테이블과 서버 전용 키 설정을 확인하세요." }, { status: 503 }); }
}
