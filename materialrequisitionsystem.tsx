import React, { useState, useMemo, useRef, useEffect } from "react";
import {
  Package, ClipboardList, CheckCircle2, XCircle, Warehouse, BarChart3, Home,
  Search, Plus, Minus, Trash2, Upload, FileText, Printer, LogOut, ShieldCheck,
  User, ChevronRight, AlertTriangle, Settings, X, ClipboardCheck, Boxes,
  TrendingUp, Users, CalendarDays, Lock, ArrowLeft, PackageCheck, PackageX,
  ListChecks, Filter, Building2
} from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell
} from "recharts";

/* ============================== CONSTANTS ============================== */
const SCHOOL_NAME = "โรงเรียนราชประชานุเคราะห์ 54 จังหวัดอำนาจเจริญ";
const APPROVER_PASSWORD = "RPK54";
const ADMIN_PASSWORD = "RPK54";

/* ============================== GOOGLE SHEETS CONNECTION ==============================
   หลังจาก Deploy Google Apps Script เป็น Web App แล้ว ให้นำ URL ที่ได้มาแทนที่ค่าด้านล่างนี้
   เช่น "https://script.google.com/macros/s/AKfycbxxxxxxxxxxxxxxxxxxxx/exec"
   ถ้ายังไม่ได้ตั้งค่า ระบบจะทำงานด้วยข้อมูลตัวอย่างในเครื่อง (โหมดทดลอง) โดยอัตโนมัติ
=========================================================================================== */
const GAS_URL = "https://script.google.com/macros/s/AKfycbx7pMdFlZqb2bhXiBnlBMT1cXX0xe9Uw_AITEjb-mQtxxfBrdm3lECGzrzrzpkSJGI/exec";
const IS_CONNECTED = /^https:\/\/script\.google\.com\//.test(GAS_URL);

async function apiGet() {
  const res = await fetch(`${GAS_URL}?action=getData`);
  const json = await res.json();
  if (!json.ok) throw new Error(json.error || "โหลดข้อมูลไม่สำเร็จ");
  return json.data;
}

async function apiPost(action, payload) {
  const res = await fetch(GAS_URL, {
    method: "POST",
    // ใช้ text/plain เพื่อหลีกเลี่ยงปัญหา CORS preflight กับ Google Apps Script
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({ action, payload }),
  });
  const json = await res.json();
  if (!json.ok) throw new Error(json.error || "บันทึกข้อมูลไม่สำเร็จ");
  return json.data;
}

const STATUS = {
  PENDING: "pending",     // รออนุมัติ
  APPROVED: "approved",   // อนุมัติแล้ว รอจ่าย
  REJECTED: "rejected",   // ไม่อนุมัติ
  COMPLETED: "completed", // จ่ายวัสดุแล้ว
};

const STATUS_META = {
  [STATUS.PENDING]:   { label: "รออนุมัติ",     badge: "bg-amber-100 text-amber-800 border-amber-200" },
  [STATUS.APPROVED]:  { label: "รอจ่ายวัสดุ",   badge: "bg-blue-100 text-blue-800 border-blue-200" },
  [STATUS.REJECTED]:  { label: "ไม่อนุมัติ",     badge: "bg-rose-100 text-rose-800 border-rose-200" },
  [STATUS.COMPLETED]: { label: "จ่ายวัสดุแล้ว",  badge: "bg-emerald-100 text-emerald-800 border-emerald-200" },
};

const CATEGORIES = [
  "งานไฟฟ้า",
  "งานประปา",
  "งานสี",
  "งานซ่อมแซมทั่วไป",
];

const THAI_MONTHS = [
  "มกราคม","กุมภาพันธ์","มีนาคม","เมษายน","พฤษภาคม","มิถุนายน",
  "กรกฎาคม","สิงหาคม","กันยายน","ตุลาคม","พฤศจิกายน","ธันวาคม"
];

const REQUESTER_NAMES = ["สมชาย ใจดี", "ประยุทธ์ แสงทอง", "วิเชียร ศรีสุข", "บุญมี ทองคำ"];
const LOCATIONS = ["อาคารเรียน 1", "อาคารเรียน 2", "โรงอาหาร", "หอประชุม", "ห้องน้ำนักเรียนชาย", "สนามกีฬา", "ห้องพยาบาล", "อาคารหอพัก"];
const REASONS = ["ซ่อมแซมอุปกรณ์ชำรุด", "ทำความสะอาดประจำสัปดาห์", "เตรียมงานกิจกรรมโรงเรียน", "เปลี่ยนอุปกรณ์ที่หมดอายุ", "ใช้งานประจำวัน"];

/* ============================== MOCK DATA ============================== */
function initialMaterials() {
  return [
    // งานไฟฟ้า
    { id: "m1",  code: "ELE-001", name: "หลอดไฟ LED 18W",          category: CATEGORIES[0], unit: "หลอด",   stock: 25, minStock: 10 },
    { id: "m2",  code: "ELE-002", name: "สายไฟ VCT 2x1.5",         category: CATEGORIES[0], unit: "เมตร",   stock: 100,minStock: 30 },
    { id: "m3",  code: "ELE-003", name: "เบรกเกอร์ 16A",           category: CATEGORIES[0], unit: "ตัว",    stock: 6,  minStock: 3 },
    { id: "m4",  code: "ELE-004", name: "เทปพันสายไฟ",             category: CATEGORIES[0], unit: "ม้วน",   stock: 20, minStock: 10 },
    // งานประปา
    { id: "m5",  code: "PLB-001", name: "ข้อต่อ PVC 1/2 นิ้ว",     category: CATEGORIES[1], unit: "ตัว",    stock: 30, minStock: 10 },
    { id: "m6",  code: "PLB-002", name: "เทปพันเกลียว",            category: CATEGORIES[1], unit: "ม้วน",   stock: 25, minStock: 10 },
    { id: "m7",  code: "PLB-003", name: "สายฉีดชำระ",              category: CATEGORIES[1], unit: "เส้น",   stock: 5,  minStock: 3 },
    // งานสี
    { id: "m8",  code: "PNT-001", name: "สีทาอาคาร (สีขาว)",       category: CATEGORIES[2], unit: "แกลลอน", stock: 4,  minStock: 3 },
    { id: "m9",  code: "PNT-002", name: "แปรงทาสี",                category: CATEGORIES[2], unit: "ด้าม",   stock: 15, minStock: 5 },
    { id: "m10", code: "PNT-003", name: "ลูกกลิ้งทาสี",            category: CATEGORIES[2], unit: "ชุด",    stock: 10, minStock: 5 },
    { id: "m11", code: "PNT-004", name: "ทินเนอร์ผสมสี",           category: CATEGORIES[2], unit: "แกลลอน", stock: 6,  minStock: 3 },
    // งานซ่อมแซมทั่วไป
    { id: "m12", code: "GEN-001", name: "น้ำยาล้างห้องน้ำ",        category: CATEGORIES[3], unit: "ขวด",    stock: 40, minStock: 10 },
    { id: "m13", code: "GEN-002", name: "ไม้ถูพื้น",               category: CATEGORIES[3], unit: "ด้าม",   stock: 15, minStock: 5 },
    { id: "m14", code: "GEN-003", name: "ถุงขยะดำ 30x40",          category: CATEGORIES[3], unit: "แพ็ค",   stock: 60, minStock: 20 },
    { id: "m15", code: "GEN-004", name: "น้ำยาถูพื้น",             category: CATEGORIES[3], unit: "แกลลอน", stock: 8,  minStock: 5 },
    { id: "m16", code: "GEN-005", name: "ไม้กวาดทางมะพร้าว",       category: CATEGORIES[3], unit: "ด้าม",   stock: 12, minStock: 5 },
    { id: "m17", code: "GEN-006", name: "น็อตสกรู เบอร์ 8",        category: CATEGORIES[3], unit: "กล่อง",  stock: 10, minStock: 5 },
    { id: "m18", code: "GEN-007", name: "กาวตราช้าง",              category: CATEGORIES[3], unit: "หลอด",   stock: 12, minStock: 5 },
    { id: "m19", code: "GEN-008", name: "กระดาษ A4 80 แกรม",       category: CATEGORIES[3], unit: "รีม",    stock: 50, minStock: 15 },
    { id: "m20", code: "GEN-009", name: "ปากกาลูกลื่น",            category: CATEGORIES[3], unit: "ด้าม",   stock: 80, minStock: 20 },
    { id: "m21", code: "GEN-010", name: "คลิปหนีบกระดาษ",          category: CATEGORIES[3], unit: "กล่อง",  stock: 15, minStock: 5 },
  ];
}

function seededRandom(seed) {
  let s = seed;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

function generateMockRequests(materials) {
  const rand = seededRandom(42);
  const requests = [];
  const now = new Date();
  let counter = 1;

  for (let daysAgo = 29; daysAgo >= 0; daysAgo--) {
    const numToday = Math.floor(rand() * 3); // 0-2 per day
    for (let n = 0; n < numToday; n++) {
      const d = new Date(now);
      d.setDate(d.getDate() - daysAgo);
      d.setHours(8 + Math.floor(rand() * 8), Math.floor(rand() * 60), 0, 0);

      const itemCount = 1 + Math.floor(rand() * 3);
      const shuffled = [...materials].sort(() => rand() - 0.5);
      const items = shuffled.slice(0, itemCount).map((m) => ({
        materialId: m.id,
        qty: 1 + Math.floor(rand() * 4),
      }));

      const roll = rand();
      let status = STATUS.COMPLETED;
      if (daysAgo === 0) {
        status = roll < 0.5 ? STATUS.PENDING : roll < 0.8 ? STATUS.APPROVED : STATUS.COMPLETED;
      } else if (daysAgo <= 2) {
        status = roll < 0.15 ? STATUS.PENDING : roll < 0.35 ? STATUS.APPROVED : roll < 0.45 ? STATUS.REJECTED : STATUS.COMPLETED;
      } else {
        status = roll < 0.08 ? STATUS.REJECTED : STATUS.COMPLETED;
      }

      const req = {
        id: `REQ-${String(counter).padStart(4, "0")}`,
        requester: REQUESTER_NAMES[Math.floor(rand() * REQUESTER_NAMES.length)],
        location: LOCATIONS[Math.floor(rand() * LOCATIONS.length)],
        reason: REASONS[Math.floor(rand() * REASONS.length)],
        items,
        status,
        createdAt: d.toISOString(),
        approvedBy: status !== STATUS.PENDING ? "ผอ.สมหญิง รักเรียน" : null,
        approvedAt: status !== STATUS.PENDING ? new Date(d.getTime() + 3600000).toISOString() : null,
        completedAt: status === STATUS.COMPLETED ? new Date(d.getTime() + 7200000).toISOString() : null,
        rejectReason: status === STATUS.REJECTED ? "วัสดุประเภทนี้ไม่เพียงพอในช่วงนี้" : null,
      };
      requests.push(req);
      counter++;
    }
  }
  return requests.reverse();
}

/* ============================== HELPERS ============================== */
function formatDateThai(iso, withTime = true) {
  if (!iso) return "-";
  const d = new Date(iso);
  const day = d.getDate();
  const month = THAI_MONTHS[d.getMonth()];
  const year = d.getFullYear() + 543;
  const time = withTime
    ? ` ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")} น.`
    : "";
  return `${day} ${month} ${year}${time}`;
}

function isSameDay(iso, ref) {
  const d = new Date(iso);
  return d.toDateString() === ref.toDateString();
}

function classNames(...arr) {
  return arr.filter(Boolean).join(" ");
}

/* ============================== SMALL UI PARTS ============================== */
function StatusBadge({ status }) {
  const meta = STATUS_META[status];
  return (
    <span className={classNames("inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold border", meta.badge)}>
      {meta.label}
    </span>
  );
}

function MaterialCode({ code }) {
  return <span className="font-mono text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded border border-slate-200">{code}</span>;
}

function StatCard({ icon: Icon, label, value, tone = "blue", suffix }) {
  const tones = {
    blue: "bg-blue-50 text-blue-700 border-blue-100",
    emerald: "bg-emerald-50 text-emerald-700 border-emerald-100",
    rose: "bg-rose-50 text-rose-700 border-rose-100",
    amber: "bg-amber-50 text-amber-700 border-amber-100",
  };
  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 flex items-center gap-4 transition-all hover:shadow-md">
      <div className={classNames("w-12 h-12 rounded-xl flex items-center justify-center border shrink-0", tones[tone])}>
        <Icon size={22} strokeWidth={2.3} />
      </div>
      <div className="min-w-0">
        <p className="text-xs font-semibold text-slate-500 truncate">{label}</p>
        <p className="text-3xl font-black text-slate-800 leading-tight">
          {value}
          {suffix && <span className="text-sm font-bold text-slate-400 ml-1">{suffix}</span>}
        </p>
      </div>
    </div>
  );
}

function EmptyState({ icon: Icon, title, subtitle }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-16 px-6 text-slate-400">
      <div className="w-16 h-16 rounded-2xl bg-slate-100 flex items-center justify-center mb-3">
        <Icon size={28} />
      </div>
      <p className="font-bold text-slate-500">{title}</p>
      {subtitle && <p className="text-sm mt-1 max-w-xs">{subtitle}</p>}
    </div>
  );
}

/* ============================== APP ============================== */
export default function App() {
  const [materials, setMaterials] = useState(IS_CONNECTED ? [] : initialMaterials);
  const [requests, setRequests] = useState(() => (IS_CONNECTED ? [] : generateMockRequests(initialMaterials())));
  const [loading, setLoading] = useState(IS_CONNECTED);
  const [syncError, setSyncError] = useState(null);

  const [role, setRole] = useState("janitor"); // janitor | approver | admin
  const [view, setView] = useState("dashboard");
  const [pendingRoleSwitch, setPendingRoleSwitch] = useState(null);
  const [passwordInput, setPasswordInput] = useState("");
  const [passwordError, setPasswordError] = useState("");

  const [cart, setCart] = useState([]); // [{materialId, qty}]
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ทั้งหมด");
  const [showCheckout, setShowCheckout] = useState(false);
  const [checkoutForm, setCheckoutForm] = useState({ name: "", location: "", reason: "" });

  const [rejectModal, setRejectModal] = useState(null); // requestId
  const [rejectReasonInput, setRejectReasonInput] = useState("");

  const [editingMaterial, setEditingMaterial] = useState(null);
  const [showAddMaterial, setShowAddMaterial] = useState(false);

  const [reportMonth, setReportMonth] = useState(new Date().getMonth());
  const [reportYear, setReportYear] = useState(new Date().getFullYear());
  const [reportPreview, setReportPreview] = useState(false);

  const [toast, setToast] = useState(null);
  const fileInputRef = useRef(null);

  function showToast(msg, tone = "emerald") {
    setToast({ msg, tone });
    setTimeout(() => setToast(null), 2600);
  }

  /* ---------- Google Sheets sync ---------- */
  async function refreshData(silent) {
    if (!IS_CONNECTED) return;
    try {
      if (!silent) setLoading(true);
      const data = await apiGet();
      setMaterials(data.materials || []);
      setRequests([...(data.requests || [])].reverse());
      setSyncError(null);
    } catch (err) {
      setSyncError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refreshData(false);
    if (!IS_CONNECTED) return;
    const timer = setInterval(() => refreshData(true), 15000);
    return () => clearInterval(timer);
  }, []);

  /* ---------- Role switching ---------- */
  function requestRoleSwitch(targetRole) {
    if (targetRole === "janitor") {
      setRole("janitor");
      setView("dashboard");
      return;
    }
    setPendingRoleSwitch(targetRole);
    setPasswordInput("");
    setPasswordError("");
  }
  
  function confirmRoleSwitch() {
    const expected = pendingRoleSwitch === "approver" ? APPROVER_PASSWORD : ADMIN_PASSWORD;
    if (passwordInput === expected) {
      setRole(pendingRoleSwitch);
      setView("dashboard");
      setPendingRoleSwitch(null);
    } else {
      setPasswordError("รหัสผ่านไม่ถูกต้อง กรุณาลองใหม่");
    }
  }

  /* ---------- Cart ---------- */
  function addToCart(materialId) {
    setCart((prev) => {
      const existing = prev.find((c) => c.materialId === materialId);
      if (existing) {
        return prev.map((c) => (c.materialId === materialId ? { ...c, qty: c.qty + 1 } : c));
      }
      return [...prev, { materialId, qty: 1 }];
    });
  }
  
  function updateCartQty(materialId, delta) {
    setCart((prev) =>
      prev
        .map((c) => (c.materialId === materialId ? { ...c, qty: Math.max(1, c.qty + delta) } : c))
        .filter((c) => c.qty > 0)
    );
  }
  
  function removeFromCart(materialId) {
    setCart((prev) => prev.filter((c) => c.materialId !== materialId));
  }

  async function submitRequest() {
    if (!checkoutForm.name.trim() || !checkoutForm.location.trim() || !checkoutForm.reason.trim()) {
      showToast("กรุณากรอกข้อมูลให้ครบทุกช่อง", "rose");
      return;
    }
    const payload = {
      requester: checkoutForm.name.trim(),
      location: checkoutForm.location.trim(),
      reason: checkoutForm.reason.trim(),
      items: cart.map((c) => ({ materialId: c.materialId, qty: c.qty })),
    };

    if (IS_CONNECTED) {
      try {
        await apiPost("addRequest", payload);
        await refreshData(true);
      } catch (err) {
        showToast("ส่งคำขอไม่สำเร็จ: " + err.message, "rose");
        return;
      }
    } else {
      const newReq = {
        id: `REQ-${String(requests.length + 1).padStart(4, "0")}`,
        requester: payload.requester,
        location: payload.location,
        reason: payload.reason,
        items: payload.items,
        status: STATUS.PENDING,
        createdAt: new Date().toISOString(),
        approvedBy: null,
        approvedAt: null,
        completedAt: null,
        rejectReason: null,
      };
      setRequests((prev) => [newReq, ...prev]);
    }

    setCart([]);
    setShowCheckout(false);
    setCheckoutForm({ name: "", location: "", reason: "" });
    showToast("ส่งคำขอเบิกวัสดุเรียบร้อยแล้ว รอการอนุมัติ");
    setView("history");
  }

  /* ---------- Approval workflow ---------- */
  async function approveRequest(id) {
    if (IS_CONNECTED) {
      try {
        await apiPost("approveRequest", { id, approvedBy: "ผู้อนุมัติ" });
        await refreshData(true);
      } catch (err) {
        showToast("อนุมัติไม่สำเร็จ: " + err.message, "rose");
        return;
      }
    } else {
      setRequests((prev) =>
        prev.map((r) =>
          r.id === id
            ? { ...r, status: STATUS.APPROVED, approvedBy: "ผู้อนุมัติ (สิทธิ์จำลอง)", approvedAt: new Date().toISOString() }
            : r
        )
      );
    }
    showToast("อนุมัติคำขอเรียบร้อยแล้ว");
  }
  
  async function rejectRequest(id, reason) {
    if (IS_CONNECTED) {
      try {
        await apiPost("rejectRequest", { id, reason: reason || "ไม่ระบุเหตุผล" });
        await refreshData(true);
      } catch (err) {
        showToast("ดำเนินการไม่สำเร็จ: " + err.message, "rose");
        return;
      }
    } else {
      setRequests((prev) =>
        prev.map((r) => (r.id === id ? { ...r, status: STATUS.REJECTED, rejectReason: reason || "ไม่ระบุเหตุผล" } : r))
      );
    }
    setRejectModal(null);
    setRejectReasonInput("");
    showToast("ปฏิเสธคำขอเรียบร้อยแล้ว", "rose");
  }
  
  async function dispenseRequest(id) {
    if (IS_CONNECTED) {
      try {
        await apiPost("dispenseRequest", { id });
        await refreshData(true);
      } catch (err) {
        showToast("บันทึกการจ่ายไม่สำเร็จ: " + err.message, "rose");
        return;
      }
      showToast("บันทึกการจ่ายวัสดุและตัดสต๊อกเรียบร้อยแล้ว");
      return;
    }
    const req = requests.find((r) => r.id === id);
    if (!req) return;
    setMaterials((prev) =>
      prev.map((m) => {
        const item = req.items.find((it) => it.materialId === m.id);
        if (!item) return m;
        return { ...m, stock: Math.max(0, m.stock - item.qty) };
      })
    );
    setRequests((prev) =>
      prev.map((r) => (r.id === id ? { ...r, status: STATUS.COMPLETED, completedAt: new Date().toISOString() } : r))
    );
    showToast("บันทึกการจ่ายวัสดุและตัดสต๊อกเรียบร้อยแล้ว");
  }

  /* ---------- Inventory CRUD ---------- */
  async function saveMaterial(data) {
    if (IS_CONNECTED) {
      try {
        await apiPost("saveMaterial", data);
        await refreshData(true);
        showToast(data.id ? "แก้ไขรายการวัสดุเรียบร้อยแล้ว" : "เพิ่มรายการวัสดุเรียบร้อยแล้ว");
      } catch (err) {
        showToast("บันทึกไม่สำเร็จ: " + err.message, "rose");
        return;
      }
    } else if (data.id) {
      setMaterials((prev) => prev.map((m) => (m.id === data.id ? { ...data } : m)));
      showToast("แก้ไขรายการวัสดุเรียบร้อยแล้ว");
    } else {
      const newMat = { ...data, id: `m${Date.now()}` };
      setMaterials((prev) => [...prev, newMat]);
      showToast("เพิ่มรายการวัสดุเรียบร้อยแล้ว");
    }
    setEditingMaterial(null);
    setShowAddMaterial(false);
  }
  
  async function deleteMaterial(id) {
    if (IS_CONNECTED) {
      try {
        await apiPost("deleteMaterial", { id });
        await refreshData(true);
      } catch (err) {
        showToast("ลบไม่สำเร็จ: " + err.message, "rose");
        return;
      }
    } else {
      setMaterials((prev) => prev.filter((m) => m.id !== id));
    }
    showToast("ลบรายการวัสดุเรียบร้อยแล้ว", "rose");
  }

  function handleCsvImport(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const isExcel = /\.(xlsx|xls)$/i.test(file.name);
    
    if (isExcel) {
      showToast("ระบบรองรับเฉพาะไฟล์ .csv เท่านั้น กรุณาแปลงไฟล์ก่อนนำเข้า", "rose");
      e.target.value = "";
      return;
    }

    const reader = new FileReader();

    reader.onload = async (ev) => {
      try {
        let rows = [];

        // Parse plain-text CSV
        const text = new TextDecoder("utf-8").decode(ev.target.result);
        rows = text
          .split(/\r?\n/)
          .filter((l) => l.trim().length > 0)
          .map((line) => line.split(","));

        // Skip header row if it looks like one (e.g. "code", "รหัส")
        let dataRows = rows;
        const firstCell = String(rows[0]?.[0] ?? "").toLowerCase();
        if (firstCell.includes("code") || firstCell.includes("รหัส")) {
          dataRows = rows.slice(1);
        }

        let added = 0;
        const newItems = [];
        dataRows.forEach((cols, idx) => {
          if (!cols || cols.length < 5) return;
          const [code, name, category, unit, stock] = cols.map((c) => String(c ?? "").trim());
          if (!name) return;
          newItems.push({
            id: `imp-${Date.now()}-${idx}`,
            code: code || `IMP-${idx}`,
            name,
            category: CATEGORIES.includes(category) ? category : CATEGORIES[0],
            unit: unit || "ชิ้น",
            stock: parseInt(stock, 10) || 0,
            minStock: 5,
          });
          added++;
        });

        if (added > 0) {
          if (IS_CONNECTED) {
            try {
              await apiPost("importMaterials", { items: newItems });
              await refreshData(true);
              showToast(`นำเข้าไฟล์สำเร็จ ${added} รายการ`);
            } catch (err) {
              showToast("นำเข้าไม่สำเร็จ: " + err.message, "rose");
            }
          } else {
            setMaterials((prev) => [...prev, ...newItems]);
            showToast(`นำเข้าไฟล์สำเร็จ ${added} รายการ`);
          }
        } else {
          showToast("ไม่พบข้อมูลที่นำเข้าได้ กรุณาตรวจสอบรูปแบบไฟล์ (รหัส, ชื่อ, หมวดหมู่, หน่วยนับ, จำนวนคงเหลือ)", "rose");
        }
      } catch (err) {
        showToast("เกิดข้อผิดพลาดในการอ่านไฟล์ กรุณาตรวจสอบไฟล์อีกครั้ง", "rose");
      }
    };

    reader.readAsArrayBuffer(file);
    e.target.value = "";
  }

  /* ---------- Derived data ---------- */
  const materialsById = useMemo(() => Object.fromEntries(materials.map((m) => [m.id, m])), [materials]);

  const filteredMaterials = useMemo(() => {
    return materials.filter((m) => {
      const matchCat = categoryFilter === "ทั้งหมด" || m.category === categoryFilter;
      const matchSearch =
        m.name.toLowerCase().includes(search.toLowerCase()) || m.code.toLowerCase().includes(search.toLowerCase());
      return matchCat && matchSearch;
    });
  }, [materials, search, categoryFilter]);

  const today = new Date();
  const todayRequests = requests.filter((r) => isSameDay(r.createdAt, today));
  const todayDispensedCount = requests
    .filter((r) => r.status === STATUS.COMPLETED && r.completedAt && isSameDay(r.completedAt, today))
    .reduce((sum, r) => sum + r.items.reduce((s, it) => s + it.qty, 0), 0);
  const lowStockMaterials = materials.filter((m) => m.stock <= m.minStock);
  const pendingCount = requests.filter((r) => r.status === STATUS.PENDING).length;
  const approvedCount = requests.filter((r) => r.status === STATUS.APPROVED).length;

  const monthlyChartData = useMemo(() => {
    const buckets = {};
    requests.forEach((r) => {
      const d = new Date(r.createdAt);
      const key = `${d.getFullYear()}-${d.getMonth()}`;
      buckets[key] = buckets[key] || { count: 0, label: `${THAI_MONTHS[d.getMonth()].slice(0, 3)}` };
      buckets[key].count++;
    });
    return Object.values(buckets).slice(-6);
  }, [requests]);

  const topRequesters = useMemo(() => {
    const counts = {};
    requests.forEach((r) => {
      counts[r.requester] = (counts[r.requester] || 0) + 1;
    });
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);
  }, [requests]);

  const reportRequests = useMemo(() => {
    return requests.filter((r) => {
      const d = new Date(r.createdAt);
      return d.getMonth() === reportMonth && d.getFullYear() === reportYear;
    });
  }, [requests, reportMonth, reportYear]);

  const reportItemsDispensed = reportRequests
    .filter((r) => r.status === STATUS.COMPLETED)
    .reduce((sum, r) => sum + r.items.reduce((s, it) => s + it.qty, 0), 0);

  const cartTotalQty = cart.reduce((sum, c) => sum + c.qty, 0);

  /* ============================== RENDER: PRINT PREVIEW ============================== */
  if (reportPreview) {
    return (
      <div className="min-h-screen bg-white text-slate-900">
        <style>{`
          @media print {
            .no-print { display: none !important; }
            body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          }
        `}</style>
        <div className="no-print sticky top-0 bg-slate-800 text-white flex items-center justify-between px-4 py-3 z-50 shadow-md">
          <button onClick={() => setReportPreview(false)} className="flex items-center gap-2 text-sm font-bold transition hover:text-blue-300">
            <ArrowLeft size={18} /> ปิดตัวอย่าง
          </button>
          <button
            onClick={() => window.print()}
            className="flex items-center gap-2 bg-emerald-500 hover:bg-emerald-400 px-4 py-2 rounded-lg text-sm font-bold transition-all shadow-sm"
          >
            <Printer size={18} /> พิมพ์รายงาน (PDF)
          </button>
        </div>

        <div className="max-w-3xl mx-auto p-10 print:p-0">
          <div className="text-center border-b-2 border-slate-800 pb-4 mb-6">
            <p className="font-black text-lg">{SCHOOL_NAME}</p>
            <p className="text-sm mt-1">รายงานสรุปการเบิกจ่ายวัสดุ อาคารสถานที่</p>
            <p className="text-sm">
              ประจำเดือน {THAI_MONTHS[reportMonth]} พ.ศ. {reportYear + 543}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-4 mb-6 text-center text-sm">
            <div className="border border-slate-300 rounded-lg p-3">
              <p className="text-slate-500">จำนวนคำขอทั้งหมด</p>
              <p className="text-2xl font-black">{reportRequests.length}</p>
            </div>
            <div className="border border-slate-300 rounded-lg p-3">
              <p className="text-slate-500">จ่ายวัสดุสำเร็จ</p>
              <p className="text-2xl font-black">{reportRequests.filter((r) => r.status === STATUS.COMPLETED).length}</p>
            </div>
            <div className="border border-slate-300 rounded-lg p-3">
              <p className="text-slate-500">จำนวนวัสดุที่จ่ายออก (ชิ้น)</p>
              <p className="text-2xl font-black">{reportItemsDispensed}</p>
            </div>
          </div>

          <table className="w-full text-xs border-collapse mb-10">
            <thead>
              <tr className="border-b-2 border-slate-800">
                <th className="text-left py-2 pr-2">วันที่</th>
                <th className="text-left py-2 pr-2">ผู้ขอเบิก</th>
                <th className="text-left py-2 pr-2">สถานที่</th>
                <th className="text-left py-2 pr-2">รายการวัสดุ</th>
                <th className="text-left py-2 pr-2">สถานะ</th>
              </tr>
            </thead>
            <tbody>
              {reportRequests.length === 0 && (
                <tr>
                  <td colSpan={5} className="text-center py-6 text-slate-400">
                    ไม่มีข้อมูลคำขอในเดือนนี้
                  </td>
                </tr>
              )}
              {reportRequests.map((r) => (
                <tr key={r.id} className="border-b border-slate-200 align-top">
                  <td className="py-2 pr-2 whitespace-nowrap">{formatDateThai(r.createdAt, false)}</td>
                  <td className="py-2 pr-2 whitespace-nowrap">{r.requester}</td>
                  <td className="py-2 pr-2 whitespace-nowrap">{r.location}</td>
                  <td className="py-2 pr-2">
                    {r.items
                      .map((it) => `${materialsById[it.materialId]?.name || "-"} x${it.qty}`)
                      .join(", ")}
                  </td>
                  <td className="py-2 pr-2 whitespace-nowrap">{STATUS_META[r.status].label}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="grid grid-cols-3 gap-6 text-center text-sm mt-16">
            <div>
              <p className="border-t border-slate-800 pt-2 mx-4">ผู้จัดทำรายงาน</p>
              <p className="text-xs text-slate-400 mt-1">( ................................ )</p>
              <p className="text-xs text-slate-400">วันที่ ....../....../......</p>
            </div>
            <div>
              <p className="border-t border-slate-800 pt-2 mx-4">ผู้อนุมัติ</p>
              <p className="text-xs text-slate-400 mt-1">( ................................ )</p>
              <p className="text-xs text-slate-400">วันที่ ....../....../......</p>
            </div>
            <div>
              <p className="border-t border-slate-800 pt-2 mx-4">ผู้ดูแลคลังพัสดุ</p>
              <p className="text-xs text-slate-400 mt-1">( ................................ )</p>
              <p className="text-xs text-slate-400">วันที่ ....../....../......</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* ============================== NAV CONFIG ============================== */
  const navByRole = {
    janitor: [
      { key: "dashboard", label: "แดชบอร์ด", icon: Home },
      { key: "catalog", label: "เบิกวัสดุ", icon: Boxes },
      { key: "history", label: "ประวัติ", icon: ClipboardList },
    ],
    approver: [
      { key: "dashboard", label: "แดชบอร์ด", icon: Home },
      { key: "approvals", label: "รออนุมัติ", icon: ClipboardCheck },
    ],
    admin: [
      { key: "dashboard", label: "แดชบอร์ด", icon: Home },
      { key: "dispense", label: "รอจ่ายวัสดุ", icon: PackageCheck },
      { key: "inventory", label: "จัดการคลัง", icon: Warehouse },
      { key: "report", label: "รายงาน", icon: FileText },
    ],
  };
  const currentNav = navByRole[role];
  const roleLabel = { janitor: "นักการภารโรง", approver: "ผู้อนุมัติ", admin: "ผู้ดูแลคลัง/แอดมิน" }[role];
  const roleIcon = { janitor: User, approver: ShieldCheck, admin: Warehouse }[role];
  const RoleIcon = roleIcon;

  /* ============================== VIEWS ============================== */
  function DashboardView() {
    return (
      <div className="p-4 pb-24 space-y-5 max-w-3xl mx-auto">
        <div className="grid grid-cols-2 gap-3">
          <StatCard icon={ClipboardList} label="คำขอวันนี้" value={todayRequests.length} tone="blue" suffix="รายการ" />
          <StatCard icon={PackageCheck} label="วัสดุจ่ายออกวันนี้" value={todayDispensedCount} tone="emerald" suffix="ชิ้น" />
        </div>

        {role !== "janitor" && (
          <div className="grid grid-cols-2 gap-3">
            <StatCard icon={ClipboardCheck} label="รอการอนุมัติ" value={pendingCount} tone="amber" suffix="รายการ" />
            <StatCard icon={Warehouse} label="รอจ่ายวัสดุ" value={approvedCount} tone="blue" suffix="รายการ" />
          </div>
        )}

        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 hover:shadow-md transition-all">
          <div className="flex items-center gap-2 mb-3">
            <TrendingUp size={18} className="text-blue-600" />
            <p className="font-bold text-slate-700 text-sm">สรุปยอดคำขอรายเดือน (6 เดือนล่าสุด)</p>
          </div>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyChartData}>
                <CartesianGrid strokeDasharray="4 4" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 12, fill: "#64748b" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12, fill: "#64748b" }} axisLine={false} tickLine={false} allowDecimals={false} />
                <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid #e2e8f0", fontSize: 12 }} cursor={{fill: '#f1f5f9'}} />
                <Bar dataKey="count" name="จำนวนคำขอ" radius={[8, 8, 0, 0]}>
                  {monthlyChartData.map((_, i) => (
                    <Cell key={i} fill="#3b82f6" />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 hover:shadow-md transition-all">
          <div className="flex items-center gap-2 mb-3">
            <Users size={18} className="text-emerald-600" />
            <p className="font-bold text-slate-700 text-sm">นักการภารโรงที่เบิกของบ่อยที่สุด</p>
          </div>
          <div className="space-y-2">
            {topRequesters.map(([name, count], i) => (
              <div key={name} className="flex items-center justify-between bg-slate-50 rounded-xl px-3 py-2 border border-slate-100">
                <div className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-700 text-xs font-black flex items-center justify-center">
                    {i + 1}
                  </span>
                  <span className="text-sm font-semibold text-slate-700">{name}</span>
                </div>
                <span className="text-sm font-black text-slate-800">{count} ครั้ง</span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 hover:shadow-md transition-all">
          <div className="flex items-center gap-2 mb-3">
            <AlertTriangle size={18} className="text-rose-500" />
            <p className="font-bold text-slate-700 text-sm">วัสดุใกล้หมดสต๊อก</p>
          </div>
          {lowStockMaterials.length === 0 ? (
            <p className="text-sm text-slate-400 bg-slate-50 p-3 rounded-xl text-center">ไม่มีวัสดุที่ใกล้หมดในขณะนี้</p>
          ) : (
            <div className="space-y-2">
              {lowStockMaterials.map((m) => (
                <div key={m.id} className="flex items-center justify-between bg-rose-50 border border-rose-100 rounded-xl px-3 py-2">
                  <div className="flex items-center gap-2">
                    <MaterialCode code={m.code} />
                    <span className="text-sm font-semibold text-slate-700">{m.name}</span>
                  </div>
                  <span className="text-sm font-black text-rose-700">
                    {m.stock} {m.unit}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  function CatalogView() {
    return (
      <div className="p-4 pb-32 max-w-3xl mx-auto space-y-4">
        <div className="relative">
          <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ค้นหาวัสดุ หรือรหัสวัสดุ..."
            className="w-full bg-white border border-slate-200 rounded-xl pl-10 pr-4 py-3 text-sm shadow-sm transition-all focus:outline-none focus:ring-2 focus:ring-blue-400"
          />
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1 hide-scrollbar">
          {["ทั้งหมด", ...CATEGORIES].map((cat) => (
            <button
              key={cat}
              onClick={() => setCategoryFilter(cat)}
              className={classNames(
                "shrink-0 px-3.5 py-1.5 rounded-full text-xs font-bold border transition-all duration-200",
                categoryFilter === cat
                  ? "bg-blue-500 text-white border-blue-500 shadow-sm"
                  : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
              )}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-3">
          {filteredMaterials.map((m) => {
            const inCart = cart.find((c) => c.materialId === m.id);
            const outOfStock = m.stock <= 0;
            return (
              <div key={m.id} className="bg-white rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition-all p-3 flex flex-col justify-between">
                <div>
                  <MaterialCode code={m.code} />
                  <p className="font-bold text-slate-800 text-sm mt-1.5 leading-snug">{m.name}</p>
                  <p className="text-xs text-slate-400 mt-0.5">คงเหลือ {m.stock} {m.unit}</p>
                </div>
                {inCart ? (
                  <div className="flex items-center justify-between mt-3 bg-blue-50 rounded-lg border border-blue-100 px-1 py-1">
                    <button
                      onClick={() => (inCart.qty <= 1 ? removeFromCart(m.id) : updateCartQty(m.id, -1))}
                      className="w-7 h-7 rounded-md bg-white border border-blue-200 flex items-center justify-center text-blue-600 hover:bg-blue-100 transition-colors"
                    >
                      <Minus size={14} />
                    </button>
                    <span className="font-black text-sm text-blue-800">{inCart.qty}</span>
                    <button
                      onClick={() => updateCartQty(m.id, 1)}
                      className="w-7 h-7 rounded-md bg-white border border-blue-200 flex items-center justify-center text-blue-600 hover:bg-blue-100 transition-colors"
                    >
                      <Plus size={14} />
                    </button>
                  </div>
                ) : (
                  <button
                    disabled={outOfStock}
                    onClick={() => addToCart(m.id)}
                    className={classNames(
                      "mt-3 w-full py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1 transition-all duration-200",
                      outOfStock ? "bg-slate-100 text-slate-400 cursor-not-allowed" : "bg-blue-500 text-white hover:bg-blue-600 hover:shadow-md active:scale-95"
                    )}
                  >
                    <Plus size={14} /> {outOfStock ? "ของหมด" : "เบิกวัสดุนี้"}
                  </button>
                )}
              </div>
            );
          })}
          {filteredMaterials.length === 0 && (
            <div className="col-span-2">
              <EmptyState icon={Search} title="ไม่พบวัสดุที่ค้นหา" subtitle="ลองค้นหาด้วยคำอื่น หรือเลือกหมวดหมู่อื่น" />
            </div>
          )}
        </div>

        {cart.length > 0 && (
          <div className="fixed bottom-16 left-0 right-0 px-4 z-30 animate-in slide-in-from-bottom-4">
            <button
              onClick={() => setShowCheckout(true)}
              className="max-w-3xl mx-auto w-full bg-slate-800 hover:bg-slate-900 transition-colors text-white rounded-2xl shadow-lg py-3.5 px-5 flex items-center justify-between font-bold"
            >
              <span className="flex items-center gap-2">
                <Boxes size={18} /> ตะกร้า {cartTotalQty} ชิ้น
              </span>
              <span className="flex items-center gap-1 text-blue-300">
                ดำเนินการเบิก <ChevronRight size={18} />
              </span>
            </button>
          </div>
        )}
      </div>
    );
  }

  function CheckoutModal() {
    if (!showCheckout) return null;
    return (
      <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-40 flex items-end sm:items-center justify-center transition-opacity">
        <div className="bg-white w-full sm:max-w-md sm:rounded-2xl rounded-t-2xl max-h-[88vh] overflow-y-auto shadow-2xl animate-in slide-in-from-bottom-8 sm:slide-in-from-bottom-0 sm:zoom-in-95 duration-200">
          <div className="sticky top-0 bg-white/90 backdrop-blur-md border-b border-slate-100 px-5 py-4 flex items-center justify-between z-10">
            <p className="font-black text-slate-800 text-lg">ยืนยันคำขอเบิกวัสดุ</p>
            <button onClick={() => setShowCheckout(false)} className="text-slate-400 hover:text-slate-600 bg-slate-100 rounded-full p-1.5 transition-colors">
              <X size={20} />
            </button>
          </div>

          <div className="p-5 space-y-3">
            {cart.map((c) => {
              const m = materialsById[c.materialId];
              if (!m) return null;
              return (
                <div key={c.materialId} className="flex items-center justify-between bg-slate-50 border border-slate-100 rounded-xl px-4 py-3">
                  <div>
                    <p className="text-sm font-bold text-slate-700">{m.name}</p>
                    <div className="mt-1"><MaterialCode code={m.code} /></div>
                  </div>
                  <p className="font-black text-slate-800 text-lg">
                    {c.qty} <span className="text-sm font-semibold text-slate-400 ml-0.5">{m.unit}</span>
                  </p>
                </div>
              );
            })}

            <div className="pt-4 space-y-4 border-t border-slate-100 mt-2">
              <div>
                <label className="text-xs font-bold text-slate-500">ชื่อ-นามสกุลผู้เบิก *</label>
                <input
                  value={checkoutForm.name}
                  onChange={(e) => setCheckoutForm({ ...checkoutForm, name: e.target.value })}
                  className="w-full mt-1.5 border border-slate-300 rounded-xl px-4 py-3 text-sm transition-all focus:outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-100"
                  placeholder="เช่น สมชาย ใจดี"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-500">สถานที่นำไปใช้งาน *</label>
                <input
                  value={checkoutForm.location}
                  onChange={(e) => setCheckoutForm({ ...checkoutForm, location: e.target.value })}
                  className="w-full mt-1.5 border border-slate-300 rounded-xl px-4 py-3 text-sm transition-all focus:outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-100"
                  placeholder="เช่น อาคารเรียน 1"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-500">เหตุผล / ลักษณะงาน *</label>
                <textarea
                  value={checkoutForm.reason}
                  onChange={(e) => setCheckoutForm({ ...checkoutForm, reason: e.target.value })}
                  className="w-full mt-1.5 border border-slate-300 rounded-xl px-4 py-3 text-sm transition-all focus:outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-100"
                  rows={2}
                  placeholder="เช่น ซ่อมแซมอุปกรณ์ชำรุด"
                />
              </div>
            </div>

            <button
              onClick={submitRequest}
              className="w-full bg-emerald-500 hover:bg-emerald-600 text-white font-bold py-3.5 rounded-xl mt-4 transition-all shadow-md active:scale-95 flex justify-center items-center gap-2"
            >
              <CheckCircle2 size={20} /> ยืนยันส่งคำขอเบิก
            </button>
          </div>
        </div>
      </div>
    );
  }

  function HistoryView() {
    const mine = requests; // prototype: show all as "my" history context
    return (
      <div className="p-4 pb-24 max-w-3xl mx-auto space-y-3">
        <p className="text-xs font-bold text-slate-400 px-1">ประวัติคำขอเบิกวัสดุทั้งหมด</p>
        {mine.length === 0 && <EmptyState icon={ClipboardList} title="ยังไม่มีประวัติคำขอ" />}
        {mine.map((r) => (
          <div key={r.id} className="bg-white rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition-shadow p-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-mono text-xs text-slate-400">{r.id}</p>
                <p className="font-bold text-slate-800 text-sm mt-0.5">{r.requester}</p>
              </div>
              <StatusBadge status={r.status} />
            </div>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {r.items.map((it) => (
                <span key={it.materialId} className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1 text-slate-600 font-medium">
                  {materialsById[it.materialId]?.name || "วัสดุถูกลบ"} <span className="font-bold text-slate-800 ml-1">x{it.qty}</span>
                </span>
              ))}
            </div>
            <div className="mt-3 pt-3 border-t border-slate-50 text-xs text-slate-400 flex items-center gap-1.5">
              <CalendarDays size={14} className="text-slate-300" /> {formatDateThai(r.createdAt)} · {r.location}
            </div>
            {r.status === STATUS.REJECTED && (
              <div className="mt-2 bg-rose-50 border border-rose-100 rounded-lg p-2 text-xs text-rose-700 font-semibold flex items-start gap-1.5">
                <AlertTriangle size={14} className="shrink-0 mt-0.5" />
                <span>เหตุผล: {r.rejectReason}</span>
              </div>
            )}
          </div>
        ))}
      </div>
    );
  }

  function ApprovalsView() {
    const pending = requests.filter((r) => r.status === STATUS.PENDING);
    return (
      <div className="p-4 pb-24 max-w-3xl mx-auto space-y-3">
        <p className="text-xs font-bold text-slate-400 px-1">รายการรออนุมัติ ({pending.length})</p>
        {pending.length === 0 && <EmptyState icon={CheckCircle2} title="ไม่มีรายการรออนุมัติ" subtitle="คำขอใหม่จะปรากฏที่นี่" />}
        {pending.map((r) => (
          <div key={r.id} className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 hover:border-blue-300 transition-colors">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-mono text-xs text-slate-400 bg-slate-100 inline-block px-1.5 rounded">{r.id}</p>
                <p className="font-bold text-slate-800 text-sm mt-1">{r.requester}</p>
                <p className="text-xs text-slate-500 mt-0.5"><span className="font-semibold text-slate-600">สถานที่:</span> {r.location}</p>
                <p className="text-xs text-slate-500"><span className="font-semibold text-slate-600">เหตุผล:</span> {r.reason}</p>
              </div>
              <p className="text-[11px] text-slate-400 flex items-center gap-1 shrink-0 bg-slate-50 px-2 py-1 rounded-lg border border-slate-100">
                <CalendarDays size={12} /> {formatDateThai(r.createdAt, false)}
              </p>
            </div>
            <div className="mt-3 bg-slate-50 p-2.5 rounded-xl border border-slate-100">
              <p className="text-[11px] font-bold text-slate-400 mb-1.5 uppercase tracking-wider">รายการวัสดุ</p>
              <div className="flex flex-wrap gap-1.5">
                {r.items.map((it) => (
                  <span key={it.materialId} className="text-xs bg-white shadow-sm border border-slate-200 rounded-lg px-2 py-1 text-slate-700">
                    {materialsById[it.materialId]?.name} <span className="font-black text-blue-600 ml-1">x{it.qty}</span>
                  </span>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 mt-4">
              <button
                onClick={() => setRejectModal(r.id)}
                className="flex items-center justify-center gap-1.5 bg-white text-rose-600 hover:bg-rose-50 border border-rose-200 font-bold text-sm py-2.5 rounded-xl transition-colors active:scale-95"
              >
                <XCircle size={18} /> ไม่อนุมัติ
              </button>
              <button
                onClick={() => approveRequest(r.id)}
                className="flex items-center justify-center gap-1.5 bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-sm py-2.5 rounded-xl transition-all shadow-sm active:scale-95"
              >
                <CheckCircle2 size={18} /> อนุมัติ
              </button>
            </div>
          </div>
        ))}
      </div>
    );
  }

  function RejectModal() {
    if (!rejectModal) return null;
    return (
      <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-40 flex items-end sm:items-center justify-center">
        <div className="bg-white w-full sm:max-w-sm sm:rounded-2xl rounded-t-2xl p-6 shadow-2xl animate-in zoom-in-95 duration-200">
          <div className="w-12 h-12 rounded-full bg-rose-100 flex items-center justify-center text-rose-600 mb-4 mx-auto">
            <AlertTriangle size={24} />
          </div>
          <p className="font-black text-slate-800 text-center text-lg mb-1">เหตุผลที่ไม่อนุมัติ</p>
          <p className="text-xs text-slate-400 text-center mb-4">คำขอ {rejectModal}</p>
          <textarea
            value={rejectReasonInput}
            onChange={(e) => setRejectReasonInput(e.target.value)}
            rows={3}
            placeholder="ระบุเหตุผลให้ผู้เบิกทราบ..."
            className="w-full border border-slate-300 rounded-xl px-4 py-3 text-sm transition-all focus:outline-none focus:border-rose-400 focus:ring-4 focus:ring-rose-100"
          />
          <div className="grid grid-cols-2 gap-3 mt-5">
            <button
              onClick={() => { setRejectModal(null); setRejectReasonInput(""); }}
              className="py-3 rounded-xl font-bold text-sm bg-slate-100 text-slate-600 hover:bg-slate-200 transition-colors"
            >
              ยกเลิก
            </button>
            <button
              onClick={() => rejectRequest(rejectModal, rejectReasonInput)}
              className="py-3 rounded-xl font-bold text-sm bg-rose-500 hover:bg-rose-600 text-white shadow-md transition-all active:scale-95"
            >
              ยืนยันไม่อนุมัติ
            </button>
          </div>
        </div>
      </div>
    );
  }

  function DispenseView() {
    const approved = requests.filter((r) => r.status === STATUS.APPROVED);
    return (
      <div className="p-4 pb-24 max-w-3xl mx-auto space-y-3">
        <p className="text-xs font-bold text-slate-400 px-1">รายการรอจ่ายวัสดุ ({approved.length})</p>
        {approved.length === 0 && <EmptyState icon={Warehouse} title="ไม่มีรายการรอจ่ายวัสดุ" subtitle="รายการที่ผู้อนุมัติแล้วจะปรากฏที่นี่" />}
        {approved.map((r) => (
          <div key={r.id} className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 hover:shadow-md transition-shadow border-l-4 border-l-blue-500">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-mono text-xs text-slate-400">{r.id}</p>
                <p className="font-bold text-slate-800 text-sm mt-0.5">{r.requester}</p>
                <p className="text-xs text-slate-500 mt-1">{r.location} · {r.reason}</p>
              </div>
              <div className="text-right">
                <span className="text-[10px] uppercase font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-100 inline-block mb-1">อนุมัติแล้ว</span>
                <p className="text-[11px] text-slate-400 line-clamp-1 max-w-[100px]" title={r.approvedBy}>โดย {r.approvedBy}</p>
              </div>
            </div>
            
            <div className="mt-3 pt-3 border-t border-dashed border-slate-200">
              <p className="text-[11px] font-bold text-slate-400 mb-2">สิ่งที่ต้องเตรียมจ่าย:</p>
              <div className="flex flex-col gap-2">
                {r.items.map((it) => {
                  const m = materialsById[it.materialId];
                  const isLow = m?.stock < it.qty;
                  return (
                    <div key={it.materialId} className="flex justify-between items-center bg-slate-50 px-3 py-2 rounded-lg">
                      <span className="text-sm font-medium text-slate-700">{m?.name || "ไม่พบข้อมูล"}</span>
                      <div className="flex items-center gap-3">
                        <span className="text-sm font-black text-slate-800">x{it.qty}</span>
                        <span className={classNames("text-[10px] px-1.5 py-0.5 rounded", isLow ? "bg-rose-100 text-rose-700 font-bold" : "bg-slate-200 text-slate-500")}>
                          คงเหลือ {m?.stock}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
            
            <button
              onClick={() => dispenseRequest(r.id)}
              className="mt-4 w-full flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm py-3 rounded-xl transition-all shadow-md active:scale-95"
            >
              <PackageCheck size={18} /> ยืนยันการจ่ายวัสดุ (ตัดสต๊อก)
            </button>
          </div>
        ))}
      </div>
    );
  }

  function InventoryView() {
    return (
      <div className="p-4 pb-24 max-w-3xl mx-auto space-y-4">
        <div className="flex gap-2">
          <button
            onClick={() => fileInputRef.current?.click()}
            className="flex-1 flex items-center justify-center gap-1.5 bg-white border border-slate-200 rounded-xl py-2.5 text-sm font-bold text-slate-600 shadow-sm"
          >
            <Upload size={16} /> นำเข้าจาก CSV
          </button>
          <input ref={fileInputRef} type="file" accept=".csv" onChange={handleCsvImport} className="hidden" />
          <button
            onClick={() => setShowAddMaterial(true)}
            className="flex-1 flex items-center justify-center gap-1.5 bg-blue-500 text-white rounded-xl py-2.5 text-sm font-bold shadow-sm"
          >
            <Plus size={16} /> เพิ่มวัสดุใหม่
          </button>
        </div>
        <p className="text-xs text-slate-400 px-1">รองรับไฟล์ .csv โดยเรียงคอลัมน์เป็น: รหัส, ชื่อวัสดุ, หมวดหมู่, หน่วยนับ, จำนวนคงเหลือ</p>

        <div className="space-y-2.5">
          {materials.map((m) => {
            const isLowStock = m.stock <= m.minStock;
            return (
              <div key={m.id} className={classNames("bg-white rounded-2xl border shadow-sm p-4 flex items-center justify-between gap-3 transition-shadow hover:shadow-md", isLowStock ? "border-rose-200" : "border-slate-200")}>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <MaterialCode code={m.code} />
                    {isLowStock && <span className="bg-rose-100 text-rose-700 text-[10px] font-bold px-1.5 py-0.5 rounded animate-pulse">ใกล้หมด</span>}
                  </div>
                  <p className="font-bold text-slate-800 text-sm truncate">{m.name}</p>
                  <p className="text-xs text-slate-500 mt-1 flex items-center gap-1">
                    <span className="bg-slate-100 px-1.5 py-0.5 rounded text-slate-600">{m.category}</span>
                    <span className={classNames("font-bold ml-1", isLowStock ? "text-rose-600" : "text-emerald-600")}>
                      คงเหลือ {m.stock} {m.unit}
                    </span> 
                    <span className="text-slate-300">(ขั้นต่ำ {m.minStock})</span>
                  </p>
                </div>
                <div className="flex flex-col gap-1.5 shrink-0">
                  <button onClick={() => setEditingMaterial(m)} className="w-9 h-9 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-600 flex items-center justify-center transition-colors">
                    <Settings size={18} />
                  </button>
                  <button onClick={() => deleteMaterial(m.id)} className="w-9 h-9 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 flex items-center justify-center transition-colors">
                    <Trash2 size={18} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  function MaterialFormModal() {
    const editing = editingMaterial || (showAddMaterial ? { id: null, code: "", name: "", category: CATEGORIES[0], unit: "", stock: 0, minStock: 5 } : null);
    if (!editing) return null;
    const [form, setForm] = useState(editing);
    return (
      <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-40 flex items-end sm:items-center justify-center transition-opacity">
        <div className="bg-white w-full sm:max-w-md sm:rounded-3xl rounded-t-3xl max-h-[90vh] overflow-y-auto p-6 shadow-2xl animate-in slide-in-from-bottom-8 sm:zoom-in-95 duration-200">
          <div className="flex items-center justify-between mb-5">
            <p className="font-black text-slate-800 text-lg flex items-center gap-2">
              <Package size={20} className="text-blue-500" /> 
              {editing.id ? "แก้ไขข้อมูลวัสดุ" : "เพิ่มวัสดุใหม่"}
            </p>
            <button onClick={() => { setEditingMaterial(null); setShowAddMaterial(false); }} className="text-slate-400 hover:text-slate-700 bg-slate-100 rounded-full p-1.5 transition-colors">
              <X size={20} />
            </button>
          </div>
          <div className="space-y-4">
            <div>
              <label className="text-xs font-bold text-slate-500 ml-1">รหัสวัสดุ</label>
              <input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} className="w-full mt-1.5 border border-slate-300 rounded-xl px-4 py-3 text-sm font-mono transition-all focus:ring-4 focus:ring-blue-100 focus:border-blue-400" placeholder="เช่น GEN-011" />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-500 ml-1">ชื่อวัสดุ</label>
              <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full mt-1.5 border border-slate-300 rounded-xl px-4 py-3 text-sm transition-all focus:ring-4 focus:ring-blue-100 focus:border-blue-400" placeholder="เช่น กระดาษ A4" />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-500 ml-1">หมวดหมู่</label>
              <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="w-full mt-1.5 border border-slate-300 rounded-xl px-4 py-3 text-sm bg-white transition-all focus:ring-4 focus:ring-blue-100 focus:border-blue-400">
                {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-500 ml-1">หน่วยนับ</label>
                <input value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} className="w-full mt-1.5 border border-slate-300 rounded-xl px-4 py-3 text-sm transition-all focus:ring-4 focus:ring-blue-100 focus:border-blue-400" placeholder="เช่น ชิ้น" />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-500 ml-1">คงเหลือ</label>
                <input type="number" value={form.stock} onChange={(e) => setForm({ ...form, stock: parseInt(e.target.value) || 0 })} className="w-full mt-1.5 border border-slate-300 rounded-xl px-4 py-3 text-sm transition-all focus:ring-4 focus:ring-blue-100 focus:border-blue-400" />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-500 ml-1">จุดสั่งซื้อ</label>
                <input type="number" value={form.minStock} onChange={(e) => setForm({ ...form, minStock: parseInt(e.target.value) || 0 })} className="w-full mt-1.5 border border-slate-300 rounded-xl px-4 py-3 text-sm transition-all focus:ring-4 focus:ring-blue-100 focus:border-blue-400" title="จำนวนขั้นต่ำที่ควรสั่งซื้อเพิ่ม" />
              </div>
            </div>
            <button onClick={() => saveMaterial(form)} className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3.5 rounded-xl mt-4 shadow-md transition-all active:scale-95 flex justify-center items-center gap-2">
              <CheckCircle2 size={20} /> บันทึกข้อมูล
            </button>
          </div>
        </div>
      </div>
    );
  }

  function ReportView() {
    return (
      <div className="p-4 pb-24 max-w-3xl mx-auto space-y-4">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
          <p className="font-bold text-slate-800 text-base mb-4 flex items-center gap-2">
            <FileText size={20} className="text-blue-600" /> ออกรายงานประจำเดือน
          </p>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-slate-500 ml-1 mb-1 block">เดือน</label>
              <select value={reportMonth} onChange={(e) => setReportMonth(parseInt(e.target.value))} className="w-full border border-slate-300 rounded-xl px-4 py-3 text-sm bg-white focus:ring-2 focus:ring-blue-200 outline-none">
                {THAI_MONTHS.map((m, i) => <option key={m} value={i}>{m}</option>)}
              </select>
            </div>
            <div>
              <label className="text-xs font-bold text-slate-500 ml-1 mb-1 block">ปี พ.ศ.</label>
              <select value={reportYear} onChange={(e) => setReportYear(parseInt(e.target.value))} className="w-full border border-slate-300 rounded-xl px-4 py-3 text-sm bg-white focus:ring-2 focus:ring-blue-200 outline-none">
                {[reportYear - 1, reportYear, reportYear + 1].map((y) => (
                  <option key={y} value={y}>{y + 543}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 mt-5">
            <div className="bg-blue-50 border border-blue-100 rounded-xl p-3.5 text-center">
              <p className="text-[11px] text-blue-600 font-bold uppercase tracking-wide">คำขอทั้งหมด</p>
              <p className="text-2xl font-black text-slate-800 mt-1">{reportRequests.length}</p>
            </div>
            <div className="bg-emerald-50 border border-emerald-100 rounded-xl p-3.5 text-center">
              <p className="text-[11px] text-emerald-600 font-bold uppercase tracking-wide">จ่ายสำเร็จ</p>
              <p className="text-2xl font-black text-slate-800 mt-1">{reportRequests.filter((r) => r.status === STATUS.COMPLETED).length}</p>
            </div>
            <div className="bg-amber-50 border border-amber-100 rounded-xl p-3.5 text-center">
              <p className="text-[11px] text-amber-600 font-bold uppercase tracking-wide">วัสดุที่จ่าย (ชิ้น)</p>
              <p className="text-2xl font-black text-slate-800 mt-1">{reportItemsDispensed}</p>
            </div>
          </div>

          <button
            onClick={() => setReportPreview(true)}
            className="w-full mt-5 flex items-center justify-center gap-2 bg-slate-800 hover:bg-slate-900 text-white font-bold py-3.5 rounded-xl shadow-lg transition-all active:scale-95"
          >
            <Printer size={20} /> ดูตัวอย่าง / พิมพ์เอกสาร (PDF)
          </button>
        </div>

        <div className="space-y-3">
          <p className="text-xs font-bold text-slate-400 px-1 border-b border-slate-200 pb-2">ตารางแจกแจงรายการเบิกประจำเดือน ({reportRequests.length} รายการ)</p>
          {reportRequests.length === 0 && <EmptyState icon={ListChecks} title="ไม่พบข้อมูลในเดือนนี้" />}
          {reportRequests.map((r) => (
            <div key={r.id} className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 hover:bg-slate-50 transition-colors">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-mono text-xs text-slate-400">{r.id}</p>
                  <p className="font-bold text-slate-800 text-sm mt-0.5">{r.requester}</p>
                </div>
                <StatusBadge status={r.status} />
              </div>
              <p className="text-xs text-slate-500 mt-2 flex items-center gap-1"><CalendarDays size={12}/> {formatDateThai(r.createdAt, false)} · {r.location}</p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  const views = {
    dashboard: DashboardView,
    catalog: CatalogView,
    history: HistoryView,
    approvals: ApprovalsView,
    dispense: DispenseView,
    inventory: InventoryView,
    report: ReportView,
  };
  const CurrentView = views[view] || DashboardView;

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center gap-4">
        <div className="w-12 h-12 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin shadow-sm" />
        <p className="text-sm font-bold text-slate-500 animate-pulse">กำลังโหลดข้อมูลระบบ...</p>
      </div>
    );
  }

  /* ============================== APP SHELL ============================== */
  return (
    <div className="min-h-screen bg-slate-100/50" style={{ fontFamily: "'Inter', 'Sarabun', system-ui, sans-serif" }}>
      {!IS_CONNECTED && (
        <div className="bg-amber-100 text-amber-800 text-[11px] sm:text-xs font-bold text-center py-2 px-3 no-print border-b border-amber-200 shadow-sm">
          ⚠️ โหมดสาธิต: ทำงานด้วยข้อมูลจำลอง (ยังไม่ได้เชื่อมต่อ Google Sheets)
        </div>
      )}
      {IS_CONNECTED && syncError && (
        <div className="bg-rose-100 text-rose-800 text-xs font-bold text-center py-2 px-3 no-print border-b border-rose-200">
          ⚠️ เกิดข้อผิดพลาดการเชื่อมต่อ: {syncError}
        </div>
      )}
      
      {/* Dev role switch bar */}
      <div className="bg-slate-900 text-slate-300 text-[11px] px-3 py-2.5 flex items-center gap-3 overflow-x-auto no-print hide-scrollbar">
        <span className="font-bold text-slate-400 shrink-0 flex items-center gap-1.5"><Settings size={14}/> จำลองสิทธิ์ผู้ใช้งาน:</span>
        {[
          { key: "janitor", label: "นักการภารโรง" },
          { key: "approver", label: "ผู้อนุมัติ" },
          { key: "admin", label: "ผู้ดูแลคลัง/แอดมิน" },
        ].map((r) => (
          <button
            key={r.key}
            onClick={() => requestRoleSwitch(r.key)}
            className={classNames(
              "shrink-0 px-3 py-1.5 rounded-full font-bold border transition-all",
              role === r.key ? "bg-blue-500 text-white border-blue-400 shadow-sm" : "bg-slate-800 text-slate-400 border-slate-700 hover:bg-slate-700 hover:text-slate-200"
            )}
          >
            {r.label}
          </button>
        ))}
      </div>

      {/* Header */}
      <div className="bg-white/80 backdrop-blur-md border-b border-slate-200 px-4 py-3.5 sticky top-0 z-20 shadow-sm">
        <div className="max-w-3xl mx-auto flex items-center justify-between">
          <div className="min-w-0 pr-2">
            <div className="font-black text-slate-800 text-sm sm:text-base leading-tight truncate flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0">
                <Building2 size={16} />
              </div>
              ระบบเบิกจ่ายวัสดุ
            </div>
            <p className="text-[10px] sm:text-[11px] font-medium text-slate-500 truncate mt-0.5">{SCHOOL_NAME}</p>
          </div>
          <div className="flex items-center gap-1.5 bg-slate-100 border border-slate-200 rounded-full pl-2.5 pr-3 py-1.5 shrink-0 shadow-inner">
            <RoleIcon size={14} className="text-blue-600" />
            <span className="text-[11px] font-bold text-slate-700 whitespace-nowrap">{roleLabel}</span>
          </div>
        </div>
      </div>

      {/* Main content area */}
      <main className="animate-in fade-in duration-300">
        <CurrentView />
      </main>

      {/* Bottom nav (mobile) */}
      <div className="fixed bottom-0 left-0 right-0 bg-white/90 backdrop-blur-md border-t border-slate-200 z-20 no-print pb-safe shadow-[0_-4px_6px_-1px_rgb(0,0,0,0.05)]">
        <div className="max-w-3xl mx-auto grid px-2" style={{ gridTemplateColumns: `repeat(${currentNav.length}, minmax(0, 1fr))` }}>
          {currentNav.map((item) => {
            const Icon = item.icon;
            const active = view === item.key;
            return (
              <button
                key={item.key}
                onClick={() => setView(item.key)}
                className={classNames(
                  "flex flex-col items-center gap-1 py-3 text-[10px] sm:text-[11px] font-bold transition-all relative",
                  active ? "text-blue-600" : "text-slate-500 hover:text-slate-700"
                )}
              >
                <div className={classNames("p-1.5 rounded-xl transition-colors", active ? "bg-blue-50" : "bg-transparent")}>
                  <Icon size={22} strokeWidth={active ? 2.5 : 2} />
                </div>
                {item.label}
                {active && <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-8 h-1 bg-blue-600 rounded-t-full"></span>}
              </button>
            );
          })}
        </div>
      </div>

      {/* Password modal for role switch */}
      {pendingRoleSwitch && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-5 transition-opacity">
          <div className="bg-white w-full max-w-sm rounded-3xl p-6 shadow-2xl animate-in zoom-in-95 duration-200">
            <div className="w-14 h-14 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mb-4 mx-auto shadow-inner">
              <Lock size={26} />
            </div>
            <p className="font-black text-center text-slate-800 text-lg">ยืนยันรหัสผ่าน</p>
            <p className="text-xs text-center text-slate-500 mt-1.5 mb-5 leading-relaxed">
              สลับสิทธิ์การใช้งานไปยัง<br/><span className="font-bold text-slate-700">{pendingRoleSwitch === "approver" ? "ผู้อนุมัติ" : "ผู้ดูแลคลัง/แอดมิน"}</span>
            </p>
            <input
              type="password"
              value={passwordInput}
              onChange={(e) => setPasswordInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && confirmRoleSwitch()}
              placeholder="กรุณากรอกรหัสผ่าน (RPK54)"
              autoFocus
              className="w-full border border-slate-300 rounded-xl px-4 py-3 text-sm text-center tracking-widest focus:outline-none focus:ring-4 focus:ring-blue-100 focus:border-blue-400 transition-all"
            />
            {passwordError && <p className="text-xs text-rose-600 font-semibold mt-2 text-center bg-rose-50 p-2 rounded-lg">{passwordError}</p>}
            <div className="grid grid-cols-2 gap-3 mt-5">
              <button onClick={() => setPendingRoleSwitch(null)} className="py-3 rounded-xl font-bold text-sm bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors">
                ยกเลิก
              </button>
              <button onClick={confirmRoleSwitch} className="py-3 rounded-xl font-bold text-sm bg-blue-600 hover:bg-blue-700 text-white shadow-md transition-all active:scale-95">
                ยืนยัน
              </button>
            </div>
          </div>
        </div>
      )}

      <CheckoutModal />
      <RejectModal />
      <MaterialFormModal />

      {/* Toast Notification */}
      {toast && (
        <div
          className={classNames(
            "fixed top-20 left-1/2 -translate-x-1/2 z-50 px-5 py-3 rounded-2xl shadow-xl text-sm font-bold text-white no-print flex items-center gap-2 animate-in slide-in-from-top-4 fade-in duration-300",
            toast.tone === "rose" ? "bg-rose-500" : "bg-emerald-500"
          )}
        >
          {toast.tone === "rose" ? <AlertTriangle size={18} /> : <CheckCircle2 size={18} />}
          {toast.msg}
        </div>
      )}
      
      {/* Global Styles for hidden scrollbar */}
      <style dangerouslySetInnerHTML={{__html: `
        .hide-scrollbar::-webkit-scrollbar { display: none; }
        .hide-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
        .pb-safe { padding-bottom: env(safe-area-inset-bottom); }
      `}} />
    </div>
  );
}