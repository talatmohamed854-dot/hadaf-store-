"use client";

import { useCallback, useEffect, useState } from "react";

type Workspace = { id: string; name: string; currency: string; updatedAt: string };
const currencies = ["USD", "EUR", "GBP", "SAR", "AED", "SDG", "EGP"];

export default function SettingsDashboard() {
  const [workspaceId, setWorkspaceId] = useState("");
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [role, setRole] = useState("");
  const [name, setName] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const listResponse = await fetch("/api/workspaces", { cache: "no-store" });
      const listData = await listResponse.json();
      if (!listResponse.ok) throw new Error(listData.error || "تعذر تحميل مساحات العمل");
      const selected = (listData.workspaces ?? []).find((w: {id:string}) => w.id === workspaceId) ?? listData.workspaces?.[0];
      if (!selected) { setWorkspaceId(""); setWorkspace(null); return; }
      if (selected.id !== workspaceId) setWorkspaceId(selected.id);
      const response = await fetch("/api/workspaces/" + encodeURIComponent(selected.id) + "/settings", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "تعذر تحميل الإعدادات");
      setWorkspace(data.workspace); setRole(data.role); setName(data.workspace.name); setCurrency(data.workspace.currency);
    } catch (e) { setError(e instanceof Error ? e.message : "تعذر تحميل الإعدادات"); }
    finally { setLoading(false); }
  }, [workspaceId]);

  useEffect(() => { void load(); }, [load]);

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!workspaceId) return;
    setSaving(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/workspaces/" + encodeURIComponent(workspaceId) + "/settings", {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, currency })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "تعذر حفظ الإعدادات");
      setWorkspace(data.workspace); setNotice("تم حفظ إعدادات مساحة العمل وتسجيل التغيير في سجل الأنشطة.");
    } catch (e) { setError(e instanceof Error ? e.message : "تعذر حفظ الإعدادات"); }
    finally { setSaving(false); }
  }

  return <section className="settings-dashboard" dir="rtl">
    <div className="team-heading"><div><span>WORKSPACE CONFIGURATION</span><h2>إعدادات مساحة العمل</h2><p>إدارة الاسم والعملة الافتراضية المستخدمة عند إنشاء السجلات.</p></div></div>
    {loading ? <p>جارٍ تحميل الإعدادات…</p> : !workspace ? <p>أنشئ مساحة عمل أولاً لعرض إعداداتها.</p> : <>
      <form className="settings-form" onSubmit={save}>
        <label>اسم مساحة العمل<input required minLength={2} maxLength={120} value={name} disabled={role !== "OWNER" && role !== "ADMIN"} onChange={e => setName(e.target.value)}/></label>
        <label>العملة الافتراضية<select value={currency} disabled={role !== "OWNER" && role !== "ADMIN"} onChange={e => setCurrency(e.target.value)}>{currencies.map(c => <option key={c} value={c}>{c}</option>)}</select></label>
        <p className="settings-role">دورك في هذه المساحة: {role === "OWNER" ? "المالك" : role === "ADMIN" ? "مدير" : "عضو"}</p>
        {(role === "OWNER" || role === "ADMIN") && <button disabled={saving}>{saving ? "جارٍ الحفظ…" : "حفظ الإعدادات"}</button>}
      </form>
      {error && <p className="workspace-error" role="alert">{error}</p>}
      {notice && <p className="workspace-notice" role="status">{notice}</p>}
      <p className="finance-disclaimer">تغيير العملة الافتراضية لا يحوّل السجلات المالية القديمة ولا يغيّر عملة الفواتير والمدفوعات السابقة.</p>
      <small>آخر تحديث: {new Date(workspace.updatedAt).toLocaleString("ar")}</small>
    </>}
  </section>;
}
