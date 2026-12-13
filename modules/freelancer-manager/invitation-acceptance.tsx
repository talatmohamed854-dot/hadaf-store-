"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

export default function InvitationAcceptance() {
  const [token, setToken] = useState("");
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [message, setMessage] = useState("جارٍ التحقق من رابط الدعوة…");
  const [workspace, setWorkspace] = useState("");
  useEffect(() => {
    const value = new URLSearchParams(window.location.search).get("token") ?? "";
    setToken(value);
    setLoading(false);
    if (!/^[a-f0-9]{64}$/.test(value)) setMessage("رابط الدعوة غير صالح أو غير مكتمل.");
    else setMessage("سجّل الدخول بالحساب الذي استقبل الدعوة، ثم اضغط قبول الدعوة.");
  }, []);
  async function accept() {
    setWorking(true); setMessage("");
    try {
      const response = await fetch("/api/workspace-invitations/accept", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "تعذر قبول الدعوة");
      setWorkspace(result.workspace.name);
      setMessage("تم قبول الدعوة بنجاح.");
    } catch (e) { setMessage(e instanceof Error ? e.message : "تعذر قبول الدعوة"); }
    finally { setWorking(false); }
  }
  return <main className="workspace-home" dir="rtl"><section className="workspace-dashboard invitation-acceptance">
    <p className="workspace-kicker">HADAF TEAM INVITATION</p><h1>الانضمام إلى مساحة العمل</h1>
    <p role="status">{loading ? "جارٍ التحقق…" : message}</p>
    {workspace && <p><strong>{workspace}</strong></p>}
    {!workspace && <button type="button" disabled={loading || working || !token} onClick={() => void accept()}>{working ? "جارٍ قبول الدعوة…" : "قبول الدعوة"}</button>}
    <p><Link href="/login">تسجيل الدخول</Link> · <Link href="/workspace">مساحة العمل</Link></p>
  </section></main>;
}
