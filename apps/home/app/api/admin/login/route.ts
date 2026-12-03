import { NextResponse } from "next/server";
import { createSessionToken, getAdminPassword, matchesAdminPassword, setAdminCookie } from "@/lib/admin-auth";

export async function POST(request: Request) {
  if (!getAdminPassword()) return NextResponse.json({ message: "관리자 인증 설정이 필요합니다." }, { status: 503 });
  const { password } = await request.json().catch(() => ({ password: "" }));

  if (!matchesAdminPassword(password)) {
    return NextResponse.json({ message: "비밀번호가 올바르지 않습니다." }, { status: 401 });
  }

  await setAdminCookie(createSessionToken());
  return NextResponse.json({ ok: true });
}
