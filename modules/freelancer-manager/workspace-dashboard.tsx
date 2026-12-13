"use client";

import { useCallback, useEffect, useState } from "react";

type Workspace = { id: string; name: string; currency: string; role: string };
type Client = { id: string; name: string; email: string | null; company: string | null; createdAt: string };
type Project = { id: string; name: string; status: string; budget: number; dueDate: string | null; client: { id: string; name: string } | null };

export default function WorkspaceDashboard() {
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [workspaceId, setWorkspaceId] = useState("");
  const [clients, setClients] = useState<Client[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [tab, setTab] = useState<"clients" | "projects">("clients");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [workspaceName, setWorkspaceName] = useState("مساحة عملي");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");
  const [budget, setBudget] = useState("0");
  const [clientId, setClientId] = useState("");

  const loadWorkspaces = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/workspaces", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "تعذر تحميل مساحات العمل");
      const list: Workspace[] = data.workspaces ?? [];
      setWorkspaces(list);
      setWorkspaceId(current => list.some(w => w.id === current) ? current : list[0]?.id ?? "");
    } catch (e) {
      setError(e instanceof Error ? e.message : "حدث خطأ غير متوقع");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadRecords = useCallback(async () => {
    if (!workspaceId) { setClients([]); setProjects([]); return; }
    try {
      const [clientResponse, projectResponse] = await Promise.all([
        fetch("/api/workspaces/" + encodeURIComponent(workspaceId) + "/clients", { cache: "no-store" }),
        fetch("/api/workspaces/" + encodeURIComponent(workspaceId) + "/projects", { cache: "no-store" })
      ]);
      const [clientData, projectData] = await Promise.all([clientResponse.json(), projectResponse.json()]);
      if (!clientResponse.ok) throw new Error(clientData.error || "تعذر تحميل العملاء");
      if (!projectResponse.ok) throw new Error(projectData.error || "تعذر تحميل المشروعات");
      setClients(clientData.clients ?? []);
      setProjects(projectData.projects ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "تعذر تحميل السجلات");
    }
  }, [workspaceId]);

  useEffect(() => { void loadWorkspaces(); }, [loadWorkspaces]);
  useEffect(() => { void loadRecords(); }, [loadRecords]);

  async function createWorkspace(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/workspaces", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: workspaceName, currency: "USD" })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "تعذر إنشاء مساحة العمل");
      await loadWorkspaces();
      setWorkspaceId(data.workspace.id);
      setNotice("تم إنشاء مساحة العمل.");
    } catch (e) { setError(e instanceof Error ? e.message : "تعذر إنشاء مساحة العمل"); }
    finally { setSaving(false); }
  }

  async function createRecord(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!workspaceId) return;
    setSaving(true); setError(""); setNotice("");
    try {
      const isClient = tab === "clients";
      const payload = isClient
        ? { name, email: email || undefined, company: company || undefined }
        : { name, budget: Number(budget), clientId: clientId || undefined };
      const response = await fetch("/api/workspaces/" + encodeURIComponent(workspaceId) + "/" + tab, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload)
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "تعذر حفظ السجل");
      setName(""); setEmail(""); setCompany(""); setBudget("0"); setClientId("");
      setNotice(isClient ? "تم حفظ العميل." : "تم حفظ المشروع.");
      await loadRecords();
    } catch (e) { setError(e instanceof Error ? e.message : "تعذر حفظ السجل"); }
    finally { setSaving(false); }
  }

  async function archiveClient(id: string) {
    if (!window.confirm("هل تريد أرشفة هذا العميل؟")) return;
    setError(""); setNotice("");
    try {
      const response = await fetch("/api/workspaces/" + encodeURIComponent(workspaceId) + "/clients/" + encodeURIComponent(id), { method: "DELETE" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "تعذرت أرشفة العميل");
      setNotice("تمت أرشفة العميل."); await loadRecords();
    } catch (e) { setError(e instanceof Error ? e.message : "تعذرت أرشفة العميل"); }
  }

  if (loading) return <section className="workspace-dashboard"><p>جارٍ تحميل مساحة العمل…</p></section>;

  if (!workspaces.length) return <section className="workspace-dashboard">
    <div className="workspace-empty"><h2>أنشئ مساحة عملك الأولى</h2><p>ستكون هذه المساحة خاصة بحسابك، ويمكن إضافة إدارة العملاء والمشروعات إليها.</p>
      <form onSubmit={createWorkspace} className="workspace-inline-form">
        <label>اسم مساحة العمل<input required minLength={2} maxLength={120} value={workspaceName} onChange={e => setWorkspaceName(e.target.value)} /></label>
        <button disabled={saving}>{saving ? "جارٍ الإنشاء…" : "إنشاء مساحة العمل"}</button>
      </form>
    </div>
    {error && <p className="workspace-error">{error}</p>}
  </section>;

  return <section className="workspace-dashboard">
    <div className="workspace-toolbar">
      <label>مساحة العمل<select value={workspaceId} onChange={e => setWorkspaceId(e.target.value)}>{workspaces.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}</select></label>
      <span>{workspaces.find(w => w.id === workspaceId)?.currency ?? "USD"}</span>
    </div>
    <div className="workspace-tabs">
      <button className={tab === "clients" ? "active" : ""} onClick={() => setTab("clients")}>العملاء ({clients.length})</button>
      <button className={tab === "projects" ? "active" : ""} onClick={() => setTab("projects")}>المشروعات ({projects.length})</button>
    </div>
    <form onSubmit={createRecord} className="workspace-inline-form">
      <h3>{tab === "clients" ? "إضافة عميل" : "إنشاء مشروع"}</h3>
      <label>{tab === "clients" ? "اسم العميل" : "اسم المشروع"}<input required maxLength={180} value={name} onChange={e => setName(e.target.value)} /></label>
      {tab === "clients" ? <>
        <label>البريد الإلكتروني<input type="email" maxLength={254} value={email} onChange={e => setEmail(e.target.value)} /></label>
        <label>الشركة<input maxLength={160} value={company} onChange={e => setCompany(e.target.value)} /></label>
      </> : <>
        <label>الميزانية ({workspaces.find(w => w.id === workspaceId)?.currency ?? "USD"})<input type="number" min="0" step="0.01" value={budget} onChange={e => setBudget(e.target.value)} /></label>
        <label>العميل المرتبط<select value={clientId} onChange={e => setClientId(e.target.value)}><option value="">بدون عميل</option>{clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      </>}
      <button disabled={saving}>{saving ? "جارٍ الحفظ…" : "حفظ"}</button>
    </form>
    {error && <p className="workspace-error" role="alert">{error}</p>}
    {notice && <p className="workspace-notice" role="status">{notice}</p>}
    {tab === "clients" ? <div className="workspace-table-wrap"><table><thead><tr><th>العميل</th><th>البريد</th><th>الشركة</th><th>تاريخ الإضافة</th><th>إجراء</th></tr></thead><tbody>
      {clients.map(c => <tr key={c.id}><td>{c.name}</td><td dir="ltr">{c.email || "—"}</td><td>{c.company || "—"}</td><td>{new Date(c.createdAt).toLocaleDateString("ar")}</td><td><button className="workspace-archive" onClick={() => void archiveClient(c.id)}>أرشفة</button></td></tr>)}
      {!clients.length && <tr><td colSpan={5}>لا يوجد عملاء بعد.</td></tr>}
    </tbody></table></div> : <div className="workspace-table-wrap"><table><thead><tr><th>المشروع</th><th>العميل</th><th>الميزانية</th><th>موعد التسليم</th><th>الحالة</th></tr></thead><tbody>
      {projects.map(p => <tr key={p.id}><td>{p.name}</td><td>{p.client?.name || "—"}</td><td>{p.budget.toLocaleString("ar", { maximumFractionDigits: 2 })}</td><td>{p.dueDate ? new Date(p.dueDate).toLocaleDateString("ar") : "—"}</td><td>{p.status}</td></tr>)}
      {!projects.length && <tr><td colSpan={5}>لا توجد مشروعات بعد.</td></tr>}
    </tbody></table></div>}
  </section>;
}
