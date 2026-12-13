"use client";

import { useCallback, useEffect, useState } from "react";

type Mode = "clients" | "projects";
type Client = { id: string; name: string; email: string | null; phone: string | null; company: string | null; createdAt: string };
type Project = { id: string; name: string; description: string | null; status: string; budget: string | number; dueDate: string | null; client: { id: string; name: string } | null };

export default function WorkspaceRecordsPanel({ workspaceId, mode, currency }: { workspaceId: string; mode: Mode; currency: string }) {
  const [clients, setClients] = useState<Client[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");
  const [budget, setBudget] = useState("");
  const [clientId, setClientId] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`/api/workspaces/${encodeURIComponent(workspaceId)}/${mode}`, { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "تعذر تحميل البيانات");
      if (mode === "clients") {
        setClients(data.clients ?? []);
      } else {
        setProjects(data.projects ?? []);
        const clientResponse = await fetch(`/api/workspaces/${encodeURIComponent(workspaceId)}/clients`, { cache: "no-store" });
        const clientData = await clientResponse.json();
        if (clientResponse.ok) setClients(clientData.clients ?? []);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "حدث خطأ غير متوقع");
    } finally {
      setLoading(false);
    }
  }, [workspaceId, mode]);

  useEffect(() => { void load(); }, [load]);

  async function createRecord(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const payload = mode === "clients"
        ? { name, email: email || undefined, company: company || undefined }
        : { name, budget: budget ? Number(budget) : 0, clientId: clientId || undefined };
      const response = await fetch(`/api/workspaces/${encodeURIComponent(workspaceId)}/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "تعذر حفظ السجل");
      setName(""); setEmail(""); setCompany(""); setBudget(""); setClientId("");
      setNotice(mode === "clients" ? "تمت إضافة العميل وحفظه." : "تم إنشاء المشروع وحفظه.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "حدث خطأ غير متوقع");
    } finally {
      setSaving(false);
    }
  }

  async function archiveClient(id: string) {
    if (!window.confirm("هل تريد أرشفة هذا العميل؟")) return;
    setError(""); setNotice("");
    try {
      const response = await fetch(`/api/workspaces/${encodeURIComponent(workspaceId)}/clients/${encodeURIComponent(id)}`, { method: "DELETE" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "تعذرت أرشفة العميل");
      setNotice("تمت أرشفة العميل.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "حدث خطأ غير متوقع");
    }
  }

  return <section className="workspace-records">
    <div className="section-toolbar"><h2>{mode === "clients" ? "قائمة العملاء" : "قائمة المشروعات"} <small>{mode === "clients" ? clients.length : projects.length} سجل</small></h2></div>
    <form className="record-form" onSubmit={createRecord}>
      <h3>{mode === "clients" ? "إضافة عميل جديد" : "إنشاء مشروع جديد"}</h3>
      <div className="record-form-fields">
        <label> {mode === "clients" ? "اسم العميل *" : "اسم المشروع *"}
          <input required maxLength={180} value={name} onChange={event => setName(event.target.value)} placeholder={mode === "clients" ? "اسم العميل أو الشركة" : "اسم المشروع"} />
        </label>
        {mode === "clients" ? <>
          <label>البريد الإلكتروني<input type="email" maxLength={254} value={email} onChange={event => setEmail(event.target.value)} placeholder="name@example.com" dir="ltr" /></label>
          <label>الشركة<input maxLength={160} value={company} onChange={event => setCompany(event.target.value)} placeholder="اسم الشركة (اختياري)" /></label>
        </> : <>
          <label>الميزانية ({currency})<input type="number" min="0" step="0.01" value={budget} onChange={event => setBudget(event.target.value)} placeholder="0.00" /></label>
          <label>العميل المرتبط<select value={clientId} onChange={event => setClientId(event.target.value)}><option value="">بدون عميل حالياً</option>{clients.map(client => <option key={client.id} value={client.id}>{client.name}</option>)}</select></label>
        </>}
        <button className="primary-button" type="submit" disabled={saving || !workspaceId}>{saving ? "جارٍ الحفظ…" : mode === "clients" ? "حفظ العميل" : "حفظ المشروع"}</button>
      </div>
    </form>
    {error && <p className="record-message error" role="alert">{error}</p>}
    {notice && <p className="record-message success" role="status">{notice}</p>}
    {loading ? <div className="table-card record-empty">جارٍ تحميل البيانات…</div> : mode === "clients" ?
      <div className="table-card"><table><thead><tr><th>العميل</th><th>البريد الإلكتروني</th><th>الشركة</th><th>تاريخ الإضافة</th><th>إجراء</th></tr></thead><tbody>
        {clients.map(client => <tr key={client.id}><td><b>{client.name}</b></td><td dir="ltr">{client.email || "—"}</td><td>{client.company || "—"}</td><td>{new Date(client.createdAt).toLocaleDateString("ar")}</td><td><button className="record-action" onClick={() => void archiveClient(client.id)}>أرشفة</button></td></tr>)}
        {!clients.length && <tr><td colSpan={5}>لا يوجد عملاء بعد. أضف أول عميل من النموذج أعلاه.</td></tr>}
      </tbody></table></div> :
      <div className="table-card"><table><thead><tr><th>المشروع</th><th>العميل</th><th>الميزانية</th><th>موعد التسليم</th><th>الحالة</th></tr></thead><tbody>
        {projects.map(project => <tr key={project.id}><td><b>{project.name}</b></td><td>{project.client?.name || "—"}</td><td>{Number(project.budget).toLocaleString("ar", { maximumFractionDigits: 2 })} {currency}</td><td>{project.dueDate ? new Date(project.dueDate).toLocaleDateString("ar") : "—"}</td><td><span className="status-tag">{projectStatusLabel(project.status)}</span></td></tr>)}
        {!projects.length && <tr><td colSpan={5}>لا توجد مشروعات بعد. أنشئ أول مشروع من النموذج أعلاه.</td></tr>}
      </tbody></table></div>}
  </section>;
}

function projectStatusLabel(status: string) {
  const labels: Record<string, string> = { LEAD: "فرصة جديدة", ACTIVE: "نشط", ON_HOLD: "متوقف مؤقتاً", COMPLETED: "مكتمل", CANCELLED: "ملغي" };
  return labels[status] ?? status;
}
