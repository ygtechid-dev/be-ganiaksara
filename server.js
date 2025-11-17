import express from "express";
import multer from "multer";
import fs from "fs";
import { createClient } from "@supabase/supabase-js";
import dotenv from "dotenv";
dotenv.config();
const app = express();
app.use(express.json());
const upload = multer({ dest: "uploads/" });

// === 🔧 Supabase Client ===
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

/* ============================================================
   📤 FUNCTION UPLOAD TO SUPABASE STORAGE
============================================================ */
async function uploadToStorage(localPath, filename) {
  const fileBuffer = fs.readFileSync(localPath);
  const { error } = await supabase.storage
    .from("ganiaksara")
    .upload(`uploads/${filename}`, fileBuffer, {
      cacheControl: "3600",
      upsert: true,
      contentType: "image/jpeg",
    });

  fs.unlinkSync(localPath); // hapus file lokal
  if (error) throw error;

  const { data: publicUrl } = supabase.storage
    .from("ganiaksara")
    .getPublicUrl(`uploads/${filename}`);

  return publicUrl.publicUrl;
}

/* ============================================================
   👤 USERS CRUD + LOGIN
============================================================ */
// GET semua user
app.get("/api/users", async (req, res) => {
  const { data, error } = await supabase.from("users").select("*");
  if (error) return res.status(400).json({ error });
  res.json(data);
});

// GET user by ID
app.get("/api/users/:id", async (req, res) => {
  const { id } = req.params;
  const { data, error } = await supabase.from("users").select("*").eq("id", id).single();
  if (error) return res.status(400).json({ error });
  res.json(data);
});

// CREATE user
app.post("/api/users", async (req, res) => {
  const { nama, tgl_lahir, nik, alamat, role, no_telpon, password, zonasi } = req.body;
  const { data, error } = await supabase.from("users").insert([
    { nama, tgl_lahir, nik, alamat, role, no_telpon, password, zonasi },
  ]);
  if (error) return res.status(400).json({ error });
  res.json({ message: "User created", data });
});

// UPDATE user
app.put("/api/users/:id", async (req, res) => {
  const { id } = req.params;
  const { data, error } = await supabase.from("users").update(req.body).eq("id", id);
  if (error) return res.status(400).json({ error });
  res.json({ message: "User updated", data });
});

// DELETE user
app.delete("/api/users/:id", async (req, res) => {
  const { id } = req.params;
  const { error } = await supabase.from("users").delete().eq("id", id);
  if (error) return res.status(400).json({ error });
  res.json({ message: "User deleted" });
});

// LOGIN tanpa token
app.post("/api/login", async (req, res) => {
  const { no_telpon, password } = req.body;
  const { data, error } = await supabase
    .from("users")
    .select("*")
    .eq("no_telpon", no_telpon)
    .eq("password", password)
    .maybeSingle();

  if (error) return res.status(400).json({ error });
  if (!data) return res.status(401).json({ message: "Nomor atau password salah" });

  res.json({
    message: "Login sukses",
    user: {
      id: data.id,
      nama: data.nama,
      role: data.role,
      no_telpon: data.no_telpon,
      is_verified: data.is_verified
    },
  });
});

/* ============================================================
   📦 PRODUK CRUD
============================================================ */
app.get("/api/produk", async (req, res) => {
  const { data, error } = await supabase.from("produk").select("*").order("id", { ascending: false });
  if (error) return res.status(400).json({ error });
  res.json(data);
});

app.post("/api/produk", upload.single("url_foto_produk"), async (req, res) => {
  try {
    const body = JSON.parse(req.body.data);
    let fotoUrl = null;

    if (req.file) {
      const filename = `${Date.now()}_${req.file.originalname}`;
      fotoUrl = await uploadToStorage(req.file.path, filename);
    }

    const { data, error } = await supabase.from("produk").insert([
      { ...body, url_foto_produk: fotoUrl },
    ]);

    if (error) throw error;
    res.json({ message: "Produk ditambahkan", data });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Update endpoint PUT produk untuk support upload foto
app.put("/api/produk/:id", upload.single("url_foto_produk"), async (req, res) => {
  try {
    const { id } = req.params;
    let updateData;
    let fotoUrl = null;

    // Jika ada file yang diupload
    if (req.file) {
      const filename = `${Date.now()}_${req.file.originalname}`;
      fotoUrl = await uploadToStorage(req.file.path, filename);
    }

    // Jika body.data ada (dari FormData), parse JSON
    if (req.body.data) {
      updateData = JSON.parse(req.body.data);
      if (fotoUrl) {
        updateData.url_foto_produk = fotoUrl;
      }
    } else {
      // Jika body langsung (dari JSON request biasa)
      updateData = req.body;
      if (fotoUrl) {
        updateData.url_foto_produk = fotoUrl;
      }
    }

    const { data, error } = await supabase
      .from("produk")
      .update(updateData)
      .eq("id", id)
      .select();

    if (error) throw error;
    res.json({ message: "Produk diupdate", data });
  } catch (err) {
    console.error("Error updating produk:", err);
    res.status(500).json({ error: err.message });
  }
});

app.delete("/api/produk/:id", async (req, res) => {
  const { id } = req.params;
  const { error } = await supabase.from("produk").delete().eq("id", id);
  if (error) return res.status(400).json({ error });
  res.json({ message: "Produk dihapus" });
});


// ==========================================
// API CRUD TARGET PRODUK
// ==========================================

// GET - Ambil semua target produk
app.get("/api/target-produk", async (req, res) => {
  try {
    const { data, error } = await supabase
      .from("target_produk")
      .select("*")
      .order("id", { ascending: false });

    if (error) {
      console.error("❌ Supabase Error:", error);
      return res.status(400).json({ success: false, error: error.message });
    }

    console.log("✅ GET /api/target-produk - Berhasil:", data.length, "records");
    res.json(data);
  } catch (err) {
    console.error("🔥 Server Error:", err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

// GET - Ambil target produk by ID
app.get("/api/target-produk/:id", async (req, res) => {
  try {
    const { id } = req.params;

    const { data, error } = await supabase
      .from("target_produk")
      .select("*")
      .eq("id", id)
      .single();

    if (error) {
      console.error("❌ Supabase Error:", error);
      return res.status(400).json({ success: false, error: error.message });
    }

    if (!data) {
      return res.status(404).json({ success: false, error: "Target produk tidak ditemukan" });
    }

    console.log("✅ GET /api/target-produk/:id - Berhasil:", data);
    res.json(data);
  } catch (err) {
    console.error("🔥 Server Error:", err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

// GET - Ambil target produk by nama produk
app.get("/api/target-produk/nama/:nama_produk", async (req, res) => {
  try {
    const { nama_produk } = req.params;

    const { data, error } = await supabase
      .from("target_produk")
      .select("*")
      .eq("nama_produk", nama_produk)
      .single();

    if (error) {
      console.error("❌ Supabase Error:", error);
      return res.status(400).json({ success: false, error: error.message });
    }

    console.log("✅ GET /api/target-produk/nama/:nama_produk - Berhasil:", data);
    res.json(data);
  } catch (err) {
    console.error("🔥 Server Error:", err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

// POST - Tambah atau Update target produk (upsert)
app.post("/api/target-produk", async (req, res) => {
  try {
    const { nama_produk, target_harian, target_bulanan } = req.body;

    console.log("=========================================");
    console.log("🕒 [POST TARGET PRODUK]");
    console.log("🧾 Waktu:", new Date().toLocaleString());
    console.log("📦 Data Diterima:", req.body);
    console.log("=========================================");

    // Validasi input
    if (!nama_produk) {
      return res.status(400).json({ 
        success: false, 
        error: "nama_produk wajib diisi" 
      });
    }

    // Cek apakah target produk sudah ada
    const { data: existingData, error: checkError } = await supabase
      .from("target_produk")
      .select("*")
      .eq("nama_produk", nama_produk)
      .single();

    if (checkError && checkError.code !== 'PGRST116') { // PGRST116 = not found
      console.error("❌ Supabase Check Error:", checkError);
      return res.status(400).json({ success: false, error: checkError.message });
    }

    let result;

    if (existingData) {
      // Update existing target
      const { data, error } = await supabase
        .from("target_produk")
        .update({
          target_harian: target_harian || 0,
          target_bulanan: target_bulanan || 0,
          updated_at: new Date().toISOString(),
        })
        .eq("nama_produk", nama_produk)
        .select();

      if (error) {
        console.error("❌ Supabase Update Error:", error);
        return res.status(400).json({ success: false, error: error.message });
      }

      result = data;
      console.log("✅ Update Berhasil:", result);
      res.json({
        success: true,
        message: "Target produk berhasil diupdate",
        data: result,
      });
    } else {
      // Insert new target
      const { data, error } = await supabase
        .from("target_produk")
        .insert([
          {
            nama_produk,
            target_harian: target_harian || 0,
            target_bulanan: target_bulanan || 0,
          },
        ])
        .select();

      if (error) {
        console.error("❌ Supabase Insert Error:", error);
        return res.status(400).json({ success: false, error: error.message });
      }

      result = data;
      console.log("✅ Insert Berhasil:", result);
      res.json({
        success: true,
        message: "Target produk berhasil ditambahkan",
        data: result,
      });
    }

    console.log("=========================================");
  } catch (err) {
    console.error("🔥 Server Error di /api/target-produk:", err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

// PUT - Update target produk by ID
app.put("/api/target-produk/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { nama_produk, target_harian, target_bulanan } = req.body;

    console.log("=========================================");
    console.log("🕒 [UPDATE TARGET PRODUK]");
    console.log("🧾 Waktu:", new Date().toLocaleString());
    console.log("🆔 ID:", id);
    console.log("📦 Data Diterima:", req.body);
    console.log("=========================================");

    const updateData = {
      updated_at: new Date().toISOString(),
    };

    if (nama_produk !== undefined) updateData.nama_produk = nama_produk;
    if (target_harian !== undefined) updateData.target_harian = target_harian;
    if (target_bulanan !== undefined) updateData.target_bulanan = target_bulanan;

    const { data, error } = await supabase
      .from("target_produk")
      .update(updateData)
      .eq("id", id)
      .select();

    if (error) {
      console.error("❌ Supabase Update Error:", error);
      return res.status(400).json({ success: false, error: error.message });
    }

    if (!data || data.length === 0) {
      return res.status(404).json({ 
        success: false, 
        error: "Target produk tidak ditemukan" 
      });
    }

    console.log("✅ Update Berhasil:", data);
    console.log("=========================================");

    res.json({
      success: true,
      message: "Target produk berhasil diupdate",
      data,
    });
  } catch (err) {
    console.error("🔥 Server Error di /api/target-produk/:id:", err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

// DELETE - Hapus target produk by ID
app.delete("/api/target-produk/:id", async (req, res) => {
  try {
    const { id } = req.params;

    console.log("=========================================");
    console.log("🕒 [DELETE TARGET PRODUK]");
    console.log("🧾 Waktu:", new Date().toLocaleString());
    console.log("🆔 ID:", id);
    console.log("=========================================");

    const { data, error } = await supabase
      .from("target_produk")
      .delete()
      .eq("id", id)
      .select();

    if (error) {
      console.error("❌ Supabase Delete Error:", error);
      return res.status(400).json({ success: false, error: error.message });
    }

    if (!data || data.length === 0) {
      return res.status(404).json({ 
        success: false, 
        error: "Target produk tidak ditemukan" 
      });
    }

    console.log("✅ Delete Berhasil:", data);
    console.log("=========================================");

    res.json({
      success: true,
      message: "Target produk berhasil dihapus",
      data,
    });
  } catch (err) {
    console.error("🔥 Server Error di /api/target-produk/:id:", err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

// DELETE - Hapus target produk by nama produk
app.delete("/api/target-produk/nama/:nama_produk", async (req, res) => {
  try {
    const { nama_produk } = req.params;

    console.log("=========================================");
    console.log("🕒 [DELETE TARGET PRODUK BY NAMA]");
    console.log("🧾 Waktu:", new Date().toLocaleString());
    console.log("📦 Nama Produk:", nama_produk);
    console.log("=========================================");

    const { data, error } = await supabase
      .from("target_produk")
      .delete()
      .eq("nama_produk", nama_produk)
      .select();

    if (error) {
      console.error("❌ Supabase Delete Error:", error);
      return res.status(400).json({ success: false, error: error.message });
    }

    if (!data || data.length === 0) {
      return res.status(404).json({ 
        success: false, 
        error: "Target produk tidak ditemukan" 
      });
    }

    console.log("✅ Delete Berhasil:", data);
    console.log("=========================================");

    res.json({
      success: true,
      message: "Target produk berhasil dihapus",
      data,
    });
  } catch (err) {
    console.error("🔥 Server Error di /api/target-produk/nama/:nama_produk:", err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});


/* ============================================================
   📷 DATA KUNJUNGAN CRUD + Upload 3 Foto
============================================================ */
app.post(
  "/api/data-kunjungan",
  upload.fields([
    { name: "url_foto_kunjungan1" },
    { name: "url_foto_kunjungan2" },
    { name: "url_foto_kunjungan3" },
  ]),
  async (req, res) => {
    try {
      const body = req.body; // <-- langsung dapet data text dari FormData
      const uploadedUrls = {};

      for (let key of ["url_foto_kunjungan1", "url_foto_kunjungan2", "url_foto_kunjungan3"]) {
        if (req.files[key]?.[0]) {
          const file = req.files[key][0];
          const filename = `${Date.now()}_${file.originalname}`;
          uploadedUrls[key] = await uploadToStorage(file.path, filename);
        }
      }

      const { data, error } = await supabase
        .from("data_kunjungan")
        .insert([{ ...body, ...uploadedUrls }]);

      if (error) throw error;
      res.json({ message: "Data kunjungan berhasil dibuat", data });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }
);


app.get("/api/data-kunjungan", async (req, res) => {
  const { data, error } = await supabase.from("data_kunjungan").select("*, users(nama)");
  if (error) return res.status(400).json({ error });
  res.json(data);
});

/* ============================================================
   🚚 DATA ORDER CRUD + Upload Foto
============================================================ */

app.post("/api/upload-pickup-photo", upload.single("foto_pickup"), async (req, res) => {
  try {
    const { order_id, driver_id } = req.body;

    if (!order_id) return res.status(400).json({ error: "order_id wajib diisi" });
    if (!req.file) return res.status(400).json({ error: "File foto_pickup wajib diunggah" });

    // Upload foto ke Supabase Storage
    const filename = `${Date.now()}_${req.file.originalname}`;
    const fotoUrl = await uploadToStorage(req.file.path, filename);

    // Update status dan foto di tabel data_order
    const { data, error } = await supabase
      .from("data_order")
      .update({
        url_foto_pickup: fotoUrl,
        driver_kirim: driver_id ? Number(driver_id) : null,
        status_kirim: "Sedang dikirim",
      })
      .eq("id", order_id)
      .select();

    if (error) throw error;

    res.json({
      success: true,
      message: "Foto pickup berhasil diupload dan status diperbarui",
      fotoUrl,
      data,
    });
  } catch (err) {
    console.error("❌ Upload error:", err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

// =====================
// 📦 Upload Laporan Foto
// =====================
app.post("/api/upload-laporan-photos", upload.any(), async (req, res) => {
  try {
    const { order_id, type } = req.body;

    if (!order_id) {
      return res.status(400).json({ error: "order_id wajib diisi" });
    }

    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ error: "File foto wajib diunggah" });
    }

    const uploadedUrls = [];

    // 🔹 Upload semua foto ke Supabase Storage
    for (const file of req.files) {
      const filename = `${Date.now()}_${file.originalname}`;
      const fileUrl = await uploadToStorage(file.path, filename);
      uploadedUrls.push(fileUrl);
    }

    // 🔹 Update ke tabel data_order sesuai jenis laporan
    let updateData = {};
    if (type === "pengiriman") {
      updateData = {
        status_kirim: "Selesai",
        url_foto_pengiriman: uploadedUrls, // simpan array URL foto
      };
    } else if (type === "pembayaran") {
      updateData = {
        status_bayar: "Sudah bayar",
        url_foto_bukti_pembayaran: uploadedUrls[0], // satu file saja
      };
    }

    const { data, error } = await supabase
      .from("data_order")
      .update(updateData)
      .eq("id", order_id)
      .select();

    if (error) throw error;

    res.json({
      success: true,
      message: "Foto laporan berhasil diupload dan data diperbarui",
      urls: uploadedUrls,
      data,
    });
  } catch (err) {
    console.error("❌ Upload laporan error:", err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});


app.post("/api/data-order", upload.single("url_foto"), async (req, res) => {
  try {
    const body = req.body;
    let fotoUrl = null;

    if (req.file) {
      const filename = `${Date.now()}_${req.file.originalname}`;
      fotoUrl = await uploadToStorage(req.file.path, filename);
    }

    const { data, error } = await supabase.from("data_order").insert([
      {
        user_id: body.user_id,
        url_foto: fotoUrl,
        nama_toko: body.nama_toko,
        lokasi_toko: body.lokasi_toko,
        longitude: body.longitude,
        latitude: body.latitude,
        nama_pemilik: body.nama_pemilik,
        no_hp_pemilik: body.no_hp_pemilik,
        status_kirim: "Belum dikirim",
        driver_kirim: null,
        metode_bayar: body.metode_bayar,
        pilihan_bayar: body.pilihan_bayar,
        total_biaya_order: body.total_biaya_order,
        status_bayar: "Belum bayar",
        keterangan: body.keterangan,
        produk: JSON.parse(body.produk), // JSON string dikirim dari frontend
      },
    ]);

    if (error) throw error;
    res.json({ message: "Order berhasil disimpan", data });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get("/api/data-order", async (req, res) => {
  const { data, error } = await supabase.from("data_order").select("*, users(nama)");
  if (error) return res.status(400).json({ error });
  res.json(data);
});

app.get("/api/data-order/:id", async (req, res) => {
  const { id } = req.params;

  const { data, error } = await supabase
    .from("data_order")
    .select("*, users(nama)")
    .eq("id", id)
    .single(); // ambil satu baris saja

  if (error) return res.status(400).json({ error });
  res.json(data);
});


app.put("/api/data-order/:id", async (req, res) => {
  try {
    const { id } = req.params;

    console.log("=========================================");
    console.log("🕒 [UPDATE DATA ORDER]");
    console.log("🧾 Waktu:", new Date().toLocaleString());
    console.log("🆔 ID Order:", id);
    console.log("📦 Data Diterima:", req.body);
    console.log("=========================================");

    const { data, error } = await supabase
      .from("data_order")
      .update(req.body)
      .eq("id", id)
      .select();

    if (error) {
      console.error("❌ Supabase Update Error:", error);
      return res.status(400).json({ success: false, error: error.message });
    }

    console.log("✅ Update Berhasil, hasil dari Supabase:");
    console.log(JSON.stringify(data, null, 2));
    console.log("=========================================");

    res.json({
      success: true,
      message: "Order berhasil diupdate",
      data,
    });
  } catch (err) {
    console.error("🔥 Server Error di /api/data-order/:id:", err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});


app.delete("/api/data-order/:id", async (req, res) => {
  const { id } = req.params;
  const { error } = await supabase.from("data_order").delete().eq("id", id);
  if (error) return res.status(400).json({ error });
  res.json({ message: "Order dihapus" });
});

/* ============================================================
   📢 PENGUMUMAN CRUD
============================================================ */
app.get("/api/pengumuman", async (req, res) => {
  const { data, error } = await supabase.from("pengumuman").select("*, users(nama)");
  if (error) return res.status(400).json({ error });
  res.json(data);
});

app.post("/api/pengumuman", async (req, res) => {
  const { data, error } = await supabase.from("pengumuman").insert([req.body]);
  if (error) return res.status(400).json({ error });
  res.json({ message: "Pengumuman dibuat", data });
});

app.put("/api/pengumuman/:id", async (req, res) => {
  const { id } = req.params;
  const { data, error } = await supabase.from("pengumuman").update(req.body).eq("id", id);
  if (error) return res.status(400).json({ error });
  res.json({ message: "Pengumuman diupdate", data });
});

app.delete("/api/pengumuman/:id", async (req, res) => {
  const { id } = req.params;
  const { error } = await supabase.from("pengumuman").delete().eq("id", id);
  if (error) return res.status(400).json({ error });
  res.json({ message: "Pengumuman dihapus" });
});


/* ============================================================
   💰 RIWAYAT PEMBAYARAN CRUD
============================================================ */

// GET - Ambil semua riwayat pembayaran
app.get("/api/riwayat-pembayaran", async (req, res) => {
  try {
    const { data, error } = await supabase
      .from("riwayat_pembayaran")
      .select(`
        *,
        users:driver_id(nama, no_telpon),
        data_order:order_id(nama_toko, total_biaya_order)
      `)
      .order("tanggal_bayar", { ascending: false });

    if (error) {
      console.error("❌ Supabase Error:", error);
      return res.status(400).json({ success: false, error: error.message });
    }

    console.log("✅ GET /api/riwayat-pembayaran - Berhasil:", data.length, "records");
    res.json(data);
  } catch (err) {
    console.error("🔥 Server Error:", err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

// GET - Ambil riwayat pembayaran by order_id
app.get("/api/riwayat-pembayaran/order/:order_id", async (req, res) => {
  try {
    const { order_id } = req.params;

    const { data, error } = await supabase
      .from("riwayat_pembayaran")
      .select(`
        *,
        users:driver_id(nama, no_telpon)
      `)
      .eq("order_id", order_id)
      .order("tanggal_bayar", { ascending: false });

    if (error) {
      console.error("❌ Supabase Error:", error);
      return res.status(400).json({ success: false, error: error.message });
    }

    console.log("✅ GET /api/riwayat-pembayaran/order/:order_id - Berhasil:", data);
    res.json(data);
  } catch (err) {
    console.error("🔥 Server Error:", err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

// GET - Ambil riwayat pembayaran by driver_id
app.get("/api/riwayat-pembayaran/driver/:driver_id", async (req, res) => {
  try {
    const { driver_id } = req.params;

    const { data, error } = await supabase
      .from("riwayat_pembayaran")
      .select(`
        *,
        data_order:order_id(nama_toko, total_biaya_order, status_bayar)
      `)
      .eq("driver_id", driver_id)
      .order("tanggal_bayar", { ascending: false });

    if (error) {
      console.error("❌ Supabase Error:", error);
      return res.status(400).json({ success: false, error: error.message });
    }

    console.log("✅ GET /api/riwayat-pembayaran/driver/:driver_id - Berhasil:", data);
    res.json(data);
  } catch (err) {
    console.error("🔥 Server Error:", err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

// POST - Tambah riwayat pembayaran dan update status order
app.post("/api/riwayat-pembayaran", async (req, res) => {
  try {
    const { order_id, driver_id, jumlah_dibayar, status_bayar, catatan } = req.body;

    console.log("=========================================");
    console.log("🕒 [POST RIWAYAT PEMBAYARAN]");
    console.log("🧾 Waktu:", new Date().toLocaleString());
    console.log("📦 Data Diterima:", req.body);
    console.log("=========================================");

    // Validasi input
    if (!order_id || !driver_id || !status_bayar) {
      return res.status(400).json({ 
        success: false, 
        error: "order_id, driver_id, dan status_bayar wajib diisi" 
      });
    }

    // Insert riwayat pembayaran
    const { data: riwayatData, error: riwayatError } = await supabase
      .from("riwayat_pembayaran")
      .insert([
        {
          order_id: parseInt(order_id),
          driver_id: parseInt(driver_id),
          jumlah_dibayar: parseFloat(jumlah_dibayar) || 0,
          status_bayar,
          catatan: catatan || null,
        },
      ])
      .select();

    if (riwayatError) {
      console.error("❌ Supabase Insert Riwayat Error:", riwayatError);
      return res.status(400).json({ success: false, error: riwayatError.message });
    }

    // Hitung total terbayar
    const { data: allPayments, error: sumError } = await supabase
      .from("riwayat_pembayaran")
      .select("jumlah_dibayar")
      .eq("order_id", order_id);

    if (sumError) {
      console.error("❌ Error menghitung total:", sumError);
    }

    const totalTerbayar = allPayments?.reduce(
      (sum, payment) => sum + parseFloat(payment.jumlah_dibayar || 0), 
      0
    ) || 0;

    // Update data_order dengan status_bayar dan total_terbayar
    const { data: orderData, error: orderError } = await supabase
      .from("data_order")
      .update({
        status_bayar,
        total_terbayar: totalTerbayar,
        last_update: new Date().toISOString(),
      })
      .eq("id", order_id)
      .select();

    if (orderError) {
      console.error("❌ Supabase Update Order Error:", orderError);
      return res.status(400).json({ success: false, error: orderError.message });
    }

    console.log("✅ Insert Riwayat Berhasil:", riwayatData);
    console.log("✅ Update Order Berhasil:", orderData);
    console.log("💰 Total Terbayar:", totalTerbayar);
    console.log("=========================================");

    res.json({
      success: true,
      message: "Pembayaran berhasil dicatat",
      riwayat: riwayatData,
      order: orderData,
      total_terbayar: totalTerbayar,
    });
  } catch (err) {
    console.error("🔥 Server Error di /api/riwayat-pembayaran:", err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

// PUT - Update riwayat pembayaran by ID
app.put("/api/riwayat-pembayaran/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { jumlah_dibayar, status_bayar, catatan } = req.body;

    console.log("=========================================");
    console.log("🕒 [UPDATE RIWAYAT PEMBAYARAN]");
    console.log("🧾 Waktu:", new Date().toLocaleString());
    console.log("🆔 ID:", id);
    console.log("📦 Data Diterima:", req.body);
    console.log("=========================================");

    const updateData = {};
    if (jumlah_dibayar !== undefined) updateData.jumlah_dibayar = parseFloat(jumlah_dibayar);
    if (status_bayar !== undefined) updateData.status_bayar = status_bayar;
    if (catatan !== undefined) updateData.catatan = catatan;

    const { data, error } = await supabase
      .from("riwayat_pembayaran")
      .update(updateData)
      .eq("id", id)
      .select();

    if (error) {
      console.error("❌ Supabase Update Error:", error);
      return res.status(400).json({ success: false, error: error.message });
    }

    if (!data || data.length === 0) {
      return res.status(404).json({ 
        success: false, 
        error: "Riwayat pembayaran tidak ditemukan" 
      });
    }

    console.log("✅ Update Berhasil:", data);
    console.log("=========================================");

    res.json({
      success: true,
      message: "Riwayat pembayaran berhasil diupdate",
      data,
    });
  } catch (err) {
    console.error("🔥 Server Error di /api/riwayat-pembayaran/:id:", err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

// DELETE - Hapus riwayat pembayaran by ID
app.delete("/api/riwayat-pembayaran/:id", async (req, res) => {
  try {
    const { id } = req.params;

    console.log("=========================================");
    console.log("🕒 [DELETE RIWAYAT PEMBAYARAN]");
    console.log("🧾 Waktu:", new Date().toLocaleString());
    console.log("🆔 ID:", id);
    console.log("=========================================");

    const { data, error } = await supabase
      .from("riwayat_pembayaran")
      .delete()
      .eq("id", id)
      .select();

    if (error) {
      console.error("❌ Supabase Delete Error:", error);
      return res.status(400).json({ success: false, error: error.message });
    }

    if (!data || data.length === 0) {
      return res.status(404).json({ 
        success: false, 
        error: "Riwayat pembayaran tidak ditemukan" 
      });
    }

    console.log("✅ Delete Berhasil:", data);
    console.log("=========================================");

    res.json({
      success: true,
      message: "Riwayat pembayaran berhasil dihapus",
      data,
    });
  } catch (err) {
    console.error("🔥 Server Error di /api/riwayat-pembayaran/:id:", err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

// GET - Ambil collecting hari ini by driver
app.get("/api/riwayat-pembayaran/driver/:driver_id/today", async (req, res) => {
  try {
    const { driver_id } = req.params;
    const today = new Date().toISOString().split('T')[0];

    const { data, error } = await supabase
      .from("riwayat_pembayaran")
      .select(`
        *,
        data_order:order_id(nama_toko, nama_pemilik, total_biaya_order, status_bayar)
      `)
      .eq("driver_id", driver_id)
      .eq("tanggal_collecting", today)
      .order("waktu_collecting", { ascending: false });

    if (error) {
      console.error("❌ Supabase Error:", error);
      return res.status(400).json({ success: false, error: error.message });
    }

    // Hitung total collecting hari ini
    const totalToday = data.reduce((sum, item) => sum + parseFloat(item.jumlah_dibayar || 0), 0);

    console.log("✅ GET collecting today - Total:", totalToday);
    res.json({
      success: true,
      data,
      total_collecting_today: totalToday,
      jumlah_transaksi: data.length,
    });
  } catch (err) {
    console.error("🔥 Server Error:", err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});


// GET - Ambil collecting by range tanggal
app.get("/api/riwayat-pembayaran/driver/:driver_id/range", async (req, res) => {
  try {
    const { driver_id } = req.params;
    const { start_date, end_date } = req.query;

    let query = supabase
      .from("riwayat_pembayaran")
      .select(`
        *,
        data_order:order_id(nama_toko, nama_pemilik, total_biaya_order, status_bayar)
      `)
      .eq("driver_id", driver_id);

    if (start_date) {
      query = query.gte("tanggal_collecting", start_date);
    }
    if (end_date) {
      query = query.lte("tanggal_collecting", end_date);
    }

    const { data, error } = await query.order("tanggal_collecting", { ascending: false });

    if (error) {
      console.error("❌ Supabase Error:", error);
      return res.status(400).json({ success: false, error: error.message });
    }

    // Hitung total
    const total = data.reduce((sum, item) => sum + parseFloat(item.jumlah_dibayar || 0), 0);

    res.json({
      success: true,
      data,
      total_collecting: total,
      jumlah_transaksi: data.length,
    });
  } catch (err) {
    console.error("🔥 Server Error:", err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

// UPDATE POST endpoint - tambah metode pembayaran
app.post("/api/riwayat-pembayaran", async (req, res) => {
  try {
    const { 
      order_id, 
      driver_id, 
      jumlah_dibayar, 
      status_bayar, 
      catatan,
      tanggal_collecting,
      metode_pembayaran 
    } = req.body;

    console.log("=========================================");
    console.log("🕒 [POST RIWAYAT PEMBAYARAN - COLLECTING]");
    console.log("🧾 Waktu:", new Date().toLocaleString());
    console.log("📦 Data Diterima:", req.body);
    console.log("=========================================");

    // Validasi input
    if (!order_id || !driver_id) {
      return res.status(400).json({ 
        success: false, 
        error: "order_id dan driver_id wajib diisi" 
      });
    }

    if (!jumlah_dibayar || parseFloat(jumlah_dibayar) <= 0) {
      return res.status(400).json({ 
        success: false, 
        error: "Jumlah pembayaran harus lebih dari 0" 
      });
    }

    // Insert riwayat pembayaran
    const { data: riwayatData, error: riwayatError } = await supabase
      .from("riwayat_pembayaran")
      .insert([
        {
          order_id: parseInt(order_id),
          driver_id: parseInt(driver_id),
          jumlah_dibayar: parseFloat(jumlah_dibayar),
          status_bayar: status_bayar || 'Cicilan',
          catatan: catatan || null,
          tanggal_collecting: tanggal_collecting || new Date().toISOString().split('T')[0],
          waktu_collecting: new Date().toTimeString().split(' ')[0],
          metode_pembayaran: metode_pembayaran || 'tunai',
        },
      ])
      .select();

    if (riwayatError) {
      console.error("❌ Supabase Insert Riwayat Error:", riwayatError);
      return res.status(400).json({ success: false, error: riwayatError.message });
    }

    // Hitung total terbayar
    const { data: allPayments, error: sumError } = await supabase
      .from("riwayat_pembayaran")
      .select("jumlah_dibayar")
      .eq("order_id", order_id);

    if (sumError) {
      console.error("❌ Error menghitung total:", sumError);
    }

    const totalTerbayar = allPayments?.reduce(
      (sum, payment) => sum + parseFloat(payment.jumlah_dibayar || 0), 
      0
    ) || 0;

    // Ambil data order untuk cek total biaya
    const { data: orderInfo } = await supabase
      .from("data_order")
      .select("total_biaya_order")
      .eq("id", order_id)
      .single();

    // Tentukan status bayar otomatis
    let finalStatusBayar = status_bayar || 'Cicilan';
    if (orderInfo && totalTerbayar >= parseFloat(orderInfo.total_biaya_order)) {
      finalStatusBayar = 'Sudah bayar';
    }

    // Update data_order dengan status_bayar dan total_terbayar
    const { data: orderData, error: orderError } = await supabase
      .from("data_order")
      .update({
        status_bayar: finalStatusBayar,
        total_terbayar: totalTerbayar,
        last_update: new Date().toISOString(),
      })
      .eq("id", order_id)
      .select();

    if (orderError) {
      console.error("❌ Supabase Update Order Error:", orderError);
      return res.status(400).json({ success: false, error: orderError.message });
    }

    console.log("✅ Insert Riwayat Collecting Berhasil:", riwayatData);
    console.log("✅ Update Order Berhasil:", orderData);
    console.log("💰 Total Terbayar:", totalTerbayar);
    console.log("📊 Status Bayar:", finalStatusBayar);
    console.log("=========================================");

    res.json({
      success: true,
      message: "Collecting berhasil dicatat",
      riwayat: riwayatData,
      order: orderData,
      total_terbayar: totalTerbayar,
      status_bayar: finalStatusBayar,
    });
  } catch (err) {
    console.error("🔥 Server Error di /api/riwayat-pembayaran:", err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

/* ============================================================
   💳 KONFIGURASI METODE PEMBAYARAN PER USER
============================================================ */

// ==========================================
// GET - Ambil semua metode pembayaran master
// ==========================================

// Test endpoint - tambahkan sebelum endpoint lainnya

app.post("/api/user-payment-config/initialize-all", async (req, res) => {
  try {
    console.log("=========================================");
    console.log("🕒 [INITIALIZE ALL USERS PAYMENT CONFIG]");
    console.log("🧾 Waktu:", new Date().toLocaleString());
    console.log("=========================================");

    // Get all users
    const { data: allUsers, error: usersError } = await supabase
      .from("users")
      .select("id, nama");

    if (usersError) {
      return res.status(400).json({ 
        success: false, 
        error: usersError.message 
      });
    }

    console.log(`📋 Found ${allUsers.length} users`);

    let totalMetodeCreated = 0;
    let totalJadwalCreated = 0;
    const results = [];

    // Get master data once
    const { data: masterMetode } = await supabase
      .from("metode_pembayaran_master")
      .select("metode_pembayaran");

    const { data: masterJadwal } = await supabase
      .from("jadwal_pembayaran_master")
      .select("kode_jadwal");

    // Loop through each user
    for (const user of allUsers) {
      console.log(`\n👤 Processing user: ${user.nama} (ID: ${user.id})`);

      // Check existing config
      const { data: existingMetode } = await supabase
        .from("user_metode_pembayaran")
        .select("*")
        .eq("user_id", user.id);

      const { data: existingJadwal } = await supabase
        .from("user_jadwal_pembayaran")
        .select("*")
        .eq("user_id", user.id);

      let metodeCreated = 0;
      let jadwalCreated = 0;

      // Insert metode pembayaran jika belum ada
      if (!existingMetode || existingMetode.length === 0) {
        if (masterMetode && masterMetode.length > 0) {
          const metodeInserts = masterMetode.map(m => ({
            user_id: user.id,
            metode_pembayaran: m.metode_pembayaran,
            is_active: true,
          }));

          const { data: insertedMetode, error: metodeError } = await supabase
            .from("user_metode_pembayaran")
            .insert(metodeInserts)
            .select();

          if (!metodeError && insertedMetode) {
            metodeCreated = insertedMetode.length;
            totalMetodeCreated += metodeCreated;
          }
        }
      }

      // Insert jadwal pembayaran jika belum ada
      if (!existingJadwal || existingJadwal.length === 0) {
        if (masterJadwal && masterJadwal.length > 0) {
          const jadwalInserts = masterJadwal.map(j => ({
            user_id: user.id,
            kode_jadwal: j.kode_jadwal,
            is_active: true,
          }));

          const { data: insertedJadwal, error: jadwalError } = await supabase
            .from("user_jadwal_pembayaran")
            .insert(jadwalInserts)
            .select();

          if (!jadwalError && insertedJadwal) {
            jadwalCreated = insertedJadwal.length;
            totalJadwalCreated += jadwalCreated;
          }
        }
      }

      results.push({
        user_id: user.id,
        user_name: user.nama,
        metode_created: metodeCreated,
        jadwal_created: jadwalCreated,
      });

      console.log(`   ✅ Metode: ${metodeCreated}, Jadwal: ${jadwalCreated}`);
    }

    console.log("\n=========================================");
    console.log("📊 SUMMARY:");
    console.log(`   Total users processed: ${allUsers.length}`);
    console.log(`   Total metode created: ${totalMetodeCreated}`);
    console.log(`   Total jadwal created: ${totalJadwalCreated}`);
    console.log("=========================================");

    res.json({ 
      success: true, 
      message: "Konfigurasi pembayaran berhasil diinisialisasi untuk semua user",
      summary: {
        total_users: allUsers.length,
        total_metode_created: totalMetodeCreated,
        total_jadwal_created: totalJadwalCreated,
      },
      details: results,
    });
  } catch (err) {
    console.error("❌ Error:", err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});


app.get("/api/test-payment-tables", async (req, res) => {
  try {
    console.log("🧪 Testing payment configuration tables...");
    
    // Test 1: metode_pembayaran_master
    const { data: metodeData, error: metodeError } = await supabase
      .from("metode_pembayaran_master")
      .select("*")
      .limit(5);
    
    if (metodeError) {
      return res.json({
        success: false,
        test: "metode_pembayaran_master",
        error: metodeError.message
      });
    }

    // Test 2: jadwal_pembayaran_master
    const { data: jadwalData, error: jadwalError } = await supabase
      .from("jadwal_pembayaran_master")
      .select("*")
      .limit(5);
    
    if (jadwalError) {
      return res.json({
        success: false,
        test: "jadwal_pembayaran_master",
        error: jadwalError.message
      });
    }

    // Test 3: user_metode_pembayaran
    const { data: userMetodeData, error: userMetodeError } = await supabase
      .from("user_metode_pembayaran")
      .select("*")
      .limit(5);
    
    if (userMetodeError) {
      return res.json({
        success: false,
        test: "user_metode_pembayaran",
        error: userMetodeError.message
      });
    }

    // Test 4: user_jadwal_pembayaran
    const { data: userJadwalData, error: userJadwalError } = await supabase
      .from("user_jadwal_pembayaran")
      .select("*")
      .limit(5);
    
    if (userJadwalError) {
      return res.json({
        success: false,
        test: "user_jadwal_pembayaran",
        error: userJadwalError.message
      });
    }

    res.json({
      success: true,
      message: "All tables accessible",
      tables: {
        metode_pembayaran_master: metodeData.length,
        jadwal_pembayaran_master: jadwalData.length,
        user_metode_pembayaran: userMetodeData.length,
        user_jadwal_pembayaran: userJadwalData.length,
      },
      sample_data: {
        metode: metodeData[0],
        jadwal: jadwalData[0],
      }
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err.message,
      stack: err.stack
    });
  }
});


app.get("/api/metode-pembayaran-master", async (req, res) => {
  try {
    const { data, error } = await supabase
      .from("metode_pembayaran_master")
      .select("*")
      .order("urutan", { ascending: true });

    if (error) throw error;
    res.json({ success: true, data });
  } catch (err) {
    console.error("❌ Error:", err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

// ==========================================
// GET - Ambil metode pembayaran aktif untuk user tertentu
// ==========================================
app.get("/api/user-metode-pembayaran/:user_id", async (req, res) => {
  try {
    const { user_id } = req.params;

    const { data, error } = await supabase
      .from("user_metode_pembayaran")
      .select(`
        *,
        metode_pembayaran_master!inner(
          metode_pembayaran,
          nama_display,
          deskripsi,
          icon,
          urutan
        )
      `)
      .eq("user_id", user_id)
      .eq("is_active", true)
      .order("metode_pembayaran_master(urutan)", { ascending: true });

    if (error) throw error;

    // Format response agar lebih mudah digunakan di frontend
    const formattedData = data.map(item => ({
      id: item.id,
      user_id: item.user_id,
      metode_pembayaran: item.metode_pembayaran,
      is_active: item.is_active,
      catatan: item.catatan,
      nama_display: item.metode_pembayaran_master.nama_display,
      deskripsi: item.metode_pembayaran_master.deskripsi,
      icon: item.metode_pembayaran_master.icon,
    }));

    res.json({ success: true, data: formattedData });
  } catch (err) {
    console.error("❌ Error:", err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

// ==========================================
// GET - Ambil SEMUA metode pembayaran untuk user (termasuk yang inactive)
// ==========================================
app.get("/api/user-metode-pembayaran/:user_id/all", async (req, res) => {
  try {
    const { user_id } = req.params;

    const { data, error } = await supabase
      .from("user_metode_pembayaran")
      .select(`
        *,
        metode_pembayaran_master!inner(
          metode_pembayaran,
          nama_display,
          deskripsi,
          icon,
          urutan
        )
      `)
      .eq("user_id", user_id)
      .order("metode_pembayaran_master(urutan)", { ascending: true });

    if (error) throw error;

    const formattedData = data.map(item => ({
      id: item.id,
      user_id: item.user_id,
      metode_pembayaran: item.metode_pembayaran,
      is_active: item.is_active,
      catatan: item.catatan,
      nama_display: item.metode_pembayaran_master.nama_display,
      deskripsi: item.metode_pembayaran_master.deskripsi,
      icon: item.metode_pembayaran_master.icon,
    }));

    res.json({ success: true, data: formattedData });
  } catch (err) {
    console.error("❌ Error:", err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

// ==========================================
// PUT - Update status aktif/nonaktif metode pembayaran user
// ==========================================
app.put("/api/user-metode-pembayaran/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { is_active, catatan } = req.body;

    console.log("=========================================");
    console.log("🕒 [UPDATE USER METODE PEMBAYARAN]");
    console.log("🧾 Waktu:", new Date().toLocaleString());
    console.log("🆔 ID:", id);
    console.log("📦 Data Diterima:", req.body);
    console.log("=========================================");

    const updateData = {};
    if (is_active !== undefined) updateData.is_active = is_active;
    if (catatan !== undefined) updateData.catatan = catatan;

    const { data, error } = await supabase
      .from("user_metode_pembayaran")
      .update(updateData)
      .eq("id", id)
      .select();

    if (error) throw error;

    console.log("✅ Update Berhasil:", data);
    res.json({ success: true, message: "Konfigurasi berhasil diupdate", data });
  } catch (err) {
    console.error("❌ Error:", err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

// ==========================================
// POST - Bulk update metode pembayaran user (untuk settings)
// ==========================================
app.post("/api/user-metode-pembayaran/:user_id/bulk-update", async (req, res) => {
  try {
    const { user_id } = req.params;
    const { configurations } = req.body; // Array of {metode_pembayaran, is_active}

    console.log("=========================================");
    console.log("🕒 [BULK UPDATE USER METODE PEMBAYARAN]");
    console.log("🧾 Waktu:", new Date().toLocaleString());
    console.log("👤 User ID:", user_id);
    console.log("📦 Configurations:", configurations);
    console.log("=========================================");

    if (!Array.isArray(configurations)) {
      return res.status(400).json({ 
        success: false, 
        error: "configurations harus berupa array" 
      });
    }

    const results = [];
    for (const config of configurations) {
      const { metode_pembayaran, is_active } = config;

      const { data, error } = await supabase
        .from("user_metode_pembayaran")
        .update({ is_active })
        .eq("user_id", user_id)
        .eq("metode_pembayaran", metode_pembayaran)
        .select();

      if (error) {
        console.error(`❌ Error updating ${metode_pembayaran}:`, error);
        continue;
      }

      results.push(data[0]);
    }

    console.log("✅ Bulk Update Berhasil:", results.length, "records");
    res.json({ 
      success: true, 
      message: "Konfigurasi berhasil diupdate", 
      data: results 
    });
  } catch (err) {
    console.error("❌ Error:", err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

/* ============================================================
   📅 KONFIGURASI JADWAL PEMBAYARAN PER USER
============================================================ */

// ==========================================
// GET - Ambil semua jadwal pembayaran master
// ==========================================
app.get("/api/jadwal-pembayaran-master", async (req, res) => {
  try {
    const { data, error } = await supabase
      .from("jadwal_pembayaran_master")
      .select("*")
      .order("urutan", { ascending: true });

    if (error) throw error;
    res.json({ success: true, data });
  } catch (err) {
    console.error("❌ Error:", err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

// ==========================================
// GET - Ambil jadwal pembayaran aktif untuk user tertentu
// ==========================================
app.get("/api/user-jadwal-pembayaran/:user_id", async (req, res) => {
  try {
    const { user_id } = req.params;

    const { data, error } = await supabase
      .from("user_jadwal_pembayaran")
      .select(`
        *,
        jadwal_pembayaran_master!inner(
          kode_jadwal,
          nama_display,
          durasi_hari,
          deskripsi,
          urutan
        )
      `)
      .eq("user_id", user_id)
      .eq("is_active", true)
      .order("jadwal_pembayaran_master(urutan)", { ascending: true });

    if (error) throw error;

    const formattedData = data.map(item => ({
      id: item.id,
      user_id: item.user_id,
      kode_jadwal: item.kode_jadwal,
      is_active: item.is_active,
      catatan: item.catatan,
      nama_display: item.jadwal_pembayaran_master.nama_display,
      durasi_hari: item.jadwal_pembayaran_master.durasi_hari,
      deskripsi: item.jadwal_pembayaran_master.deskripsi,
    }));

    res.json({ success: true, data: formattedData });
  } catch (err) {
    console.error("❌ Error:", err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

// ==========================================
// GET - Ambil SEMUA jadwal pembayaran untuk user (termasuk yang inactive)
// ==========================================
app.get("/api/user-jadwal-pembayaran/:user_id/all", async (req, res) => {
  try {
    const { user_id } = req.params;

    const { data, error } = await supabase
      .from("user_jadwal_pembayaran")
      .select(`
        *,
        jadwal_pembayaran_master!inner(
          kode_jadwal,
          nama_display,
          durasi_hari,
          deskripsi,
          urutan
        )
      `)
      .eq("user_id", user_id)
      .order("jadwal_pembayaran_master(urutan)", { ascending: true });

    if (error) throw error;

    const formattedData = data.map(item => ({
      id: item.id,
      user_id: item.user_id,
      kode_jadwal: item.kode_jadwal,
      is_active: item.is_active,
      catatan: item.catatan,
      nama_display: item.jadwal_pembayaran_master.nama_display,
      durasi_hari: item.jadwal_pembayaran_master.durasi_hari,
      deskripsi: item.jadwal_pembayaran_master.deskripsi,
    }));

    res.json({ success: true, data: formattedData });
  } catch (err) {
    console.error("❌ Error:", err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

// ==========================================
// PUT - Update status aktif/nonaktif jadwal pembayaran user
// ==========================================
app.put("/api/user-jadwal-pembayaran/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { is_active, catatan } = req.body;

    console.log("=========================================");
    console.log("🕒 [UPDATE USER JADWAL PEMBAYARAN]");
    console.log("🧾 Waktu:", new Date().toLocaleString());
    console.log("🆔 ID:", id);
    console.log("📦 Data Diterima:", req.body);
    console.log("=========================================");

    const updateData = {};
    if (is_active !== undefined) updateData.is_active = is_active;
    if (catatan !== undefined) updateData.catatan = catatan;

    const { data, error } = await supabase
      .from("user_jadwal_pembayaran")
      .update(updateData)
      .eq("id", id)
      .select();

    if (error) throw error;

    console.log("✅ Update Berhasil:", data);
    res.json({ success: true, message: "Konfigurasi berhasil diupdate", data });
  } catch (err) {
    console.error("❌ Error:", err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

// ==========================================
// POST - Bulk update jadwal pembayaran user (untuk settings)
// ==========================================
app.post("/api/user-jadwal-pembayaran/:user_id/bulk-update", async (req, res) => {
  try {
    const { user_id } = req.params;
    const { configurations } = req.body; // Array of {kode_jadwal, is_active}

    console.log("=========================================");
    console.log("🕒 [BULK UPDATE USER JADWAL PEMBAYARAN]");
    console.log("🧾 Waktu:", new Date().toLocaleString());
    console.log("👤 User ID:", user_id);
    console.log("📦 Configurations:", configurations);
    console.log("=========================================");

    if (!Array.isArray(configurations)) {
      return res.status(400).json({ 
        success: false, 
        error: "configurations harus berupa array" 
      });
    }

    const results = [];
    for (const config of configurations) {
      const { kode_jadwal, is_active } = config;

      const { data, error } = await supabase
        .from("user_jadwal_pembayaran")
        .update({ is_active })
        .eq("user_id", user_id)
        .eq("kode_jadwal", kode_jadwal)
        .select();

      if (error) {
        console.error(`❌ Error updating ${kode_jadwal}:`, error);
        continue;
      }

      results.push(data[0]);
    }

    console.log("✅ Bulk Update Berhasil:", results.length, "records");
    res.json({ 
      success: true, 
      message: "Konfigurasi berhasil diupdate", 
      data: results 
    });
  } catch (err) {
    console.error("❌ Error:", err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

// ==========================================
// POST - Manual create konfigurasi untuk user existing (jika diperlukan)
// ==========================================
app.post("/api/user-payment-config/initialize/:user_id", async (req, res) => {
  try {
    const { user_id } = req.params;

    console.log("=========================================");
    console.log("🕒 [INITIALIZE USER PAYMENT CONFIG]");
    console.log("👤 User ID:", user_id);
    console.log("=========================================");

    // Check if user exists
    const { data: userData, error: userError } = await supabase
      .from("users")
      .select("id")
      .eq("id", user_id)
      .single();

    if (userError || !userData) {
      return res.status(404).json({ 
        success: false, 
        error: "User tidak ditemukan" 
      });
    }

    // Check existing config
    const { data: existingMetode } = await supabase
      .from("user_metode_pembayaran")
      .select("*")
      .eq("user_id", user_id);

    const { data: existingJadwal } = await supabase
      .from("user_jadwal_pembayaran")
      .select("*")
      .eq("user_id", user_id);

    // Insert metode pembayaran jika belum ada
    if (!existingMetode || existingMetode.length === 0) {
      const { data: masterMetode } = await supabase
        .from("metode_pembayaran_master")
        .select("metode_pembayaran");

      const metodeInserts = masterMetode.map(m => ({
        user_id: parseInt(user_id),
        metode_pembayaran: m.metode_pembayaran,
        is_active: true,
      }));

      await supabase.from("user_metode_pembayaran").insert(metodeInserts);
    }

    // Insert jadwal pembayaran jika belum ada
    if (!existingJadwal || existingJadwal.length === 0) {
      const { data: masterJadwal } = await supabase
        .from("jadwal_pembayaran_master")
        .select("kode_jadwal");

      const jadwalInserts = masterJadwal.map(j => ({
        user_id: parseInt(user_id),
        kode_jadwal: j.kode_jadwal,
        is_active: true,
      }));

      await supabase.from("user_jadwal_pembayaran").insert(jadwalInserts);
    }

    console.log("✅ Konfigurasi berhasil diinisialisasi");
    res.json({ 
      success: true, 
      message: "Konfigurasi pembayaran berhasil diinisialisasi untuk user" 
    });
  } catch (err) {
    console.error("❌ Error:", err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});


/* ============================================================
   ✅ USER VERIFICATION API
============================================================ */

// ==========================================
// GET - Ambil semua user yang belum terverifikasi
// ==========================================
app.get("/api/users/unverified", async (req, res) => {
  try {
    console.log("=========================================");
    console.log("🕒 [GET UNVERIFIED USERS]");
    console.log("🧾 Waktu:", new Date().toLocaleString());
    console.log("=========================================");

    const { data, error } = await supabase
      .from("users")
      .select("*")
      .eq("is_verified", false)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("❌ Supabase Error:", error);
      return res.status(400).json({ 
        success: false, 
        error: error.message 
      });
    }

    console.log(`✅ Found ${data.length} unverified users`);
    console.log("=========================================");

    res.json({
      success: true,
      message: "Data user belum terverifikasi berhasil diambil",
      data: data,
      count: data.length
    });

  } catch (err) {
    console.error("🔥 Server Error:", err.message);
    res.status(500).json({ 
      success: false, 
      error: err.message 
    });
  }
});

// ==========================================
// PUT - Verify atau reject user
// ==========================================
app.put("/api/users/:id/verify", async (req, res) => {
  try {
    const { id } = req.params;
    const { is_verified, rejected, rejection_reason } = req.body;

    console.log("=========================================");
    console.log("🕒 [VERIFY/REJECT USER]");
    console.log("🧾 Waktu:", new Date().toLocaleString());
    console.log("🆔 User ID:", id);
    console.log("📦 Data Diterima:", req.body);
    console.log("=========================================");

    // Validasi input
    if (is_verified === undefined) {
      return res.status(400).json({
        success: false,
        message: "is_verified wajib diisi"
      });
    }

    // Cari user
    const { data: existingUser, error: findError } = await supabase
      .from("users")
      .select("*")
      .eq("id", id)
      .single();

    if (findError || !existingUser) {
      console.error("❌ User tidak ditemukan:", findError);
      return res.status(404).json({
        success: false,
        message: "User tidak ditemukan"
      });
    }

    // Cek apakah user sudah pernah diverifikasi
    if (existingUser.is_verified === true) {
      return res.status(400).json({
        success: false,
        message: "User sudah terverifikasi sebelumnya"
      });
    }

    const isApproved = is_verified === true || is_verified === 1;
    const isRejected = is_verified === false;

    let updateData = {};
    let message = "";

    if (isApproved) {
      // Approve user
      updateData = {
        is_verified: true,
      };
      message = "User berhasil disetujui";
      console.log("✅ Approving user...");
    } else if (isRejected) {
      // Reject user
      updateData = {
        is_verified: false,
      };
      message = "User berhasil ditolak";
      console.log("❌ Rejecting user...");
    } else {
      return res.status(400).json({
        success: false,
        message: "Status tidak valid"
      });
    }

    // Update user
    const { data, error } = await supabase
      .from("users")
      .update(updateData)
      .eq("id", id)
      .select();

    if (error) {
      console.error("❌ Supabase Update Error:", error);
      return res.status(400).json({ 
        success: false, 
        error: error.message 
      });
    }

    if (!data || data.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Gagal mengupdate user"
      });
    }

    console.log("✅ Update Berhasil:", data[0]);
    console.log("=========================================");

    res.json({
      success: true,
      message: message,
      data: data[0]
    });

  } catch (err) {
    console.error("🔥 Server Error:", err.message);
    res.status(500).json({ 
      success: false, 
      error: err.message 
    });
  }
});

// ==========================================
// GET - Ambil semua user yang sudah terverifikasi
// ==========================================
app.get("/api/users/verified", async (req, res) => {
  try {
    const { data, error } = await supabase
      .from("users")
      .select("*")
      .eq("is_verified", true)
      .order("verified_at", { ascending: false });

    if (error) {
      return res.status(400).json({ 
        success: false, 
        error: error.message 
      });
    }

    res.json({
      success: true,
      message: "Data user terverifikasi berhasil diambil",
      data: data,
      count: data.length
    });

  } catch (err) {
    console.error("🔥 Server Error:", err.message);
    res.status(500).json({ 
      success: false, 
      error: err.message 
    });
  }
});

// ==========================================
// GET - Ambil semua user yang ditolak
// ==========================================
app.get("/api/users/rejected", async (req, res) => {
  try {
    const { data, error } = await supabase
      .from("users")
      .select("*")
      .eq("rejected", true)
      .order("created_at", { ascending: false });

    if (error) {
      return res.status(400).json({ 
        success: false, 
        error: error.message 
      });
    }

    res.json({
      success: true,
      message: "Data user yang ditolak berhasil diambil",
      data: data,
      count: data.length
    });

  } catch (err) {
    console.error("🔥 Server Error:", err.message);
    res.status(500).json({ 
      success: false, 
      error: err.message 
    });
  }
});

// ==========================================
// PUT - Bulk verify multiple users
// ==========================================
app.put("/api/users/bulk-verify", async (req, res) => {
  try {
    const { user_ids, is_verified } = req.body;

    console.log("=========================================");
    console.log("🕒 [BULK VERIFY USERS]");
    console.log("🧾 Waktu:", new Date().toLocaleString());
    console.log("👥 User IDs:", user_ids);
    console.log("📦 Verified:", is_verified);
    console.log("=========================================");

    if (!Array.isArray(user_ids) || user_ids.length === 0) {
      return res.status(400).json({
        success: false,
        message: "user_ids harus berupa array dan tidak boleh kosong"
      });
    }

    const results = [];
    const errors = [];

    for (const userId of user_ids) {
      const { data, error } = await supabase
        .from("users")
        .update({
          is_verified: is_verified,
          verified_at: is_verified ? new Date().toISOString() : null,
          rejected: !is_verified,
        })
        .eq("id", userId)
        .select();

      if (error) {
        errors.push({ user_id: userId, error: error.message });
      } else {
        results.push(data[0]);
      }
    }

    console.log(`✅ Bulk Verify Berhasil: ${results.length} users`);
    if (errors.length > 0) {
      console.log(`⚠️  Errors: ${errors.length} users`);
    }
    console.log("=========================================");

    res.json({
      success: true,
      message: `${results.length} user berhasil diproses`,
      data: results,
      errors: errors,
      summary: {
        success: results.length,
        failed: errors.length,
        total: user_ids.length
      }
    });

  } catch (err) {
    console.error("🔥 Server Error:", err.message);
    res.status(500).json({ 
      success: false, 
      error: err.message 
    });
  }
});

/* ============================================================
   🚀 START SERVER
============================================================ */
app.listen(5555, () => console.log("✅ Server running on port 5555"));
