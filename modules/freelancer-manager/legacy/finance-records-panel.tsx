"use client";

import { useCallback, useEffect, useState } from "react";

type Mode = "invoices" | "payments" | "expenses" | "reports";
type Client = {id:string;name:string};
type Invoice = {id:string;number:string;status:string;currency:string;total:string|number;client:{id:string;name:string};payments:{amount:string|number}[]};
type Payment = {id:string;amount:string|number;currency:string;method:string;paidAt:string;invoice:{id:string;number:string}|null};
type Expense = {id:string;title:string;category:string;amount:string|number;currency:string;status:string;spentAt:string};

export default function FinanceRecordsPanel({workspaceId,mode,defaultCurrency}:{workspaceId:string;mode:Mode;defaultCurrency:string}) {
 const [clients,setClients]=useState<Client[]>([]);
 const [invoices,setInvoices]=useState<Invoice[]>([]);
 const [payments,setPayments]=useState<Payment[]>([]);
 const [expenses,setExpenses]=useState<Expense[]>([]);
 const [reports,setReports]=useState<{currency:string;revenue:number;receivables:number;expenses:number;netCash:number;overdueCount:number;invoiceCount:number}[]>([]);
 const [loading,setLoading]=useState(true),[saving,setSaving]=useState(false);
 const [error,setError]=useState(""),[notice,setNotice]=useState("");
 const [clientId,setClientId]=useState(""),[invoiceId,setInvoiceId]=useState("");
 const [name,setName]=useState(""),[amount,setAmount]=useState(""),[tax,setTax]=useState("0"),[currency,setCurrency]=useState(defaultCurrency),[category,setCategory]=useState("تشغيل"),[method,setMethod]=useState("BANK_TRANSFER"),[dueDate,setDueDate]=useState("");

 const load=useCallback(async()=>{
  setLoading(true);setError("");
  try{
   const endpoint=mode==="reports"?"reports":mode;
   const response=await fetch(`/api/workspaces/${encodeURIComponent(workspaceId)}/${endpoint}`,{cache:"no-store"});
   const data=await response.json();if(!response.ok)throw new Error(data.error||"تعذر تحميل البيانات");
   if(mode==="invoices")setInvoices(data.invoices??[]);
   if(mode==="payments")setPayments(data.payments??[]);
   if(mode==="expenses")setExpenses(data.expenses??[]);
   if(mode==="reports")setReports(data.reports??[]);
   if(mode==="invoices"||mode==="payments"){
    const cr=await fetch(`/api/workspaces/${encodeURIComponent(workspaceId)}/clients`,{cache:"no-store"});
    const cd=await cr.json();if(cr.ok)setClients(cd.clients??[]);
   }
   if(mode==="payments"){
    const ir=await fetch(`/api/workspaces/${encodeURIComponent(workspaceId)}/invoices`,{cache:"no-store"});
    const idata=await ir.json();if(ir.ok)setInvoices(idata.invoices??[]);
   }
  }catch(e){setError(e instanceof Error?e.message:"حدث خطأ غير متوقع");}
  finally{setLoading(false);}
 },[workspaceId,mode]);
 useEffect(()=>{void load();},[load]);
 useEffect(()=>{setCurrency(defaultCurrency);},[defaultCurrency]);

 async function submit(event:React.FormEvent<HTMLFormElement>){
  event.preventDefault();setSaving(true);setError("");setNotice("");
  try{
   const endpoint=mode;let payload:Record<string,unknown>={};
   if(mode==="invoices"){
    if(!clientId)throw new Error("اختر العميل أولاً");
    payload={clientId,number:`INV-${Date.now()}`,subtotal:Number(amount),tax:Number(tax),currency,status:"SENT",dueDate:dueDate||undefined};
   }else if(mode==="payments"){
    payload={invoiceId:invoiceId||undefined,amount:Number(amount),currency,method};
   }else if(mode==="expenses"){
    payload={title:name,category,amount:Number(amount),currency,status:"PAID"};
   }else return;
   const response=await fetch(`/api/workspaces/${encodeURIComponent(workspaceId)}/${endpoint}`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
   const data=await response.json();if(!response.ok)throw new Error(data.error||"تعذر الحفظ");
   setName("");setAmount("");setTax("0");setDueDate("");setInvoiceId("");setClientId("");
   setNotice("تم الحفظ بنجاح في مساحة العمل.");await load();
  }catch(e){setError(e instanceof Error?e.message:"حدث خطأ غير متوقع");}
  finally{setSaving(false);}
 }
 const title=mode==="invoices"?"الفواتير":mode==="payments"?"المدفوعات":mode==="expenses"?"المصروفات":"التقارير المالية";
 const money=(v:string|number,c:string)=>`${Number(v).toLocaleString("ar",{maximumFractionDigits:2})} ${c}`;
 return <section className="workspace-records">
  <div className="section-toolbar"><h2>{title} <small>{mode==="invoices"?invoices.length:mode==="payments"?payments.length:mode==="expenses"?expenses.length:reports.length+" عملات"}</small></h2></div>
  {mode!=="reports"&&<form className="record-form" onSubmit={submit}>
   <h3>{mode==="invoices"?"إنشاء فاتورة":mode==="payments"?"تسجيل دفعة": "تسجيل مصروف"}</h3>
   <div className="record-form-fields">
    {mode==="invoices"&&<label>العميل *<select required value={clientId} onChange={e=>setClientId(e.target.value)}><option value="">اختر العميل</option>{clients.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>}
    {mode==="payments"&&<label>الفاتورة (اختياري)<select value={invoiceId} onChange={e=>setInvoiceId(e.target.value)}><option value="">دفعة غير مرتبطة بفاتورة</option>{invoices.filter(i=>["SENT","PARTIAL","OVERDUE"].includes(i.status)).map(i=><option key={i.id} value={i.id}>{i.number} — {i.client.name}</option>)}</select></label>}
    {mode==="expenses"&&<><label>الوصف *<input required maxLength={180} value={name} onChange={e=>setName(e.target.value)} placeholder="وصف المصروف"/></label><label>التصنيف *<input required maxLength={100} value={category} onChange={e=>setCategory(e.target.value)}/></label></>}
    <label>{mode==="invoices"?"المبلغ قبل الضريبة *":"المبلغ *"}<input required type="number" min="0.01" step="0.01" value={amount} onChange={e=>setAmount(e.target.value)} placeholder="0.00"/></label>
    {mode==="invoices"&&<label>الضريبة<input type="number" min="0" step="0.01" value={tax} onChange={e=>setTax(e.target.value)}/></label>}
    <label>العملة<select value={currency} onChange={e=>setCurrency(e.target.value)}>{["USD","EUR","GBP","SAR","AED","SDG","EGP"].map(c=><option key={c}>{c}</option>)}</select></label>
    {mode==="payments"&&<label>طريقة الدفع<select value={method} onChange={e=>setMethod(e.target.value)}><option value="BANK_TRANSFER">تحويل بنكي</option><option value="CASH">نقداً</option><option value="CARD">بطاقة</option><option value="OTHER">أخرى</option></select></label>}
    {mode==="invoices"&&<label>تاريخ الاستحقاق<input type="date" value={dueDate} onChange={e=>setDueDate(e.target.value)}/></label>}
    <button className="primary-button" type="submit" disabled={saving}>{saving?"جارٍ الحفظ…":"حفظ"}</button>
   </div>
  </form>}
  {error&&<p className="record-message error" role="alert">{error}</p>}{notice&&<p className="record-message success" role="status">{notice}</p>}
  {loading?<div className="table-card record-empty">جارٍ تحميل البيانات…</div>:mode==="invoices"?<div className="table-card"><table><thead><tr><th>رقم الفاتورة</th><th>العميل</th><th>الإجمالي</th><th>المحصل</th><th>الحالة</th></tr></thead><tbody>{invoices.map(i=><tr key={i.id}><td><b>{i.number}</b></td><td>{i.client.name}</td><td>{money(i.total,i.currency)}</td><td>{money(i.payments.reduce((s,p)=>s+Number(p.amount),0),i.currency)}</td><td><span className="status-tag">{invoiceStatus(i.status)}</span></td></tr>)}{!invoices.length&&<tr><td colSpan={5}>لا توجد فواتير بعد.</td></tr>}</tbody></table></div>
  :mode==="payments"?<div className="table-card"><table><thead><tr><th>التاريخ</th><th>القيمة</th><th>الطريقة</th><th>الفاتورة</th></tr></thead><tbody>{payments.map(p=><tr key={p.id}><td>{new Date(p.paidAt).toLocaleDateString("ar")}</td><td>{money(p.amount,p.currency)}</td><td>{paymentMethodLabel(p.method)}</td><td>{p.invoice?.number||"دفعة مستقلة"}</td></tr>)}{!payments.length&&<tr><td colSpan={4}>لا توجد دفعات مسجلة بعد.</td></tr>}</tbody></table></div>
  :mode==="expenses"?<div className="table-card"><table><thead><tr><th>الوصف</th><th>التصنيف</th><th>التاريخ</th><th>القيمة</th><th>الحالة</th></tr></thead><tbody>{expenses.map(e=><tr key={e.id}><td><b>{e.title}</b></td><td>{e.category}</td><td>{new Date(e.spentAt).toLocaleDateString("ar")}</td><td>{money(e.amount,e.currency)}</td><td>{e.status==="PAID"?"مدفوع":"معلق"}</td></tr>)}{!expenses.length&&<tr><td colSpan={5}>لا توجد مصروفات مسجلة بعد.</td></tr>}</tbody></table></div>
  :<div className="report-grid">{reports.map(r=><article className="metric-card" key={r.currency}><span>ملخص بعملة {r.currency}</span><strong>{money(r.netCash,r.currency)}</strong><small>صافي التدفق النقدي</small><p>الإيرادات: {money(r.revenue,r.currency)}</p><p>المستحقات: {money(r.receivables,r.currency)}</p><p>المصروفات: {money(r.expenses,r.currency)}</p><p>الفواتير المتأخرة: {r.overdueCount}</p></article>)}{!reports.length&&<div className="panel info-panel">لا توجد بيانات مالية كافية لإعداد التقارير بعد.</div>}</div>}
 </section>;
}
function invoiceStatus(s:string){return ({DRAFT:"مسودة",SENT:"مرسلة",PARTIAL:"مدفوعة جزئياً",PAID:"مدفوعة",OVERDUE:"متأخرة",CANCELLED:"ملغاة"} as Record<string,string>)[s]??s;}
function paymentMethodLabel(s:string){return ({CASH:"نقداً",BANK_TRANSFER:"تحويل بنكي",CARD:"بطاقة",OTHER:"أخرى"} as Record<string,string>)[s]??s;}
