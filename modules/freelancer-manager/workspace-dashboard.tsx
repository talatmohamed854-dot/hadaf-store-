"use client";

import { useCallback, useEffect, useState } from "react";

type Workspace = { id: string; name: string; currency: string; role: string };
type Client = { id: string; name: string; email: string | null; phone: string | null; company: string | null; createdAt: string };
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
  const [editingClientId, setEditingClientId] = useState("");
  const [editClientName, setEditClientName] = useState("");
  const [editClientEmail, setEditClientEmail] = useState("");
  const [editClientPhone, setEditClientPhone] = useState("");
  const [editClientCompany, setEditClientCompany] = useState("");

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

  function startEditClient(client: Client) {
    setEditingClientId(client.id);
    setEditClientName(client.name);
    setEditClientEmail(client.email ?? "");
    setEditClientPhone(client.phone ?? "");
    setEditClientCompany(client.company ?? "");
    setError("");
    setNotice("");
  }

  async function saveClient(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!workspaceId || !editingClientId) return;
    setSaving(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/workspaces/" + encodeURIComponent(workspaceId) + "/clients/" + encodeURIComponent(editingClientId), {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editClientName,
          email: editClientEmail || null,
          phone: editClientPhone || null,
          company: editClientCompany || null
        })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "تعذر تحديث بيانات العميل");
      setEditingClientId("");
      setNotice("تم تحديث بيانات العميل.");
      await loadRecords();
    } catch (e) { setError(e instanceof Error ? e.message : "تعذر تحديث بيانات العميل"); }
    finally { setSaving(false); }
  }

  async function updateProjectStatus(projectId: string, status: string) {
    setError(""); setNotice("");
    try {
      const response = await fetch("/api/workspaces/" + encodeURIComponent(workspaceId) + "/projects/" + encodeURIComponent(projectId), {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "تعذر تحديث حالة المشروع");
      setNotice("تم تحديث حالة المشروع.");
      await loadRecords();
    } catch (e) { setError(e instanceof Error ? e.message : "تعذر تحديث حالة المشروع"); }
  }

  const projectStatusName = (status: string) => ({
    ACTIVE: "نشط",
    IN_PROGRESS: "قيد التنفيذ",
    COMPLETED: "مكتمل",
    ON_HOLD: "متوقف مؤقتاً",
    CANCELLED: "ملغي"
  } as Record<string, string>)[status] ?? status;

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
    {tab === "clients" ? <div className="workspace-table-wrap"><table><thead><tr><th>العميل</th><th>البريد</th><th>الهاتف</th><th>الشركة</th><th>تاريخ الإضافة</th><th>إجراء</th></tr></thead><tbody>
      {clients.map(c => editingClientId === c.id ? <tr key={c.id}>
        <td><input aria-label="اسم العميل" value={editClientName} onChange={e => setEditClientName(e.target.value)} /></td>
        <td><input aria-label="البريد الإلكتروني" dir="ltr" type="email" value={editClientEmail} onChange={e => setEditClientEmail(e.target.value)} /></td>
        <td><input aria-label="الهاتف" dir="ltr" value={editClientPhone} onChange={e => setEditClientPhone(e.target.value)} /></td>
        <td><input aria-label="الشركة" value={editClientCompany} onChange={e => setEditClientCompany(e.target.value)} /></td>
        <td>{new Date(c.createdAt).toLocaleDateString("ar")}</td>
        <td><div className="table-actions"><button type="button" onClick={() => void saveClient(new Event("submit") as unknown as React.FormEvent<HTMLFormElement>)} disabled={saving}>حفظ</button><button type="button" className="workspace-archive" onClick={() => setEditingClientId("")}>إلغاء</button></div></td>
      </tr> : <tr key={c.id}>
        <td>{c.name}</td><td dir="ltr">{c.email || "—"}</td><td dir="ltr">{c.phone || "—"}</td><td>{c.company || "—"}</td><td>{new Date(c.createdAt).toLocaleDateString("ar")}</td>
        <td><div className="table-actions">{workspaces.find(w => w.id === workspaceId)?.role !== "MEMBER" && <button type="button" onClick={() => startEditClient(c)}>تعديل</button>}<button type="button" className="workspace-archive" onClick={() => void archiveClient(c.id)}>أرشفة</button></div></td>
      </tr>)}
      {!clients.length && <tr><td colSpan={6}>لا يوجد عملاء بعد.</td></tr>}
    </tbody></table></div> : <div className="workspace-table-wrap"><table><thead><tr><th>المشروع</th><th>العميل</th><th>الميزانية</th><th>موعد التسليم</th><th>الحالة</th></tr></thead><tbody>
      {projects.map(p => <tr key={p.id}><td>{p.name}</td><td>{p.client?.name || "—"}</td><td>{p.budget.toLocaleString("ar", { maximumFractionDigits: 2 })}</td><td>{p.dueDate ? new Date(p.dueDate).toLocaleDateString("ar") : "—"}</td><td><select className="project-status-select" value={p.status} disabled={workspaces.find(w => w.id === workspaceId)?.role === "MEMBER"} onChange={e => void updateProjectStatus(p.id, e.target.value)}><option value="ACTIVE">نشط</option><option value="IN_PROGRESS">قيد التنفيذ</option><option value="COMPLETED">مكتمل</option><option value="ON_HOLD">متوقف مؤقتاً</option><option value="CANCELLED">ملغي</option></select></td></tr>)}
      {!projects.length && <tr><td colSpan={5}>لا توجد مشروعات بعد.</td></tr>}
    </tbody></table></div>}
  </section>;
}
