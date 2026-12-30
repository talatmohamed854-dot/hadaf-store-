"use client";

import { useCallback, useEffect, useState } from "react";

type Workspace = { id: string; name: string; currency: string; role: string };
type Client = { id: string; name: string };
type Invoice = { id: string; number: string; status: string; currency: string; total: number; client: Client; payments: { amount: number }[]; dueDate: string | null };
type Payment = { id: string; amount: number; currency: string; method: string; paidAt: string; invoice: { id: string; number: string } | null };
type Expense = { id: string; title: string; category: string; amount: number; currency: string; status: string; spentAt: string };
type Report = { currency: string; revenue: number; receivables: number; expenses: number; netCash: number; overdueCount: number; invoiceCount: number };
type Mode = "invoices" | "payments" | "expenses" | "reports";

const currencies = ["USD", "EUR", "GBP", "SAR", "AED", "SDG", "EGP"];
const money = (value: number, currency: string) => value.toLocaleString("ar", { maximumFractionDigits: 2 }) + " " + currency;
const invoiceLabel = (status: string) => ({ SENT: "مرسلة", PARTIAL: "مدفوعة جزئياً", PAID: "مدفوعة", OVERDUE: "متأخرة", CANCELLED: "ملغاة", DRAFT: "مسودة" } as Record<string, string>)[status] ?? status;
const methodLabel = (method: string) => ({ BANK_TRANSFER: "تحويل بنكي", CASH: "نقداً", CARD: "بطاقة", OTHER: "أخرى" } as Record<string, string>)[method] ?? method;

export default function FinanceDashboard() {
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [workspaceId, setWorkspaceId] = useState("");
  const [mode, setMode] = useState<Mode>("invoices");
  const [clients, setClients] = useState<Client[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [reports, setReports] = useState<Report[]>([]);
  const [clientId, setClientId] = useState("");
  const [invoiceId, setInvoiceId] = useState("");
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [tax, setTax] = useState("0");
  const [currency, setCurrency] = useState("USD");
  const [category, setCategory] = useState("تشغيل");
  const [method, setMethod] = useState("BANK_TRANSFER");
  const [dueDate, setDueDate] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [editingExpenseId, setEditingExpenseId] = useState("");
  const [editExpenseTitle, setEditExpenseTitle] = useState("");
  const [editExpenseCategory, setEditExpenseCategory] = useState("");
  const [editExpenseAmount, setEditExpenseAmount] = useState("");
  const [editExpenseStatus, setEditExpenseStatus] = useState<"PAID" | "PENDING">("PAID");

  const loadWorkspaces = useCallback(async () => {
    try {
      const response = await fetch("/api/workspaces", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "تعذر تحميل مساحات العمل");
      const list: Workspace[] = data.workspaces ?? [];
      setWorkspaces(list);
      setWorkspaceId(current => list.some(w => w.id === current) ? current : list[0]?.id ?? "");
      if (!list.some(w => w.id === workspaceId) && list[0]) setCurrency(list[0].currency);
    } catch (e) { setError(e instanceof Error ? e.message : "تعذر تحميل البيانات"); }
    finally { setLoading(false); }
  }, [workspaceId]);

  const load = useCallback(async () => {
    if (!workspaceId) return;
    setLoading(true); setError("");
    try {
      const endpoint = mode === "reports" ? "reports" : mode;
      const response = await fetch("/api/workspaces/" + encodeURIComponent(workspaceId) + "/" + endpoint, { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "تعذر تحميل السجلات");
      if (mode === "invoices") setInvoices(data.invoices ?? []);
      if (mode === "payments") setPayments(data.payments ?? []);
      if (mode === "expenses") setExpenses(data.expenses ?? []);
      if (mode === "reports") setReports(data.reports ?? []);
      if (mode === "invoices" || mode === "payments") {
        const [cr, ir] = await Promise.all([
          fetch("/api/workspaces/" + encodeURIComponent(workspaceId) + "/clients", { cache: "no-store" }),
          fetch("/api/workspaces/" + encodeURIComponent(workspaceId) + "/invoices", { cache: "no-store" })
        ]);
        const [cd, id] = await Promise.all([cr.json(), ir.json()]);
        if (cr.ok) setClients(cd.clients ?? []);
        if (ir.ok) setInvoices(id.invoices ?? []);
      }
    } catch (e) { setError(e instanceof Error ? e.message : "تعذر تحميل السجلات"); }
    finally { setLoading(false); }
  }, [workspaceId, mode]);

  useEffect(() => { void loadWorkspaces(); }, [loadWorkspaces]);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => { const current = workspaces.find(w => w.id === workspaceId); if (current) setCurrency(current.currency); }, [workspaceId, workspaces]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!workspaceId) return;
    setSaving(true); setError(""); setNotice("");
    try {
      let payload: Record<string, unknown>;
      if (mode === "invoices") {
        if (!clientId) throw new Error("اختر العميل أولاً.");
        payload = { clientId, number: "INV-" + Date.now(), subtotal: Number(amount), tax: Number(tax), currency, dueDate: dueDate || undefined };
      } else if (mode === "payments") {
        payload = { invoiceId: invoiceId || undefined, amount: Number(amount), currency, method };
      } else if (mode === "expenses") {
        payload = { title: name, category, amount: Number(amount), currency, status: "PAID" };
      } else return;
      const response = await fetch("/api/workspaces/" + encodeURIComponent(workspaceId) + "/" + mode, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload)
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "تعذر حفظ السجل");
      setName(""); setAmount(""); setTax("0"); setDueDate(""); setInvoiceId(""); setClientId("");
      setNotice("تم حفظ السجل بنجاح."); await load();
    } catch (e) { setError(e instanceof Error ? e.message : "تعذر حفظ السجل"); }
    finally { setSaving(false); }
  }

  function startEditExpense(expense: Expense) {
    setEditingExpenseId(expense.id);
    setEditExpenseTitle(expense.title);
    setEditExpenseCategory(expense.category);
    setEditExpenseAmount(String(expense.amount));
    setEditExpenseStatus(expense.status === "PENDING" ? "PENDING" : "PAID");
  }

  async function saveExpense() {
    if (!workspaceId || !editingExpenseId) return;
    setSaving(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/workspaces/" + encodeURIComponent(workspaceId) + "/expenses/" + encodeURIComponent(editingExpenseId), {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: editExpenseTitle,
          category: editExpenseCategory,
          amount: Number(editExpenseAmount),
          status: editExpenseStatus
        })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "تعذر تعديل المصروف");
      setEditingExpenseId("");
      setNotice("تم تحديث المصروف.");
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : "تعذر تعديل المصروف"); }
    finally { setSaving(false); }
  }

  async function cancelInvoice(invoice: Invoice) {
    if (!window.confirm("هل تريد إلغاء الفاتورة " + invoice.number + "؟ لا يمكن إلغاء فاتورة لها دفعات مسجلة.")) return;
    setError(""); setNotice("");
    try {
      const response = await fetch("/api/workspaces/" + encodeURIComponent(workspaceId) + "/invoices", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: invoice.id, status: "CANCELLED" })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "تعذر إلغاء الفاتورة");
      setNotice("تم إلغاء الفاتورة.");
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : "تعذر إلغاء الفاتورة"); }
  }

  function exportCsv() {
    const escape = (value: unknown) => '"' + String(value ?? "").replace(/"/g, '""') + '"';
    let rows: unknown[][] = [];
    if (mode === "invoices") rows = [
      ["رقم الفاتورة", "العميل", "الإجمالي", "العملة", "المحصّل", "المتبقي", "الحالة"],
      ...invoices.map(i => {
        const paid = i.payments.reduce((sum, p) => sum + p.amount, 0);
        return [i.number, i.client.name, i.total, i.currency, paid, Math.max(0, i.total - paid), invoiceLabel(i.status)];
      })
    ];
    if (mode === "payments") rows = [
      ["التاريخ", "المبلغ", "العملة", "الطريقة", "الفاتورة"],
      ...payments.map(p => [new Date(p.paidAt).toLocaleDateString("ar"), p.amount, p.currency, methodLabel(p.method), p.invoice?.number || "دفعة مستقلة"])
    ];
    if (mode === "expenses") rows = [
      ["الوصف", "التصنيف", "التاريخ", "المبلغ", "العملة", "الحالة"],
      ...expenses.map(e => [e.title, e.category, new Date(e.spentAt).toLocaleDateString("ar"), e.amount, e.currency, e.status === "PAID" ? "مسدد" : "معلق"])
    ];
    if (mode === "reports") rows = [
      ["العملة", "الإيرادات", "المستحقات", "المصروفات", "صافي التدفق", "فواتير متأخرة"],
      ...reports.map(r => [r.currency, r.revenue, r.receivables, r.expenses, r.netCash, r.overdueCount])
    ];
    const csv = "\\uFEFF" + rows.map(row => row.map(escape).join(",")).join("\\r\\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "hadaf-" + mode + "-" + new Date().toISOString().slice(0, 10) + ".csv";
    anchor.click();
    URL.revokeObjectURL(url);
  }

  const title = ({ invoices: "الفواتير", payments: "المدفوعات", expenses: "المصروفات", reports: "التقارير المالية" } as Record<Mode, string>)[mode];

  return <section className="finance-dashboard" dir="rtl">
    <div className="finance-heading"><div><span>HADAF FINANCE</span><h2>الإدارة المالية</h2><p>سجّل الفواتير والمدفوعات والمصروفات وتابع ملخص أعمالك.</p></div>
      <label>مساحة العمل<select value={workspaceId} onChange={e => setWorkspaceId(e.target.value)}>{workspaces.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}</select></label>
    </div>
    <div className="finance-tabs"><button type="button" className="finance-export" onClick={exportCsv}>تصدير CSV</button>
      {(["invoices", "payments", "expenses", "reports"] as Mode[]).map(key => <button type="button" key={key} className={mode === key ? "active" : ""} onClick={() => setMode(key)}>{({ invoices: "الفواتير", payments: "المدفوعات", expenses: "المصروفات", reports: "التقارير" } as Record<Mode, string>)[key]}</button>)}
    </div>
    {mode !== "reports" && <form className="finance-form" onSubmit={submit}>
      <h3>{title === "الفواتير" ? "إنشاء فاتورة جديدة" : title === "المدفوعات" ? "تسجيل دفعة" : "تسجيل مصروف"}</h3>
      <div className="finance-fields">
        {mode === "invoices" && <label>العميل<select required value={clientId} onChange={e => setClientId(e.target.value)}><option value="">اختر العميل</option>{clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>}
        {mode === "payments" && <label>الفاتورة المرتبطة (اختياري)<select value={invoiceId} onChange={e => setInvoiceId(e.target.value)}><option value="">دفعة مستقلة</option>{invoices.filter(i => ["SENT", "PARTIAL", "OVERDUE"].includes(i.status)).map(i => <option key={i.id} value={i.id}>{i.number} — {i.client.name} — {money(Math.max(0, i.total - i.payments.reduce((s,p) => s + p.amount, 0)), i.currency)}</option>)}</select></label>}
        {mode === "expenses" && <><label>وصف المصروف<input required maxLength={180} value={name} onChange={e => setName(e.target.value)} placeholder="مثال: اشتراك أداة عمل"/></label><label>التصنيف<input required maxLength={100} value={category} onChange={e => setCategory(e.target.value)}/></label></>}
        <label>{mode === "invoices" ? "المبلغ قبل الضريبة" : "المبلغ"}<input required type="number" min="0.01" step="0.01" value={amount} onChange={e => setAmount(e.target.value)}/></label>
        {mode === "invoices" && <label>الضريبة<input type="number" min="0" step="0.01" value={tax} onChange={e => setTax(e.target.value)}/></label>}
        <label>العملة<select value={currency} onChange={e => setCurrency(e.target.value)}>{currencies.map(c => <option key={c}>{c}</option>)}</select></label>
        {mode === "payments" && <label>طريقة التسجيل<select value={method} onChange={e => setMethod(e.target.value)}><option value="BANK_TRANSFER">تحويل بنكي</option><option value="CASH">نقداً</option><option value="CARD">بطاقة</option><option value="OTHER">أخرى</option></select></label>}
        {mode === "invoices" && <label>تاريخ الاستحقاق<input type="date" value={dueDate} onChange={e => setDueDate(e.target.value)}/></label>}
        <button disabled={saving || !workspaceId}>{saving ? "جارٍ الحفظ…" : "حفظ السجل"}</button>
      </div>
    </form>}
    {error && <p className="finance-error" role="alert">{error}</p>}
    {notice && <p className="finance-notice" role="status">{notice}</p>}
    {loading ? <p className="finance-empty">جارٍ تحميل البيانات…</p> : !workspaceId ? <p className="finance-empty">أنشئ مساحة عمل أولاً لإدارة سجلاتك المالية.</p> :
      mode === "invoices" ? <div className="finance-table-wrap"><table><thead><tr><th>رقم الفاتورة</th><th>العميل</th><th>الإجمالي</th><th>المحصّل</th><th>المتبقي</th><th>الحالة</th><th>إجراء</th></tr></thead><tbody>{invoices.map(i => { const paid = i.payments.reduce((sum,p) => sum + p.amount, 0); const remaining = Math.max(0,i.total-paid); return <tr key={i.id}><td>{i.number}</td><td>{i.client.name}</td><td>{money(i.total,i.currency)}</td><td>{money(paid,i.currency)}</td><td>{money(remaining,i.currency)}</td><td>{invoiceLabel(i.status)}</td><td>{i.status !== "CANCELLED" && remaining > 0 && paid === 0 && workspaces.find(w => w.id === workspaceId)?.role !== "MEMBER" ? <button type="button" className="finance-row-action danger" onClick={() => void cancelInvoice(i)}>إلغاء</button> : "—"}</td></tr>; })}{!invoices.length && <tr><td colSpan={7}>لا توجد فواتير مسجلة.</td></tr>}</tbody></table></div> :
      mode === "payments" ? <div className="finance-table-wrap"><table><thead><tr><th>التاريخ</th><th>المبلغ</th><th>الطريقة</th><th>الفاتورة</th></tr></thead><tbody>{payments.map(p => <tr key={p.id}><td>{new Date(p.paidAt).toLocaleDateString("ar")}</td><td>{money(p.amount,p.currency)}</td><td>{methodLabel(p.method)}</td><td>{p.invoice?.number || "دفعة مستقلة"}</td></tr>)}{!payments.length && <tr><td colSpan={4}>لا توجد دفعات مسجلة.</td></tr>}</tbody></table></div> :
      mode === "expenses" ? <div className="finance-table-wrap"><table><thead><tr><th>الوصف</th><th>التصنيف</th><th>التاريخ</th><th>المبلغ</th><th>الحالة</th><th>إجراء</th></tr></thead><tbody>{expenses.map(e => editingExpenseId === e.id ? <tr key={e.id}><td><input value={editExpenseTitle} onChange={event => setEditExpenseTitle(event.target.value)} aria-label="وصف المصروف"/></td><td><input value={editExpenseCategory} onChange={event => setEditExpenseCategory(event.target.value)} aria-label="تصنيف المصروف"/></td><td>{new Date(e.spentAt).toLocaleDateString("ar")}</td><td><input type="number" min="0.01" step="0.01" value={editExpenseAmount} onChange={event => setEditExpenseAmount(event.target.value)} aria-label="المبلغ"/></td><td><select value={editExpenseStatus} onChange={event => setEditExpenseStatus(event.target.value as "PAID" | "PENDING")}><option value="PAID">مسدد</option><option value="PENDING">معلق</option></select></td><td><div className="table-actions"><button type="button" disabled={saving} onClick={() => void saveExpense()}>حفظ</button><button type="button" className="finance-row-action" onClick={() => setEditingExpenseId("")}>إلغاء</button></div></td></tr> : <tr key={e.id}><td>{e.title}</td><td>{e.category}</td><td>{new Date(e.spentAt).toLocaleDateString("ar")}</td><td>{money(e.amount,e.currency)}</td><td>{e.status === "PAID" ? "مسدد" : "معلق"}</td><td>{workspaces.find(w => w.id === workspaceId)?.role !== "MEMBER" ? <button type="button" className="finance-row-action" onClick={() => startEditExpense(e)}>تعديل</button> : "—"}</td></tr>)}{!expenses.length && <tr><td colSpan={6}>لا توجد مصروفات مسجلة.</td></tr>}</tbody></table></div> :
      <div className="finance-report-grid">{reports.map(r => <article key={r.currency}><span>العملة: {r.currency}</span><strong>{money(r.netCash,r.currency)}</strong><small>صافي التدفق النقدي المسجل</small><p>الإيرادات المسجلة: {money(r.revenue,r.currency)}</p><p>المبالغ المستحقة: {money(r.receivables,r.currency)}</p><p>المصروفات المسددة: {money(r.expenses,r.currency)}</p><p>الفواتير المتأخرة: {r.overdueCount} من {r.invoiceCount}</p></article>)}{!reports.length && <p className="finance-empty">لا توجد بيانات مالية كافية لإعداد التقارير.</p>}</div>}
    <p className="finance-disclaimer">هذه السجلات للتوثيق والمتابعة فقط. لا تنفّذ الصفحة أي تحويلات أو عمليات تحصيل أو دفع، ولا تحول بين العملات.</p>
  </section>;
}
