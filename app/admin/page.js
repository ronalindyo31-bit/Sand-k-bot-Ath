"use client";
import { useState, useEffect, useCallback, useMemo } from "react";

const DURATIONS = [
  { label: "30 Dakika", sec: 1800 },
  { label: "1 Saat", sec: 3600 },
  { label: "6 Saat", sec: 6 * 3600 },
  { label: "12 Saat", sec: 12 * 3600 },
  { label: "1 Gün", sec: 86400 },
  { label: "3 Gün", sec: 3 * 86400 },
  { label: "1 Hafta", sec: 7 * 86400 },
  { label: "15 Gün", sec: 15 * 86400 },
  { label: "1 Ay", sec: 30 * 86400 },
  { label: "3 Ay", sec: 90 * 86400 },
  { label: "1 Yıl", sec: 365 * 86400 },
];

const KIND_LABELS = { boxes: "20/16 Sandık", mor: "Mor Sandık", all: "Tüm Sandıklar" };

const fmtDate = (ts) => (ts ? new Date(ts * 1000).toLocaleString("tr-TR") : "-");

function fmtLeft(expires, now) {
  const d = expires - now;
  if (d <= 0) return "Süresi doldu";
  const days = Math.floor(d / 86400);
  const hours = Math.floor((d % 86400) / 3600);
  const mins = Math.floor((d % 3600) / 60);
  if (days > 0) return `${days}g ${hours}s kaldı`;
  if (hours > 0) return `${hours}s ${mins}dk kaldı`;
  return `${mins}dk kaldı`;
}

export default function AdminPage() {
  const [auth, setAuth] = useState("");
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [booting, setBooting] = useState(true);
  const [tab, setTab] = useState("keys");
  const [toast, setToast] = useState(null);

  // Key state
  const [keys, setKeys] = useState([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all"); // all | active | paused | soon
  const [newId, setNewId] = useState("");
  const [newNote, setNewNote] = useState("");
  const [customKey, setCustomKey] = useState("");
  const [bulkCount, setBulkCount] = useState(1);
  const [lastKeys, setLastKeys] = useState([]);
  const [newDuration, setNewDuration] = useState(DURATIONS[4].sec);
  const [now, setNow] = useState(Math.floor(Date.now() / 1000));

  // Boxes state
  const [kind, setKind] = useState("boxes");
  const [boxes, setBoxes] = useState([]);
  const [boxSearch, setBoxSearch] = useState("");
  const [mUser, setMUser] = useState("");
  const [mCoins, setMCoins] = useState("20");
  const [mPeople, setMPeople] = useState("16");
  const [mViewers, setMViewers] = useState("");
  const [mComment, setMComment] = useState("");

  // System & Site Config state
  const [stats, setStats] = useState(null);
  const [announcement, setAnnouncement] = useState("");
  const [freeOverride, setFreeOverride] = useState("env");
  const [maintenance, setMaintenance] = useState(false);

  const headers = useCallback((pass) => ({ "Content-Type": "application/json", "x-admin-key": pass }), []);

  const notify = (msg, type = "ok") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  useEffect(() => {
    const t = setInterval(() => setNow(Math.floor(Date.now() / 1000)), 15000);
    return () => clearInterval(t);
  }, []);

  const api = useCallback(
    async (url, opts = {}) => {
      const res = await fetch(url, { cache: "no-store", ...opts, headers: headers(auth) });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        setIsLoggedIn(false);
        try { sessionStorage.removeItem("admin_pass"); } catch {}
        notify("Oturum geçersiz, tekrar giriş yap", "err");
      }
      return { res, data };
    },
    [auth, headers]
  );

  const loadKeys = useCallback(async () => {
    const { data } = await api("/api/admin/keys");
    if (data.ok) setKeys(data.keys);
  }, [api]);

  const loadBoxes = useCallback(
    async (k = kind) => {
      const { data } = await api(`/api/admin/boxes?kind=${k}`);
      if (data.ok) setBoxes(data.boxes);
    },
    [api, kind]
  );

  const loadStats = useCallback(async () => {
    const { data } = await api("/api/admin/stats");
    if (data.ok) {
      setStats(data);
      if (data.config) {
        setAnnouncement(data.config.announcement || "");
        setFreeOverride(data.config.freeOverride || "env");
        setMaintenance(Boolean(data.config.maintenance));
      }
    }
  }, [api]);

  useEffect(() => {
    if (!isLoggedIn) return;
    if (tab === "keys") loadKeys();
    if (tab === "boxes") loadBoxes(kind);
    if (tab === "system" || tab === "logs") loadStats();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, kind, isLoggedIn]);

  useEffect(() => {
    let saved = "";
    try { saved = sessionStorage.getItem("admin_pass") || ""; } catch {}
    if (!saved) { setBooting(false); return; }
    fetch("/api/admin/keys", { headers: headers(saved), cache: "no-store" })
      .then((r) => r.json().catch(() => ({})))
      .then((data) => {
        if (data.ok) {
          setAuth(saved);
          setKeys(data.keys);
          setIsLoggedIn(true);
        } else {
          try { sessionStorage.removeItem("admin_pass"); } catch {}
        }
      })
      .catch(() => {})
      .finally(() => setBooting(false));
  }, [headers]);

  const handleLogin = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch("/api/admin/keys", { headers: headers(auth), cache: "no-store" });
      const data = await res.json().catch(() => ({}));
      if (data.ok) {
        setKeys(data.keys);
        setIsLoggedIn(true);
        try { sessionStorage.setItem("admin_pass", auth); } catch {}
      } else if (res.status === 503 || res.status === 429) {
        notify(data.error || "Sunucu hatası", "err");
      } else {
        notify("Şifre yanlış!", "err");
      }
    } catch {
      notify("Sunucuya ulaşılamadı", "err");
    }
  };

  const logout = () => {
    try { sessionStorage.removeItem("admin_pass"); } catch {}
    setIsLoggedIn(false);
    setAuth("");
    setKeys([]);
    setBoxes([]);
    setStats(null);
  };

  // ---- Key işlemleri ----
  const handleAdd = async (e) => {
    e.preventDefault();
    const { res, data } = await api("/api/admin/keys", {
      method: "POST",
      body: JSON.stringify({
        action: "create",
        tiktok: newId.trim(),
        duration: Number(newDuration),
        note: newNote.trim(),
        customKey: customKey.trim(),
        count: Number(bulkCount) || 1,
      }),
    });
    if (res.ok && data.keys) {
      setNewId("");
      setNewNote("");
      setCustomKey("");
      setBulkCount(1);
      setLastKeys(data.keys);
      try { await navigator.clipboard.writeText(data.keys.join("\n")); } catch {}
      notify(`${data.keys.length} key üretildi ve kopyalandı!`);
      loadKeys();
    } else notify(data.error || "Üretilemedi", "err");
  };

  const extend = async (k, sec) => {
    const base = k.expires > now ? k.expires : now;
    const { res } = await api("/api/admin/keys", {
      method: "POST",
      body: JSON.stringify({ action: "extend", key: k.id, expires: base + sec }),
    });
    if (res.ok) {
      notify("Süre uzatıldı");
      loadKeys();
    } else notify("Hata", "err");
  };

  const togglePause = async (k) => {
    const { res, data } = await api("/api/admin/keys", {
      method: "POST",
      body: JSON.stringify({ action: "toggle_pause", key: k.id }),
    });
    if (res.ok) {
      notify(data.paused ? "Key duraklatıldı" : "Key aktifleştirildi");
      loadKeys();
    } else notify("Hata", "err");
  };

  const editNote = async (k) => {
    const note = prompt("Bu key için müşteri notu gir:", k.note || "");
    if (note === null) return;
    const { res } = await api("/api/admin/keys", {
      method: "POST",
      body: JSON.stringify({ action: "update_note", key: k.id, note }),
    });
    if (res.ok) {
      notify("Not güncellendi");
      loadKeys();
    }
  };

  const cleanExpired = async () => {
    const { res, data } = await api("/api/admin/keys", {
      method: "POST",
      body: JSON.stringify({ action: "bulk_revoke_expired" }),
    });
    if (res.ok) {
      notify(`${data.removed} süresi dolmuş key temizlendi`);
      loadKeys();
    }
  };

  const revoke = async (k) => {
    if (!confirm(`${k.id} iptal edilsin mi?`)) return;
    await api(`/api/admin/keys?key=${encodeURIComponent(k.id)}`, { method: "DELETE" });
    notify("Key iptal edildi");
    loadKeys();
  };

  const copy = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      notify("Kopyalandı");
    } catch {
      notify("Kopyalanamadı", "err");
    }
  };

  const exportKeys = () => {
    const blob = new Blob([JSON.stringify(keys, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `keyler-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  // ---- Sandık işlemleri ----
  const handleManualBox = async (e) => {
    e.preventDefault();
    if (!mUser.trim()) return notify("TikTok kullanıcı adı gir", "err");
    const { res, data } = await api("/api/admin/boxes", {
      method: "POST",
      body: JSON.stringify({
        kind,
        user: mUser.trim(),
        sender: mUser.trim(),
        coins: Number(mCoins) || 20,
        people: Number(mPeople) || 16,
        viewers: mViewers ? Number(mViewers) : null,
        comment: mComment.trim(),
      }),
    });
    if (res.ok) {
      setMUser("");
      setMComment("");
      notify("Sandık listeye eklendi");
      loadBoxes(kind);
    } else notify(data.error || "Eklenemedi", "err");
  };

  const deleteBox = async (id) => {
    const { res } = await api(`/api/admin/boxes?kind=${kind}&id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (res.ok) {
      setBoxes((b) => b.filter((x) => x.id !== id));
      notify("Sandık silindi");
    } else notify("Silinemedi", "err");
  };

  const clearBoxes = async () => {
    if (!confirm(`${KIND_LABELS[kind]} listesi tamamen temizlensin mi?`)) return;
    const { res } = await api(`/api/admin/boxes?kind=${kind}&all=1`, { method: "DELETE" });
    if (res.ok) {
      setBoxes([]);
      notify("Liste temizlendi");
    } else notify("Temizlenemedi", "err");
  };

  // ---- Site Ayarları ----
  const saveConfig = async (e) => {
    e.preventDefault();
    const { res } = await api("/api/admin/stats", {
      method: "POST",
      body: JSON.stringify({
        action: "save_config",
        announcement,
        freeOverride,
        maintenance,
      }),
    });
    if (res.ok) {
      notify("Site ayarları kaydedildi!");
      loadStats();
    } else notify("Kaydedilemedi", "err");
  };

  const clearLogs = async () => {
    const { res } = await api("/api/admin/stats", {
      method: "POST",
      body: JSON.stringify({ action: "clear_logs" }),
    });
    if (res.ok) {
      notify("Loglar temizlendi");
      loadStats();
    }
  };

  const counts = useMemo(() => {
    const active = keys.filter((d) => !d.paused && d.expires > now).length;
    const paused = keys.filter((d) => d.paused).length;
    const soon = keys.filter((d) => !d.paused && d.expires > now && d.expires - now < 3600).length;
    const totalUses = keys.reduce((s, d) => s + (d.uses || 0), 0);
    return { total: keys.length, active, paused, soon, totalUses };
  }, [keys, now]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...keys]
      .filter((d) => {
        if (statusFilter === "active") return !d.paused && d.expires > now;
        if (statusFilter === "paused") return d.paused;
        if (statusFilter === "soon") return !d.paused && d.expires > now && d.expires - now < 3600;
        return true;
      })
      .filter((d) => (q ? `${d.id} ${d.tiktok} ${d.note || ""}`.toLowerCase().includes(q) : true))
      .sort((a, b) => b.expires - a.expires);
  }, [keys, search, statusFilter, now]);

  const visibleBoxes = useMemo(() => {
    const q = boxSearch.trim().toLowerCase();
    if (!q) return boxes;
    return boxes.filter((b) => `${b.user} ${b.sender || ""} ${b.comment || ""}`.toLowerCase().includes(q));
  }, [boxes, boxSearch]);

  if (booting) return <div style={styles.page} />;

  if (!isLoggedIn) {
    return (
      <div style={styles.page}>
        {toast && <Toast t={toast} />}
        <div style={styles.loginBox}>
          <h2>🔐 Admin Girişi</h2>
          <form onSubmit={handleLogin} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <input type="password" placeholder="Admin Şifresi" value={auth} onChange={(e) => setAuth(e.target.value)} style={styles.input} autoFocus />
            <button type="submit" style={styles.btn}>Giriş Yap</button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div style={styles.page}>
      {toast && <Toast t={toast} />}
      <div style={styles.container}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16, gap: 10, flexWrap: "wrap" }}>
          <h2 style={{ margin: 0 }}>⚙️ Gelişmiş Admin Paneli</h2>
          <div style={{ display: "flex", gap: 8 }}>
            <a href="/" target="_blank" rel="noreferrer" style={{ ...styles.btnSm, textDecoration: "none", display: "inline-flex", alignItems: "center", background: "#243041" }}>🌐 Siteyi Aç</a>
            <button onClick={logout} style={{ ...styles.btnSm, background: "#ef4444" }}>Çıkış</button>
          </div>
        </div>

        <div style={{ display: "flex", gap: 8, marginBottom: 20, flexWrap: "wrap" }}>
          {[
            ["keys", "🔑 Key Yönetimi"],
            ["boxes", "📦 Sandıklar"],
            ["system", "🎛 Site & Sistem"],
            ["logs", "📜 İşlem Geçmişi"],
          ].map(([k, l]) => (
            <button key={k} onClick={() => setTab(k)} style={{ ...styles.tab, ...(tab === k ? styles.tabOn : {}) }}>{l}</button>
          ))}
        </div>

        {tab === "keys" && (
          <>
            <div style={styles.statRow}>
              <Stat label="Aktif Key" value={counts.active} color="#10b981" />
              <Stat label="Duraklatılan" value={counts.paused} color="#f59e0b" />
              <Stat label="1 Saatten Az" value={counts.soon} color="#ef4444" />
              <Stat label="Toplam Giriş" value={counts.totalUses} color="#60a5fa" />
            </div>

            <form onSubmit={handleAdd} style={styles.addForm}>
              <div style={{ width: "100%", fontWeight: 700, marginBottom: 4 }}>➕ Yeni Key Oluştur</div>
              <input
                type="text"
                placeholder="TikTok kullanıcı adı (isteğe bağlı)"
                value={newId}
                onChange={(e) => setNewId(e.target.value)}
                style={{ ...styles.input, flex: "1 1 180px", width: "auto" }}
              />
              <input
                type="text"
                placeholder="Müşteri Notu (örn: Ahmet - 50₺)"
                value={newNote}
                onChange={(e) => setNewNote(e.target.value)}
                style={{ ...styles.input, flex: "1 1 180px", width: "auto" }}
              />
              <input
                type="text"
                placeholder="Özel Key (boş = otomatik)"
                value={customKey}
                onChange={(e) => setCustomKey(e.target.value)}
                style={{ ...styles.input, flex: "1 1 160px", width: "auto" }}
              />
              <select value={newDuration} onChange={(e) => setNewDuration(e.target.value)} style={{ ...styles.input, flex: "1 1 130px", width: "auto" }}>
                {DURATIONS.map((d) => <option key={d.sec} value={d.sec}>{d.label}</option>)}
              </select>
              <input
                type="number"
                min={1}
                max={50}
                value={bulkCount}
                onChange={(e) => setBulkCount(e.target.value)}
                title="Toplu üretim adedi (1-50)"
                style={{ ...styles.input, width: 85 }}
              />
              <button type="submit" style={{ ...styles.btn, background: "#10b981" }}>🔑 Üret</button>
            </form>

            {lastKeys.length > 0 && (
              <div style={{ ...styles.addForm, marginBottom: 14, flexDirection: "column", gap: 8 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ color: "#10b981", fontWeight: 700 }}>✅ Son Üretilen ({lastKeys.length} adet):</span>
                  <button onClick={() => copy(lastKeys.join("\n"))} style={styles.btnXs}>📋 Tümünü Kopyala</button>
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                  {lastKeys.map((lk) => (
                    <code
                      key={lk}
                      onClick={() => copy(lk)}
                      style={{ background: "#0b0f14", padding: "6px 10px", borderRadius: 6, cursor: "pointer", border: "1px solid #243041" }}
                    >
                      {lk}
                    </code>
                  ))}
                </div>
              </div>
            )}

            <div style={{ display: "flex", gap: 8, marginBottom: 14, flexWrap: "wrap" }}>
              <input type="search" placeholder="🔎 Key, TikTok veya not ara..." value={search} onChange={(e) => setSearch(e.target.value)} style={{ ...styles.input, flex: "2 1 180px", width: "auto" }} />
              <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} style={{ ...styles.input, flex: "1 1 130px", width: "auto" }}>
                <option value="all">Tümü ({keys.length})</option>
                <option value="active">Aktif ({counts.active})</option>
                <option value="paused">Duraklatılan ({counts.paused})</option>
                <option value="soon">Bitişi Yakın ({counts.soon})</option>
              </select>
              <button onClick={loadKeys} style={styles.btnSm}>🔄 Yenile</button>
              <button onClick={cleanExpired} style={{ ...styles.btnSm, background: "#6366f1" }}>🧹 Bitenleri Sil</button>
              <button onClick={exportKeys} style={styles.btnSm}>⬇ JSON</button>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {visible.length === 0 && <p style={{ color: "#8b9bb0" }}>Gösterilecek key bulunamadı.</p>}
              {visible.map((k) => (
                <div key={k.id} style={{ ...styles.deviceCard, opacity: k.paused ? 0.72 : 1, borderColor: k.paused ? "#f59e0b" : "#243041" }}>
                  <div style={{ minWidth: 0, flex: "1 1 260px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                      <b style={{ fontSize: "1.05rem", cursor: "pointer", wordBreak: "break-all" }} title="Kopyala" onClick={() => copy(k.id)}>{k.id}</b>
                      {k.paused && <span style={{ background: "#f59e0b", color: "#000", fontSize: "0.72rem", fontWeight: 800, padding: "2px 7px", borderRadius: 6 }}>DURAKLATILDI</span>}
                      {k.note && <span style={{ background: "#243041", color: "#93c5fd", fontSize: "0.78rem", padding: "2px 8px", borderRadius: 6 }}>📝 {k.note}</span>}
                    </div>
                    <div style={{ fontSize: "0.84rem", color: "#8b9bb0", marginTop: 5 }}>
                      {k.tiktok ? `@${k.tiktok} · ` : ""}
                      Bitiş: {fmtDate(k.expires)} · <span style={{ color: k.expires > now ? "#10b981" : "#ef4444" }}>{fmtLeft(k.expires, now)}</span>
                      {` · Kullanım: ${k.uses || 0}x`}
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap", justifyContent: "flex-end" }}>
                    <button onClick={() => extend(k, 3600)} style={styles.btnXs}>+1sa</button>
                    <button onClick={() => extend(k, 86400)} style={styles.btnXs}>+1g</button>
                    <button onClick={() => extend(k, 7 * 86400)} style={styles.btnXs}>+7g</button>
                    <button onClick={() => editNote(k)} style={{ ...styles.btnXs, background: "#475569" }}>📝 Not</button>
                    <button onClick={() => togglePause(k)} style={{ ...styles.btnXs, background: k.paused ? "#10b981" : "#f59e0b", color: k.paused ? "#fff" : "#000" }}>
                      {k.paused ? "▶ Aç" : "⏸ Durdur"}
                    </button>
                    <button onClick={() => revoke(k)} style={{ ...styles.btnXs, background: "#ef4444" }}>⏹ Sil</button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {tab === "boxes" && (
          <>
            <form onSubmit={handleManualBox} style={styles.addForm}>
              <div style={{ width: "100%", fontWeight: 700, marginBottom: 4 }}>➕ {KIND_LABELS[kind]} Listesine Manuel Ekle</div>
              <input type="text" placeholder="TikTok Kullanıcı Adı (@kullanici)" value={mUser} onChange={(e) => setMUser(e.target.value)} style={{ ...styles.input, flex: "1 1 180px", width: "auto" }} />
              <input type="number" placeholder="Coin (20)" value={mCoins} onChange={(e) => setMCoins(e.target.value)} style={{ ...styles.input, width: 95 }} />
              <input type="number" placeholder="Kişi (16)" value={mPeople} onChange={(e) => setMPeople(e.target.value)} style={{ ...styles.input, width: 95 }} />
              <input type="number" placeholder="İzleyici" value={mViewers} onChange={(e) => setMViewers(e.target.value)} style={{ ...styles.input, width: 100 }} />
              <input type="text" placeholder="Not / Yorum" value={mComment} onChange={(e) => setMComment(e.target.value)} style={{ ...styles.input, flex: "1 1 160px", width: "auto" }} />
              <button type="submit" style={{ ...styles.btn, background: "#10b981" }}>Ekle</button>
            </form>

            <div style={{ display: "flex", gap: 8, marginBottom: 14, flexWrap: "wrap" }}>
              {Object.entries(KIND_LABELS).map(([k, l]) => (
                <button key={k} onClick={() => setKind(k)} style={{ ...styles.tab, ...(kind === k ? styles.tabOn : {}) }}>{l}</button>
              ))}
              <input type="search" placeholder="🔎 Sandık ara..." value={boxSearch} onChange={(e) => setBoxSearch(e.target.value)} style={{ ...styles.input, flex: "1 1 150px", width: "auto" }} />
              <button onClick={() => loadBoxes(kind)} style={styles.btnSm}>🔄 Yenile</button>
              <button onClick={clearBoxes} style={{ ...styles.btnSm, background: "#ef4444" }}>🗑 Listeyi Temizle</button>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {visibleBoxes.length === 0 && <p style={{ color: "#8b9bb0" }}>Bu listede sandık yok.</p>}
              {visibleBoxes.map((b) => (
                <div key={b.id} style={styles.deviceCard}>
                  <div style={{ minWidth: 0 }}>
                    <b>@{b.user}</b>{" "}
                    <span style={{ color: "#f5c542" }}>{b.coins ?? "?"}/{b.people ?? "?"}</span>
                    <div style={{ fontSize: "0.85rem", color: "#8b9bb0", marginTop: 4, wordBreak: "break-word" }}>
                      {b.at} · izleyici: {b.viewers ?? "-"}
                      {b.source ? ` · ${b.source}` : ""}
                      {b.comment ? ` · “${b.comment}”` : ""}
                    </div>
                  </div>
                  <button onClick={() => deleteBox(b.id)} style={{ ...styles.btnXs, background: "#ef4444" }}>🗑 Sil</button>
                </div>
              ))}
            </div>
          </>
        )}

        {tab === "system" && (
          <>
            <form onSubmit={saveConfig} style={{ ...styles.addForm, flexDirection: "column" }}>
              <div style={{ fontWeight: 700, fontSize: "1.05rem" }}>🎛 Canlı Site Kontrolleri</div>
              <div>
                <label style={{ display: "block", fontSize: "0.85rem", color: "#8b9bb0", marginBottom: 6 }}>📢 Üst Duyuru Mesajı (Boş bırakırsan gizlenir)</label>
                <input
                  type="text"
                  placeholder="Örn: Yeni VIP key satışları aktif! İletişim için Telegram'dan yazın."
                  value={announcement}
                  onChange={(e) => setAnnouncement(e.target.value)}
                  style={styles.input}
                />
              </div>
              <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
                <div style={{ flex: "1 1 200px" }}>
                  <label style={{ display: "block", fontSize: "0.85rem", color: "#8b9bb0", marginBottom: 6 }}>🎁 Ücretsiz Giriş Penceresi</label>
                  <select value={freeOverride} onChange={(e) => setFreeOverride(e.target.value)} style={styles.input}>
                    <option value="env">Otomatik (Ortam Değişkeni)</option>
                    <option value="on">Herkese Açık (Ücretsiz Mod ON)</option>
                    <option value="off">Kapalı (Sadece Key ile Giriş)</option>
                  </select>
                </div>
                <div style={{ flex: "1 1 200px" }}>
                  <label style={{ display: "block", fontSize: "0.85rem", color: "#8b9bb0", marginBottom: 6 }}>🚧 Bakım Modu</label>
                  <select value={maintenance ? "1" : "0"} onChange={(e) => setMaintenance(e.target.value === "1")} style={styles.input}>
                    <option value="0">Kapalı (Site Normal Çalışıyor)</option>
                    <option value="1">Açık (Tüm Girişleri Kapat)</option>
                  </select>
                </div>
              </div>
              <button type="submit" style={{ ...styles.btn, background: "#10b981", alignSelf: "flex-start" }}>💾 Ayarları Kaydet</button>
            </form>

            <div style={{ marginBottom: 12 }}><button onClick={loadStats} style={styles.btnSm}>🔄 İstatistikleri Yenile</button></div>
            {!stats ? (
              <p style={{ color: "#8b9bb0" }}>Yükleniyor...</p>
            ) : (
              <>
                <div style={styles.statRow}>
                  <Stat label="Sandık Depo" value={stats.storage} color={stats.storage === "redis" ? "#10b981" : "#f5c542"} />
                  <Stat label="Key Depo" value={stats.redisConfigured ? "redis" : "memory"} color={stats.redisConfigured ? "#10b981" : "#f5c542"} />
                  <Stat label="Filtre" value={stats.filter} />
                  <Stat label="20/16" value={stats.counts.boxes} />
                  <Stat label="Mor" value={stats.counts.mor} />
                  <Stat label="Tüm" value={stats.counts.all} />
                </div>
                <div style={styles.addForm}>
                  <div style={{ width: "100%" }}>
                    <b>Ortam Değişkenleri</b>
                    {Object.entries(stats.env).map(([k, v]) => (
                      <div key={k} style={{ marginTop: 8, color: v ? "#10b981" : "#ef4444" }}>
                        {v ? "✅" : "❌"} {k} {v ? "ayarlı" : "ayarlı değil"}
                      </div>
                    ))}
                    <div style={{ marginTop: 12, color: "#8b9bb0", fontSize: ".85rem" }}>Sunucu saati: {new Date(stats.time).toLocaleString("tr-TR")}</div>
                    {!stats.redisConfigured && (
                      <div style={{ marginTop: 10, color: "#f5c542", fontSize: ".9rem" }}>
                        ⚠️ Redis bağlı değil: Key ve ayarlar geçici bellekte tutuluyor. Kalıcı olması için Vercel'de UPSTASH_REDIS_REST_URL ve UPSTASH_REDIS_REST_TOKEN ekleyin.
                      </div>
                    )}
                  </div>
                </div>
              </>
            )}
          </>
        )}

        {tab === "logs" && (
          <>
            <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>
              <button onClick={loadStats} style={styles.btnSm}>🔄 Yenile</button>
              <button onClick={clearLogs} style={{ ...styles.btnSm, background: "#ef4444" }}>🗑 Logları Temizle</button>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {(!stats?.logs || stats.logs.length === 0) && <p style={{ color: "#8b9bb0" }}>Henüz işlem kaydı yok.</p>}
              {(stats?.logs || []).map((l) => (
                <div key={l.id} style={styles.deviceCard}>
                  <div>
                    <b>{l.action}</b>
                    {l.detail && <div style={{ fontSize: "0.85rem", color: "#8b9bb0", marginTop: 3 }}>{l.detail}</div>}
                  </div>
                  <div style={{ fontSize: "0.8rem", color: "#8b9bb0" }}>{fmtDate(l.at)}</div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function Stat({ label, value, color }) {
  return (
    <div style={styles.stat}>
      <div style={{ fontSize: "1.4rem", fontWeight: 700, color: color || "#e8eef6" }}>{value}</div>
      <div style={{ fontSize: ".75rem", color: "#8b9bb0" }}>{label}</div>
    </div>
  );
}

function Toast({ t }) {
  return (
    <div style={{ position: "fixed", bottom: 20, left: "50%", transform: "translateX(-50%)", background: t.type === "err" ? "#ef4444" : "#10b981", color: "#fff", padding: "10px 18px", borderRadius: 10, fontWeight: 600, zIndex: 50 }}>
      {t.msg}
    </div>
  );
}

const styles = {
  page: { minHeight: "100vh", background: "#0b0f14", color: "#e8eef6", padding: 20, fontFamily: "system-ui, sans-serif" },
  loginBox: { maxWidth: 400, margin: "100px auto", background: "#182231", padding: 30, borderRadius: 16, border: "1px solid #243041" },
  container: { maxWidth: 880, margin: "0 auto" },
  input: { width: "100%", padding: 11, borderRadius: 8, border: "1px solid #243041", background: "#0b0f14", color: "#fff", fontSize: "0.95rem", outline: "none", boxSizing: "border-box" },
  btn: { padding: "11px 20px", borderRadius: 8, border: "none", background: "#3b82f6", color: "#fff", fontWeight: "bold", cursor: "pointer", fontSize: "0.95rem" },
  btnSm: { padding: "9px 14px", borderRadius: 8, border: "none", background: "#3b82f6", color: "#fff", fontWeight: 600, cursor: "pointer", fontSize: ".88rem" },
  btnXs: { padding: "6px 10px", borderRadius: 6, border: "none", background: "#3b82f6", color: "#fff", fontWeight: 600, cursor: "pointer", fontSize: ".78rem" },
  tab: { cursor: "pointer", fontSize: ".92rem", fontWeight: 600, padding: "8px 16px", borderRadius: 999, border: "1px solid #243041", background: "transparent", color: "#8b9bb0" },
  tabOn: { background: "#243041", color: "#fff" },
  addForm: { display: "flex", gap: 10, marginBottom: 18, background: "#182231", padding: 18, borderRadius: 12, border: "1px solid #243041", flexWrap: "wrap" },
  statRow: { display: "flex", gap: 10, marginBottom: 16, flexWrap: "wrap" },
  stat: { flex: "1 1 110px", background: "#182231", border: "1px solid #243041", borderRadius: 12, padding: "12px 14px" },
  deviceCard: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, background: "#182231", padding: 14, borderRadius: 12, border: "1px solid #243041", flexWrap: "wrap" },
};
