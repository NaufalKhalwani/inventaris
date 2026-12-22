import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import { api, authStorage, UnauthorizedError } from "./api";
import type { Category, Product, ProductInput } from "./types";
import "./App.css";

const emptyForm: ProductInput = {
  name: "",
  sku: "",
  description: "",
  price: 0,
  stock: 0,
  minStock: 5,
  categoryId: "",
};

const rupiah = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});

function toMessage(e: unknown) {
  return e instanceof Error ? e.message : "Terjadi kesalahan";
}

function renderInlineBold(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) =>
    part.startsWith("**") && part.endsWith("**") ? (
      <strong key={idx}>{part.slice(2, -2)}</strong>
    ) : (
      part
    ),
  );
}

function FormattedAiText({ text }: { text: string }) {
  const lines = text.split("\n");
  const blocks: React.ReactNode[] = [];
  let listItems: { indent: boolean; content: string }[] = [];

  const flushList = (keyPrefix: string) => {
    if (listItems.length === 0) return;
    blocks.push(
      <ul key={`${keyPrefix}-list`} className="ai-list">
        {listItems.map((item, i) => (
          <li key={i} className={item.indent ? "ai-subitem" : undefined}>
            {renderInlineBold(item.content)}
          </li>
        ))}
      </ul>,
    );
    listItems = [];
  };

  lines.forEach((rawLine, idx) => {
    const match = rawLine.match(/^(\s*)[*-]\s+(.+)$/);
    if (match) {
      listItems.push({
        indent: match[1].length >= 2,
        content: match[2],
      });
      return;
    }

    flushList(`b-${idx}`);
    const trimmed = rawLine.trim();
    if (trimmed) {
      blocks.push(
        <p key={`p-${idx}`} className="ai-paragraph">
          {renderInlineBold(trimmed)}
        </p>,
      );
    }
  });

  flushList("end");
  return <>{blocks}</>;
}

function App() {
  const [token, setToken] = useState<string | null>(() =>
    authStorage.getToken(),
  );
  const [userEmail, setUserEmail] = useState<string | null>(() =>
    authStorage.getEmail(),
  );
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authLoading, setAuthLoading] = useState(false);

  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [search, setSearch] = useState("");
  const [filterCategory, setFilterCategory] = useState("");
  const [lowOnly, setLowOnly] = useState(false);
  const [form, setForm] = useState<ProductInput>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [newCategory, setNewCategory] = useState("");
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiAnswer, setAiAnswer] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [error, setError] = useState("");

  const handleLogout = useCallback(() => {
    authStorage.clear();
    setToken(null);
    setUserEmail(null);
    setCategories([]);
    setProducts([]);
    setAiPrompt("");
    setAiAnswer("");
    setError("");
  }, []);

  const handleError = useCallback(
    (err: unknown) => {
      if (err instanceof UnauthorizedError) {
        handleLogout();
        setError("Sesi berakhir, silakan masuk kembali.");
        return;
      }
      setError(toMessage(err));
    },
    [handleLogout],
  );

  async function handleAuthSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setAuthLoading(true);
    try {
      const res =
        authMode === "login"
          ? await api.login(email.trim(), password)
          : await api.register(email.trim(), password);
      authStorage.save(res);
      setToken(res.accessToken);
      setUserEmail(res.user.email);
      setPassword("");
    } catch (err) {
      setError(toMessage(err));
    } finally {
      setAuthLoading(false);
    }
  }

  async function loadCategories() {
    setCategories(await api.getCategories());
  }

  async function loadProducts() {
    setProducts(
      await api.getProducts({
        search,
        categoryId: filterCategory,
        lowStock: lowOnly,
      }),
    );
  }

  useEffect(() => {
    if (!token) return;
    api.getCategories().then(setCategories).catch(handleError);
  }, [token, handleError]);

  useEffect(() => {
    if (!token) return;
    api
      .getProducts({ search, categoryId: filterCategory, lowStock: lowOnly })
      .then(setProducts)
      .catch(handleError);
  }, [token, search, filterCategory, lowOnly, handleError]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    try {
      if (editingId) await api.updateProduct(editingId, form);
      else await api.createProduct(form);
      setForm(emptyForm);
      setEditingId(null);
      await Promise.all([loadProducts(), loadCategories()]);
    } catch (err) {
      handleError(err);
    }
  }

  function startEdit(p: Product) {
    setEditingId(p.id);
    setForm({
      name: p.name,
      sku: p.sku,
      description: p.description ?? "",
      price: p.price,
      stock: p.stock,
      minStock: p.minStock,
      categoryId: p.categoryId,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function cancelEdit() {
    setEditingId(null);
    setForm(emptyForm);
  }

  async function handleDeleteProduct(p: Product) {
    if (!confirm(`Hapus produk "${p.name}"?`)) return;
    setError("");
    try {
      await api.deleteProduct(p.id);
      await Promise.all([loadProducts(), loadCategories()]);
    } catch (err) {
      handleError(err);
    }
  }

  async function handleAddCategory(e: FormEvent) {
    e.preventDefault();
    if (!newCategory.trim()) return;
    setError("");
    try {
      await api.createCategory(newCategory.trim());
      setNewCategory("");
      await loadCategories();
    } catch (err) {
      handleError(err);
    }
  }

  async function handleDeleteCategory(c: Category) {
    if (!confirm(`Hapus kategori "${c.name}"?`)) return;
    setError("");
    try {
      await api.deleteCategory(c.id);
      if (filterCategory === c.id) setFilterCategory("");
      await loadCategories();
    } catch (err) {
      handleError(err);
    }
  }

  async function submitAiPrompt(promptText: string) {
    const trimmed = promptText.trim();
    if (!trimmed) return;
    setError("");
    setAiLoading(true);
    try {
      const res = await api.askAi(trimmed);
      setAiPrompt(trimmed);
      setAiAnswer(res.answer);
    } catch (err) {
      handleError(err);
    } finally {
      setAiLoading(false);
    }
  }

  function handleAiSubmit(e: FormEvent) {
    e.preventDefault();
    void submitAiPrompt(aiPrompt);
  }

  if (!token) {
    return (
      <div className="container">
        <section className="card auth-card">
          <h1>Inventaris Toko</h1>
          <h2>{authMode === "login" ? "Masuk" : "Daftar Akun"}</h2>

          {error && (
            <div className="error">
              {error}
              <button onClick={() => setError("")}>×</button>
            </div>
          )}

          <form className="auth-form" onSubmit={handleAuthSubmit}>
            <label>
              Email
              <input
                type="email"
                required
                placeholder="nama@contoh.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
            <label>
              Password
              <input
                type="password"
                required
                minLength={6}
                placeholder="Minimal 6 karakter"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
            <button type="submit" disabled={authLoading}>
              {authLoading
                ? "Memproses..."
                : authMode === "login"
                  ? "Masuk"
                  : "Daftar"}
            </button>
          </form>

          <p>
            {authMode === "login" ? "Belum punya akun? " : "Sudah punya akun? "}
            <button
              type="button"
              className="secondary"
              onClick={() => {
                setAuthMode(authMode === "login" ? "register" : "login");
                setError("");
              }}
            >
              {authMode === "login" ? "Daftar" : "Masuk"}
            </button>
          </p>
        </section>
      </div>
    );
  }

  return (
    <div className="container">
      <div className="header">
        <h1>Inventaris Toko</h1>
        <div className="row">
          <span>{userEmail}</span>
          <button type="button" className="secondary" onClick={handleLogout}>
            Keluar
          </button>
        </div>
      </div>

      {error && (
        <div className="error">
          {error}
          <button onClick={() => setError("")}>×</button>
        </div>
      )}

      <section className="card">
        <h2>Kategori</h2>
        <form className="row" onSubmit={handleAddCategory}>
          <input
            placeholder="Nama kategori baru"
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value)}
          />
          <button type="submit">Tambah</button>
        </form>
        <div className="chips">
          {categories.map((c) => (
            <span className="chip" key={c.id}>
              {c.name} ({c._count?.products ?? 0})
              <button
                title="Hapus kategori"
                onClick={() => handleDeleteCategory(c)}
              >
                ×
              </button>
            </span>
          ))}
          {categories.length === 0 && <em>Belum ada kategori.</em>}
        </div>
      </section>

      <section className="card">
        <h2>{editingId ? "Edit Produk" : "Tambah Produk"}</h2>
        <form className="grid" onSubmit={handleSubmit}>
          <label>
            Nama
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </label>
          <label>
            SKU
            <input
              required
              value={form.sku}
              onChange={(e) => setForm({ ...form, sku: e.target.value })}
            />
          </label>
          <label>
            Kategori
            <select
              required
              value={form.categoryId}
              onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
            >
              <option value="">Pilih kategori</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Harga (Rp)
            <input
              type="number"
              min={0}
              value={form.price}
              onChange={(e) =>
                setForm({ ...form, price: Number(e.target.value) })
              }
            />
          </label>
          <label>
            Stok
            <input
              type="number"
              min={0}
              value={form.stock}
              onChange={(e) =>
                setForm({ ...form, stock: Number(e.target.value) })
              }
            />
          </label>
          <label>
            Batas stok menipis
            <input
              type="number"
              min={0}
              value={form.minStock}
              onChange={(e) =>
                setForm({ ...form, minStock: Number(e.target.value) })
              }
            />
          </label>
          <label className="full">
            Deskripsi
            <input
              value={form.description}
              onChange={(e) =>
                setForm({ ...form, description: e.target.value })
              }
            />
          </label>
          <div className="full row">
            <button type="submit">
              {editingId ? "Simpan Perubahan" : "Tambah Produk"}
            </button>
            {editingId && (
              <button type="button" className="secondary" onClick={cancelEdit}>
                Batal
              </button>
            )}
          </div>
        </form>
      </section>

      <section className="card">
        <h2>Daftar Produk</h2>
        <div className="row filters">
          <input
            placeholder="Cari nama produk..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
          >
            <option value="">Semua kategori</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <label className="check">
            <input
              type="checkbox"
              checked={lowOnly}
              onChange={(e) => setLowOnly(e.target.checked)}
            />
            Stok menipis saja
          </label>
        </div>

        <table>
          <thead>
            <tr>
              <th>Nama</th>
              <th>SKU</th>
              <th>Kategori</th>
              <th>Harga</th>
              <th>Stok</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {products.map((p) => (
              <tr key={p.id}>
                <td>{p.name}</td>
                <td>{p.sku}</td>
                <td>{p.category.name}</td>
                <td>{rupiah.format(p.price)}</td>
                <td>
                  {p.stock}
                  {p.stock <= p.minStock && (
                    <span className="badge">Menipis</span>
                  )}
                </td>
                <td className="actions">
                  <button className="secondary" onClick={() => startEdit(p)}>
                    Edit
                  </button>
                  <button
                    className="danger"
                    onClick={() => handleDeleteProduct(p)}
                  >
                    Hapus
                  </button>
                </td>
              </tr>
            ))}
            {products.length === 0 && (
              <tr>
                <td colSpan={6}>
                  <em>Tidak ada produk.</em>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </section>

      <section className="card">
        <h2>Asisten AI Inventaris</h2>
        <div className="ai-prompts">
          <button
            type="button"
            className="secondary"
            disabled={aiLoading}
            onClick={() =>
              void submitAiPrompt("Produk apa saja yang stoknya menipis?")
            }
          >
            Cek stok menipis
          </button>
          <button
            type="button"
            className="secondary"
            disabled={aiLoading}
            onClick={() =>
              void submitAiPrompt(
                "Buat ringkasan stok dan nilai inventaris saat ini.",
              )
            }
          >
            Ringkasan inventaris
          </button>
          <button
            type="button"
            className="secondary"
            disabled={aiLoading}
            onClick={() =>
              void submitAiPrompt(
                "Berikan rekomendasi prioritas restock berdasarkan data stok.",
              )
            }
          >
            Rekomendasi restock
          </button>
        </div>

        <form className="row filters" onSubmit={handleAiSubmit}>
          <input
            placeholder="Tanya AI tentang stok, kategori, atau saran restock..."
            value={aiPrompt}
            onChange={(e) => setAiPrompt(e.target.value)}
          />
          <button type="submit" disabled={aiLoading}>
            {aiLoading ? "Memproses..." : "Tanya AI"}
          </button>
        </form>

        {aiAnswer && (
          <div className="ai-answer">
            <FormattedAiText text={aiAnswer} />
          </div>
        )}
      </section>
    </div>
  );
}

export default App;
