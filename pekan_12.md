Modul 12 — Testing + Optimisasi Performa pada Project Inventaris Toko
Modul praktikum: materi, kode beserta sorotan penjelasannya, cara uji, dan hasil yang diharapkan · Salinan demo inventaris-web-modul12 · 3 Desember 2026
Cara membaca dokumen ini
Dokumen ini mengikuti urutan Modul 12 dan menerapkannya ke project Inventaris Toko (NestJS 12, Prisma 6.19.3, PostgreSQL, Vitest, oxlint). Setiap bab memuat: materi, tujuan, file yang diubah, kode lengkap beserta tabel sorotan kode, fungsi kode, cara uji, hasil yang diharapkan, dan CATATAN UNTUK ASLAB bila modul bermasalah (catatan itu untuk aslab; hapus sebelum modul dibagikan ke mahasiswa).
• Semua perintah memakai PowerShell dan dijalankan dari folder inventaris-be, kecuali disebut lain.
• Semua perubahan hanya di salinan demo. Zip bersih untuk mahasiswa tidak diubah.
• Semua import relatif memakai akhiran .js (ESM, Nest 12).
• Test memakai Vitest (bukan Jest). Linter memakai oxlint (bukan ESLint).
Warna pada tabel Sorotan kode: kuning = inti logika yang diuji atau diubah; hijau = pengaman (validasi, guard, cleanup); merah muda = jebakan yang sering salah.
Alur besar
Salinan demo -> baseline (4 test merah)
  -> unit test service (Prisma dipalsukan)
  -> unit test AuthService (bcrypt asli) + controller
  -> E2E test (aplikasi utuh + database dev)
  -> coverage
  -> optimisasi query: filter di database -> pagination -> select (opsional)
  -> index lewat migrasi
  -> bukti: EXPLAIN ANALYZE (+ query log opsional)
Peta bab terhadap materi modul
Bab
Materi modul
Isi
1
§12.3
Salinan demo, baseline, skrip test
2
§12.1, §12.2, §12.4.1, §12.4.2
Unit test service dengan mock PrismaService
3
§12.4.3
Unit test AuthService (bcrypt asli) dan controller
4
§12.5
E2E test dengan Supertest
5
§12.4.4
Coverage
6
§12.6.1 sampai §12.6.4
Filter di database, pagination, select
7
§12.6.5
Index lewat migrasi Prisma
8
Tujuan 6 dan 8 (tambahan)
EXPLAIN ANALYZE, query logging, N+1
9
Ringkasan
Daftar file, perbedaan dengan modul, langkah demo, sintaks penting
10
Catatan
CATATAN UNTUK ASLAB, keputusan tertunda, cek akhir
Status pengujian dalam dokumen ini
• Sudah diuji di sandbox: unit test (37 test), E2E (32 test, memakai Prisma palsu di memori), coverage, serta SQL index dan EXPLAIN ANALYZE di PostgreSQL 16.
• Belum diuji, perlu dijalankan di komputer Anda: prisma migrate dev, filter lowStock dengan field reference di Prisma asli, E2E terhadap PostgreSQL sungguhan, dan query log Prisma. Sandbox tidak bisa mengunduh engine Prisma.
Bab 1. Persiapan dan Baseline (§12.3)
Materi: mengapa menulis test
Sampai Modul 11, setiap perubahan diuji manual: buka REST Client, kirim request, amati responsnya. Cara ini punya dua kelemahan. Skenario tidak terulang otomatis (kasus jarang seperti hapus produk yang tidak ada mudah terlewat), dan kontrak endpoint hanya ada di kepala pengembang. Automated test memindahkan skenario itu menjadi kode yang dijalankan dengan satu perintah, npm test.
Manfaat
Penjelasan
Contoh di project ini
Regression safety
Perubahan yang tanpa sengaja merusak perilaku lama langsung ketahuan
Menghapus @UseGuards membuat test guard merah
Dokumentasi hidup
File *.spec.ts adalah daftar perilaku yang dijamin dan selalu sinkron dengan kode
POST /products dengan SKU kembar harus 409
Desain lebih baik
Kode dengan dependency tersembunyi sulit di-test; Dependency Injection (Modul 9) memudahkan
Service menerima PrismaService lewat constructor
Percaya diri saat refactor
Optimisasi query (Bab 6) aman karena test membuktikan perilaku tidak berubah
Memindah filter lowStock dari JavaScript ke database
Materi: jenis test dan testing pyramid
Jenis
Alat
Menyentuh database?
File
Perintah
Unit
Vitest + @nestjs/testing
Tidak (Prisma dipalsukan)
src/**/*.spec.ts
npm test
E2E
Vitest + Supertest
Ya (PostgreSQL lokal)
test/**/*.e2e-spec.ts
npm run test:e2e
Testing pyramid: banyak unit test (cepat, murah, mudah menunjuk sumber masalah) di bawah, lebih sedikit E2E (lambat, tetapi paling mendekati pemakaian nyata) di atas. Batas antara integration test dan E2E sering kabur. Di modul ini test di folder test/ disebut E2E karena menembak endpoint HTTP lengkap: Guard, Pipe, Filter, Controller, Service, Prisma, sampai PostgreSQL. Test di src/ adalah unit murni.
Tujuan: membuat salinan terpisah untuk demo dan melihat kondisi awal test sebelum ada perubahan.
File yang diubah: tidak ada.
Langkah
cd D:/path/ke/folder-induk
robocopy inventaris-web inventaris-web-modul12 /E /XD node_modules .git dist coverage
cd inventaris-web-modul12/inventaris-be
npm install
npx prisma generate
npm test
Kode keluar robocopy 0 sampai 7 berarti sukses, bukan error. File .env ikut tersalin ke salinan demo. Itu aman, tetapi jangan pernah ikut di-zip.
Fungsi perintah dan skrip
Perintah
Fungsi
npm test
menjalankan vitest run: semua file *.spec.ts sekali jalan
npm run test:watch
menjalankan ulang otomatis saat file berubah
npm run test:cov
menjalankan test dan membuat laporan cakupan kode
npm run test:e2e
menjalankan file *.e2e-spec.ts dengan vitest.config.e2e.ts
npx prisma generate
membuat Prisma Client dari schema.prisma
Cara uji dan harapan
Jalankan npm test. Hasil yang diharapkan: 4 file gagal.
Test Files  4 failed (4)
     Tests  4 failed (4)
Pesan error pada keempatnya:
Error: Nest can't resolve dependencies of the CategoriesService (?).
Please make sure that the argument PrismaService at index [0] is available in the RootTestModule module.
Penjelasan untuk mahasiswa: spec bawaan Nest hanya menguji bahwa objeknya terbentuk. Service meminta PrismaService lewat Dependency Injection, tetapi spec tidak menyediakannya, sehingga Test.createTestingModule gagal. Inilah alasan Bab 2 memakai objek Prisma palsu.
CATATAN UNTUK ASLAB
• Tujuan 3, Tabel 12-2, §12.3, dan Keterangan prasyarat menyebut Jest, ts-jest, blok jest di package.json, dan src/app.controller.spec.ts. Project Nest 12 memakai Vitest dan tidak punya file-file itu.
• Blok kode §12.3.1 dan output npm test tertulis dobel di PDF.
• Peringatan EBADENGINE (Node 24.14.1) saat npm install hanya peringatan. Prisma config detected, skipping environment variable loading juga normal karena env dibaca lewat prisma.config.ts.
• Dengan npm 10.9.9, npm ci gagal karena package-lock.json tidak sinkron (Missing: magicast). npm install berjalan normal.
Bab 2. Unit Test Service dengan Mock (§12.1, §12.2, §12.4.1, §12.4.2)
Materi: Dependency Injection dan test double
CategoriesService tidak membuat sendiri PrismaService. Ia menerimanya lewat constructor (Dependency Injection, Modul 9). Karena itu test bisa menyuntikkan objek pengganti. Prisma asli butuh koneksi database, lambat, dan hasilnya sulit diatur. Objek pengganti (test double) cepat, hasilnya bisa diatur, dan setiap pemanggilannya tercatat.
Alur satu unit test:
Test.createTestingModule({ providers: [Service ASLI, { provide: PrismaService, useValue: Prisma PALSU }] })
  Arrange: atur hasil mock        (mockResolvedValue / mockRejectedValue)
  Act:     panggil SATU method service
  Assert:  periksa hasil (toEqual) dan cara Prisma dipanggil (toHaveBeenCalledWith)
Yang diuji unit test
Yang tidak diuji unit test
Aturan bisnis service (kategori yang dipakai produk tidak boleh dihapus)
SQL yang sebenarnya dan constraint database
Pemetaan error Prisma (P2002, P2003, P2025) menjadi exception HTTP
Guard, pipe, dan filter pada alur HTTP (tugas E2E)
Argumen yang dikirim ke Prisma (urutan, filter, pagination)
Performa query (Bab 8)
Tujuan: menguji logika service tanpa menyentuh database.
Konsep yang dijelaskan
Konsep
Penjelasan
Unit test
Menguji satu unit (service) secara terpisah. Prisma dipalsukan, jadi cepat dan tanpa database
E2E test
Menembak endpoint HTTP lengkap sampai PostgreSQL (Bab 4)
Arrange-Act-Assert
Arrange: atur kondisi awal (mock). Act: panggil satu method. Assert: periksa hasil dan cara dependency dipanggil
Test double
Mock/stub/spy: objek pengganti dependency. vi.fn() berperan sebagai stub (hasil diatur) sekaligus spy (pemanggilan dicatat)
File yang diubah (2 file lama, isinya diganti seluruhnya):
• inventaris-be/src/categories/categories.service.spec.ts
• inventaris-be/src/products/products.service.spec.ts
Folder sudah ada, jadi tidak perlu mkdir.
Kode: src/categories/categories.service.spec.ts
import { ConflictException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import type { Mock } from 'vitest';
import { PrismaService } from '../prisma/prisma.service.js';
import { CategoriesService } from './categories.service.js';

// Membuat error Prisma "sungguhan" dengan kode tertentu (mis. P2002, P2025)
function prismaError(code: string) {
  return new Prisma.PrismaClientKnownRequestError('mock error', {
    code,
    clientVersion: 'test',
  });
}

describe('CategoriesService', () => {
  let service: CategoriesService;
  let prisma: {
    category: {
      findMany: Mock;
      findUnique: Mock;
      create: Mock;
      update: Mock;
      delete: Mock;
    };
    product: { count: Mock };
  };

  beforeEach(async () => {
    // Arrange (bersama): Prisma palsu, semua method jadi vi.fn()
    prisma = {
      category: {
        findMany: vi.fn(),
        findUnique: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      },
      product: { count: vi.fn() },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CategoriesService,
        { provide: PrismaService, useValue: prisma }, // <- override DI
      ],
    }).compile();

    service = module.get<CategoriesService>(CategoriesService);
  });

  describe('findAll', () => {
    it('mengurutkan berdasarkan nama & menyertakan jumlah produk', async () => {
      const data = [{ id: '1', name: 'Minuman', _count: { products: 2 } }];
      prisma.category.findMany.mockResolvedValue(data);

      const result = await service.findAll();

      expect(prisma.category.findMany).toHaveBeenCalledWith({
        orderBy: { name: 'asc' },
        include: { _count: { select: { products: true } } },
      });
      expect(result).toEqual(data);
    });
  });

  describe('findOne', () => {
    it('mengembalikan kategori saat ditemukan', async () => {
      const category = { id: '1', name: 'Minuman' };
      prisma.category.findUnique.mockResolvedValue(category);

      await expect(service.findOne('1')).resolves.toEqual(category);
      expect(prisma.category.findUnique).toHaveBeenCalledWith({
        where: { id: '1' },
      });
    });

    it('melempar NotFoundException saat kategori tidak ada', async () => {
      prisma.category.findUnique.mockResolvedValue(null);

      await expect(service.findOne('missing')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('create', () => {
    it('menyimpan kategori baru', async () => {
      prisma.category.create.mockResolvedValue({ id: '1', name: 'Makanan' });

      const result = await service.create({ name: 'Makanan' });

      expect(prisma.category.create).toHaveBeenCalledWith({
        data: { name: 'Makanan' },
      });
      expect(result).toEqual({ id: '1', name: 'Makanan' });
    });

    it('melempar ConflictException saat nama sudah ada (P2002)', async () => {
      prisma.category.create.mockRejectedValue(prismaError('P2002'));

      await expect(service.create({ name: 'Minuman' })).rejects.toThrow(
        ConflictException,
      );
    });

    it('melempar ulang error yang bukan error Prisma yang dikenal', async () => {
      prisma.category.create.mockRejectedValue(new Error('koneksi putus'));

      await expect(service.create({ name: 'X' })).rejects.toThrow(
        'koneksi putus',
      );
    });
  });

  describe('update', () => {
    it('memperbarui kategori yang ada', async () => {
      prisma.category.update.mockResolvedValue({ id: '1', name: 'Baru' });

      const result = await service.update('1', { name: 'Baru' });

      expect(prisma.category.update).toHaveBeenCalledWith({
        where: { id: '1' },
        data: { name: 'Baru' },
      });
      expect(result).toEqual({ id: '1', name: 'Baru' });
    });

    it('melempar NotFoundException saat id tidak ada (P2025)', async () => {
      prisma.category.update.mockRejectedValue(prismaError('P2025'));

      await expect(service.update('missing', { name: 'X' })).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('remove', () => {
    it('menolak (409) & tidak menghapus saat kategori masih dipakai produk', async () => {
      prisma.product.count.mockResolvedValue(3);

      await expect(service.remove('1')).rejects.toThrow(ConflictException);
      expect(prisma.category.delete).not.toHaveBeenCalled();
    });

    it('menghapus kategori yang tidak dipakai', async () => {
      prisma.product.count.mockResolvedValue(0);
      prisma.category.delete.mockResolvedValue({ id: '1' });

      await service.remove('1');

      expect(prisma.product.count).toHaveBeenCalledWith({
        where: { categoryId: '1' },
      });
      expect(prisma.category.delete).toHaveBeenCalledWith({
        where: { id: '1' },
      });
    });

    it('melempar NotFoundException saat id tidak ada (P2025)', async () => {
      prisma.product.count.mockResolvedValue(0);
      prisma.category.delete.mockRejectedValue(prismaError('P2025'));

      await expect(service.remove('missing')).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});
Sorotan kode: categories.service.spec.ts
Kode yang disorot
Fungsi
Kalau dihapus atau salah
new Prisma.PrismaClientKnownRequestError(...)
Membuat error Prisma asli dengan kode tertentu (P2002, P2025). Objek biasa seperti { code: 'P2025' } tidak lolos pemeriksaan instanceof di handlePrismaError
Test menguji jalur yang salah atau selalu gagal
findMany: vi.fn()
Method Prisma palsu: mencatat setiap pemanggilan, hasilnya diatur lewat mockResolvedValue
Tanpa objek palsu, service memanggil Prisma asli dan butuh database
{ provide: PrismaService, useValue: prisma }
Menyuruh Nest menyuntikkan objek palsu setiap kali service meminta PrismaService
Dihapus: muncul error PrismaService at index [0] seperti di Bab 1
expect(prisma.category.findMany).toHaveBeenCalledWith(...)
Menguji kontrak: argumen persis yang dikirim ke Prisma (urut nama, jumlah produk dalam satu query)
Mengubah urutan atau menghapus _count membuat test merah
mockRejectedValue(prismaError('P2002'))
Mensimulasikan database menolak nama kembar. Service wajib mengubahnya menjadi ConflictException (409)
Tanpa pemetaan, klien menerima 500, bukan 409
expect(prisma.category.delete).not.toHaveBeenCalled()
Membuktikan kategori yang masih dipakai produk tidak dihapus (aturan bisnis)
Tanpa asersi ini test bisa hijau walau data terhapus
Kode: src/products/products.service.spec.ts (versi awal, diperbarui di Bab 6)
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import type { Mock } from 'vitest';
import { PrismaService } from '../prisma/prisma.service.js';
import { ProductsService } from './products.service.js';

function prismaError(code: string) {
  return new Prisma.PrismaClientKnownRequestError('mock error', {
    code,
    clientVersion: 'test',
  });
}

const dto = {
  name: 'Teh Botol',
  sku: 'TB-001',
  price: 5000,
  stock: 3,
  categoryId: '11111111-1111-4111-8111-111111111111',
};

describe('ProductsService', () => {
  let service: ProductsService;
  let prisma: {
    product: {
      findMany: Mock;
      findUnique: Mock;
      create: Mock;
      update: Mock;
      delete: Mock;
    };
  };

  beforeEach(async () => {
    prisma = {
      product: {
        findMany: vi.fn(),
        findUnique: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProductsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = module.get<ProductsService>(ProductsService);
  });

  describe('findAll', () => {
    it('tanpa filter: mengurutkan terbaru dulu & menyertakan kategori', async () => {
      prisma.product.findMany.mockResolvedValue([]);

      await service.findAll({});

      expect(prisma.product.findMany).toHaveBeenCalledWith({
        where: { categoryId: undefined, name: undefined },
        include: { category: true },
        orderBy: { createdAt: 'desc' },
      });
    });

    it('memakai categoryId & pencarian nama (contains, tidak peka huruf besar)', async () => {
      prisma.product.findMany.mockResolvedValue([]);

      await service.findAll({ categoryId: 'cat-1', search: 'teh' });

      expect(prisma.product.findMany).toHaveBeenCalledWith({
        where: {
          categoryId: 'cat-1',
          name: { contains: 'teh', mode: 'insensitive' },
        },
        include: { category: true },
        orderBy: { createdAt: 'desc' },
      });
    });

    it('lowStock=true hanya mengembalikan produk dengan stock <= minStock', async () => {
      prisma.product.findMany.mockResolvedValue([
        { id: '1', stock: 2, minStock: 5 }, // menipis
        { id: '2', stock: 5, minStock: 5 }, // tepat di batas -> ikut
        { id: '3', stock: 50, minStock: 5 }, // aman
      ]);

      const result = await service.findAll({ lowStock: true });

      expect(result.map((p) => p.id)).toEqual(['1', '2']);
    });

    it('lowStock tidak diberikan: semua produk dikembalikan', async () => {
      prisma.product.findMany.mockResolvedValue([
        { id: '1', stock: 2, minStock: 5 },
        { id: '3', stock: 50, minStock: 5 },
      ]);

      const result = await service.findAll({});

      expect(result).toHaveLength(2);
    });
  });

  describe('findOne', () => {
    it('mengembalikan produk beserta kategorinya', async () => {
      const product = { id: '1', name: 'Teh Botol' };
      prisma.product.findUnique.mockResolvedValue(product);

      await expect(service.findOne('1')).resolves.toEqual(product);
      expect(prisma.product.findUnique).toHaveBeenCalledWith({
        where: { id: '1' },
        include: { category: true },
      });
    });

    it('melempar NotFoundException saat produk tidak ada', async () => {
      prisma.product.findUnique.mockResolvedValue(null);

      await expect(service.findOne('missing')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('create', () => {
    it('menyimpan produk baru', async () => {
      prisma.product.create.mockResolvedValue({ id: '1', ...dto });

      const result = await service.create(dto);

      expect(prisma.product.create).toHaveBeenCalledWith({
        data: dto,
        include: { category: true },
      });
      expect(result).toEqual({ id: '1', ...dto });
    });

    it('melempar ConflictException saat SKU sudah ada (P2002)', async () => {
      prisma.product.create.mockRejectedValue(prismaError('P2002'));

      await expect(service.create(dto)).rejects.toThrow(ConflictException);
    });

    it('melempar BadRequestException saat kategori tidak ada (P2003)', async () => {
      prisma.product.create.mockRejectedValue(prismaError('P2003'));

      await expect(service.create(dto)).rejects.toThrow(BadRequestException);
    });
  });

  describe('update', () => {
    it('memperbarui produk yang ada', async () => {
      prisma.product.update.mockResolvedValue({ id: '1', stock: 50 });

      const result = await service.update('1', { stock: 50 });

      expect(prisma.product.update).toHaveBeenCalledWith({
        where: { id: '1' },
        data: { stock: 50 },
        include: { category: true },
      });
      expect(result).toEqual({ id: '1', stock: 50 });
    });

    it('melempar NotFoundException saat id tidak ada (P2025)', async () => {
      prisma.product.update.mockRejectedValue(prismaError('P2025'));

      await expect(service.update('missing', { stock: 1 })).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('remove', () => {
    it('menghapus produk berdasarkan id', async () => {
      prisma.product.delete.mockResolvedValue({ id: '1' });

      await service.remove('1');

      expect(prisma.product.delete).toHaveBeenCalledWith({
        where: { id: '1' },
      });
    });

    it('melempar NotFoundException saat id tidak ada (P2025)', async () => {
      prisma.product.delete.mockRejectedValue(prismaError('P2025'));

      await expect(service.remove('missing')).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});
Sorotan kode: products.service.spec.ts (versi awal)
Kode yang disorot
Fungsi
Kalau dihapus atau salah
result.map((p) => p.id)
Pada versi awal, lowStock disaring di JavaScript: hanya produk dengan stock <= minStock (termasuk yang tepat di batas) yang ikut
Di Bab 6 filter dipindah ke database dan test ini diganti
mode: 'insensitive'
Pencarian nama tidak peka huruf besar-kecil
Dihapus: pencarian teh tidak menemukan Teh
include: { category: true }
Setiap produk dikirim bersama kategorinya; frontend menampilkan p.category.name
Dihapus: UI error karena category tidak ada
mockRejectedValue(prismaError('P2003'))
Kategori tidak ada (foreign key gagal) harus menjadi BadRequestException (400)
Tanpa pemetaan, klien menerima 500
await expect(...).rejects.toThrow(NotFoundException)
Pola menguji fungsi async yang melempar error. Wajib memakai await
Lupa await: test selesai sebelum asersi dinilai dan bisa lolos palsu
Fungsi kode per bagian
Bagian kode
Fungsi
prismaError(code)
Membuat instance asli Prisma.PrismaClientKnownRequestError. Wajib instance asli karena handlePrismaError memakai instanceof; objek biasa seperti { code: 'P2025' } tidak lolos
let prisma = { category: { findMany: vi.fn(), ... } }
Prisma palsu: hanya method yang dipakai service. vi.fn() mencatat pemanggilan dan nilai kembaliannya bisa diatur
Test.createTestingModule({ providers: [...] }).compile()
Membuat DI container mini untuk test
{ provide: PrismaService, useValue: prisma }
Menyuruh Nest menyuntikkan objek palsu setiap kali service meminta PrismaService. Ini yang memperbaiki error Bab 1
mockResolvedValue(x) / mockRejectedValue(e)
Method palsu mengembalikan promise sukses atau gagal
toHaveBeenCalledWith(...)
Menguji kontrak internal: argumen yang dikirim ke Prisma
rejects.toThrow(Kelas)
Menguji bahwa fungsi async melempar exception tertentu
not.toHaveBeenCalled()
Membuktikan delete tidak dipanggil saat kategori masih dipakai
Cara uji dan harapan
npm test -- service
Harapan:
 ✓ src/categories/categories.service.spec.ts (11 tests)
 ✓ src/products/products.service.spec.ts (13 tests)
 Test Files  2 passed (2)
      Tests  24 passed (24)
Jalankan juga npm test. Harapan: Tests 2 failed | 24 passed (26). Dua yang gagal adalah spec controller bawaan, diperbaiki di Bab 3.
Demo test bisa merah (hanya berlaku sebelum Bab 6): ubah p.stock <= p.minStock menjadi p.stock < p.minStock di src/products/products.service.ts, jalankan npm test -- products.service, lihat 1 test merah (expected ['1'] to deeply equal ['1','2']), lalu kembalikan.
CATATAN UNTUK ASLAB
• §12.4.2 menguji findAll({}) dengan skip: 0, take: 20. Kode itu baru dibuat di §12.6.3, padahal TasksService Modul 10 tidak menerima parameter. Urutan modul terbalik: spec §12.4 tidak hijau sebelum §12.6 dikerjakan. Di project ini test pagination ditambahkan di Bab 6.
• Keterangan §12.4.2 menyebut update dan remove memanggil findOne lebih dulu. Itu tidak benar untuk service Modul 10, yang memakai try/catch dan kode P2025. Test findUnique.mockResolvedValue(null) di modul akan gagal pada kode itu. Karena itu test di sini memakai mockRejectedValue(prismaError('P2025')).
• Modul tidak menjelaskan mengapa error Prisma harus dibuat dengan new Prisma.PrismaClientKnownRequestError(...).
Bab 3. Unit Test AuthService dan Controller (§12.4.3)
Materi: sebagian dependency nyata dan test controller
Aturan praktis: palsukan yang bukan tanggung jawab kode kita, pertahankan yang menjadi tanggung jawab kita. Database dan library JWT sudah diuji pembuatnya, jadi dipalsukan. Hashing password adalah tanggung jawab kita, sehingga bcrypt dibiarkan asli: test membuktikan password tersimpan sebagai hash yang cocok saat dibandingkan, bukan sebagai teks asli.
Controller dibuat tipis: hanya meneruskan request ke service. Unit test controller cukup memastikan dua hal, yaitu argumen diteruskan apa adanya dan route terlindungi JwtAuthGuard. Perilaku 401 sungguhan dibuktikan di E2E (Bab 4).
Jebakan asersi yang selalu lolos: di Vitest 4, expect(undefined).toContain(x) tidak gagal. Test yang tidak pernah bisa merah tidak melindungi apa pun. Karena itu asersi harus ketat (toEqual([JwtAuthGuard])) dan sesekali diuji dengan merusak kode secara sengaja.
Tujuan: menguji logika register dan login dengan sebagian dependency nyata (bcrypt asli), serta memperbaiki dua spec controller yang masih merah.
File yang ditambah atau diubah:
• inventaris-be/src/auth/auth.service.spec.ts (baru)
• inventaris-be/src/categories/categories.controller.spec.ts (diganti)
• inventaris-be/src/products/products.controller.spec.ts (diganti)
Folder src/auth/ sudah ada, jadi tidak perlu mkdir.
Kode: src/auth/auth.service.spec.ts
import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import * as bcrypt from 'bcrypt';
import type { Mock } from 'vitest';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuthService } from './auth.service.js';

describe('AuthService', () => {
  let service: AuthService;
  let prisma: { user: { findUnique: Mock; create: Mock } };
  let jwtService: { sign: Mock };

  beforeEach(async () => {
    prisma = { user: { findUnique: vi.fn(), create: vi.fn() } };
    jwtService = { sign: vi.fn().mockReturnValue('signed-token') };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: prisma },
        { provide: JwtService, useValue: jwtService },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  describe('register', () => {
    it('melempar ConflictException saat email sudah terpakai', async () => {
      prisma.user.findUnique.mockResolvedValue({ id: '1' });

      await expect(
        service.register({
          email: 'taken@example.com',
          password: 'password123',
        }),
      ).rejects.toThrow(ConflictException);
      expect(prisma.user.create).not.toHaveBeenCalled();
    });

    it('meng-hash password & mengembalikan token untuk user baru', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.user.create.mockImplementation(({ data }) =>
        Promise.resolve({
          id: '1',
          email: data.email,
          passwordHash: data.passwordHash,
        }),
      );

      const result = await service.register({
        email: 'new@example.com',
        password: 'password123',
      });

      const createCall = prisma.user.create.mock.calls[0][0];
      // password tidak disimpan apa adanya…
      expect(createCall.data.passwordHash).not.toBe('password123');
      // …tapi hash yang cocok saat dibandingkan
      await expect(
        bcrypt.compare('password123', createCall.data.passwordHash),
      ).resolves.toBe(true);
      // token dibuat dari id & email user (bukan dari password)
      expect(jwtService.sign).toHaveBeenCalledWith({
        sub: '1',
        email: 'new@example.com',
      });
      expect(result).toEqual({
        accessToken: 'signed-token',
        user: { id: '1', email: 'new@example.com' },
      });
    });
  });

  describe('login', () => {
    it('melempar UnauthorizedException saat user tidak ada', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(
        service.login({ email: 'ghost@example.com', password: 'password123' }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('melempar UnauthorizedException saat password salah', async () => {
      const passwordHash = await bcrypt.hash('correct-password', 10);
      prisma.user.findUnique.mockResolvedValue({
        id: '1',
        email: 'a@example.com',
        passwordHash,
      });

      await expect(
        service.login({ email: 'a@example.com', password: 'wrong-password' }),
      ).rejects.toThrow(UnauthorizedException);
      expect(jwtService.sign).not.toHaveBeenCalled();
    });

    it('mengembalikan token saat kredensial benar', async () => {
      const passwordHash = await bcrypt.hash('correct-password', 10);
      prisma.user.findUnique.mockResolvedValue({
        id: '1',
        email: 'a@example.com',
        passwordHash,
      });

      const result = await service.login({
        email: 'a@example.com',
        password: 'correct-password',
      });

      expect(result).toEqual({
        accessToken: 'signed-token',
        user: { id: '1', email: 'a@example.com' },
      });
    });
  });
});
Sorotan kode: auth.service.spec.ts
Kode yang disorot
Fungsi
Kalau dihapus atau salah
expect(createCall.data.passwordHash).not.toBe('password123')
Password tidak boleh tersimpan apa adanya
Jika hashing dimatikan, test ini merah
bcrypt.compare('password123', createCall.data.passwordHash)
Membuktikan hash yang tersimpan cocok dengan password asli saat dibandingkan
Tanpa ini, hash asal-asalan pun lolos
jwtService = { sign: vi.fn().mockReturnValue('signed-token') }
JWT dipalsukan: yang diuji logika AuthService, bukan library @nestjs/jwt
Tanpa ini test bergantung pada secret dan library JWT
toHaveBeenCalledWith({ sub: '1', email: 'new@example.com' })
Token dibuat dari id dan email user, bukan dari password
Memasukkan password ke payload JWT membuat test merah
expect(jwtService.sign).not.toHaveBeenCalled()
Login yang gagal tidak boleh menghasilkan token
Bila token tetap dibuat, test merah
await bcrypt.hash('correct-password', 10)
Membuat hash asli untuk skenario login. Cost 10 membuat tiap test sekitar 50 sampai 100 ms
Cost tinggi memperlambat seluruh suite
Kode: src/categories/categories.controller.spec.ts
import { Reflector } from '@nestjs/core';
import { Test, TestingModule } from '@nestjs/testing';
import type { Mock } from 'vitest';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { CategoriesController } from './categories.controller.js';
import { CategoriesService } from './categories.service.js';

describe('CategoriesController', () => {
  let controller: CategoriesController;
  let service: { findAll: Mock; create: Mock };

  beforeEach(async () => {
    // Service palsu: controller hanya meneruskan ke service
    service = { findAll: vi.fn(), create: vi.fn() };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [CategoriesController],
      providers: [{ provide: CategoriesService, useValue: service }],
    }).compile();

    controller = module.get<CategoriesController>(CategoriesController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('findAll meneruskan hasil dari service', async () => {
    service.findAll.mockResolvedValue([{ id: '1', name: 'Minuman' }]);

    await expect(controller.findAll()).resolves.toEqual([
      { id: '1', name: 'Minuman' },
    ]);
  });

  it('create meneruskan DTO ke service', async () => {
    service.create.mockResolvedValue({ id: '1', name: 'Makanan' });

    await controller.create({ name: 'Makanan' });

    expect(service.create).toHaveBeenCalledWith({ name: 'Makanan' });
  });

  it('dilindungi JwtAuthGuard di tingkat kelas', () => {
    // '__guards__' = kunci metadata yang diisi dekorator @UseGuards()
    const guards = new Reflector().get<unknown[]>(
      '__guards__',
      CategoriesController,
    );

    expect(guards).toEqual([JwtAuthGuard]);
  });
});
Sorotan kode: categories.controller.spec.ts
Kode yang disorot
Fungsi
Kalau dihapus atau salah
controllers: [CategoriesController]
Mendaftarkan controller yang diuji ke module test
Tanpa ini module.get(CategoriesController) gagal
{ provide: CategoriesService, useValue: service }
Service palsu: controller hanya meneruskan, jadi Prisma tidak dibutuhkan
Dihapus: error PrismaService at index [0]
expect(service.create).toHaveBeenCalledWith({ name: 'Makanan' })
Memastikan DTO diteruskan utuh ke service
Controller yang mengubah data diam-diam akan ketahuan
new Reflector().get<unknown[]>('__guards__', CategoriesController)
Membaca metadata yang diisi @UseGuards pada kelas
Kunci __guards__ salah: hasilnya undefined
expect(guards).toEqual([JwtAuthGuard])
Asersi ketat: gagal bila guard tidak terpasang
toContain pada nilai undefined lolos di Vitest 4: test selalu hijau
Kode: src/products/products.controller.spec.ts
import { Reflector } from '@nestjs/core';
import { Test, TestingModule } from '@nestjs/testing';
import type { Mock } from 'vitest';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { ProductsController } from './products.controller.js';
import { ProductsService } from './products.service.js';

describe('ProductsController', () => {
  let controller: ProductsController;
  let service: { findAll: Mock; remove: Mock };

  beforeEach(async () => {
    // Service palsu: controller hanya meneruskan ke service
    service = { findAll: vi.fn(), remove: vi.fn() };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [ProductsController],
      providers: [{ provide: ProductsService, useValue: service }],
    }).compile();

    controller = module.get<ProductsController>(ProductsController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('findAll meneruskan query ke service', async () => {
    service.findAll.mockResolvedValue([]);

    await controller.findAll({ search: 'teh', lowStock: true });

    expect(service.findAll).toHaveBeenCalledWith({
      search: 'teh',
      lowStock: true,
    });
  });

  it('remove meneruskan id ke service', async () => {
    service.remove.mockResolvedValue(undefined);

    await controller.remove('1');

    expect(service.remove).toHaveBeenCalledWith('1');
  });

  it('dilindungi JwtAuthGuard di tingkat kelas', () => {
    // '__guards__' = kunci metadata yang diisi dekorator @UseGuards()
    const guards = new Reflector().get<unknown[]>(
      '__guards__',
      ProductsController,
    );

    expect(guards).toEqual([JwtAuthGuard]);
  });
});
Sorotan kode: products.controller.spec.ts
Kode yang disorot
Fungsi
Kalau dihapus atau salah
service = { findAll: vi.fn(), remove: vi.fn() }
Hanya method yang dipakai test yang dipalsukan
Memanggil method yang tidak dipalsukan menghasilkan TypeError
controller.findAll({ search: 'teh', lowStock: true })
Query yang sudah divalidasi diteruskan ke service tanpa diubah
Controller yang menambah atau membuang parameter akan ketahuan
expect(service.remove).toHaveBeenCalledWith('1')
id dari URL diteruskan ke service
Salah meneruskan id berarti data lain yang terhapus
expect(guards).toEqual([JwtAuthGuard])
Bukti di level unit bahwa semua route /products terkunci JWT
Guard terhapus: test merah
Fungsi kode per bagian
Bagian kode
Fungsi
{ provide: JwtService, useValue: jwtService }
JWT dipalsukan: sign selalu mengembalikan 'signed-token'. Yang diuji logika AuthService, bukan library @nestjs/jwt
bcrypt tidak dipalsukan
Keamanan hashing adalah tanggung jawab kode kita. Test register memeriksa dua hal: hash bukan 'password123', dan bcrypt.compare terhadap hash itu bernilai true
expect(jwtService.sign).toHaveBeenCalledWith({ sub, email })
Membuktikan token dibuat dari id dan email, bukan dari password
expect(jwtService.sign).not.toHaveBeenCalled()
Membuktikan token tidak dibuat untuk login yang gagal
Spec controller dengan service palsu
Controller hanya meneruskan ke service. Spec bawaan merah karena service asli meminta PrismaService
new Reflector().get('__guards__', Kelas)
Membaca daftar guard yang disimpan @UseGuards(JwtAuthGuard) sebagai metadata kelas. Membuktikan di level unit bahwa controller terkunci
toEqual([JwtAuthGuard])
Asersi ketat: gagal bila guard tidak ada (lihat catatan aslab)
Cara uji dan harapan
npm test
npx tsc --noEmit
npm run lint
Harapan:
• npm test: Test Files 5 passed (5) dan Tests 37 passed (37) (categories service 11, products service 13, categories controller 4, products controller 4, auth service 5).
• npx tsc --noEmit: tanpa output.
• npm run lint: hanya 1 error lama di src/main.ts (no-floating-promises pada bootstrap();). Bukan berasal dari file test. Perbaikannya void bootstrap();, tetapi tidak diubah tanpa persetujuan.
Demo test bisa merah: hapus baris @UseGuards(JwtAuthGuard) dari products.controller.ts, jalankan npm test -- products.controller, lihat test dilindungi JwtAuthGuard merah, lalu kembalikan barisnya.
Perbedaan dengan modul
• Modul tidak punya unit test controller. Ini tambahan karena spec bawaan merah. Dua test terakhir di tiap controller (meneruskan ke service dan metadata guard) boleh dihapus bila ingin lebih dekat ke modul, tetapi should be defined dengan service palsu tetap harus ada.
• Tambahan kecil pada test auth: toHaveBeenCalledWith dan not.toHaveBeenCalled pada sign.
CATATAN UNTUK ASLAB
• Jebakan nyata di Vitest 4: expect(undefined).toContain(x) lolos tanpa error. Test guard versi pertama memakai toContain dan tetap hijau walau @UseGuards sudah dihapus. Diganti toEqual([JwtAuthGuard]). Ini bahan diskusi yang bagus: test yang selalu hijau tidak ada gunanya, dan uji mutasi (merusak kode sengaja) membuktikannya.
• bcrypt.hash(..., 10) di tiap test memakan sekitar 50 sampai 100 ms. Untuk suite besar, pertimbangkan cost rendah di test. Modul tidak membahasnya.
• §12.4.3 tidak menyebut bahwa teks pesan error project berbahasa Indonesia. Test hanya memeriksa tipe exception, jadi tidak terpengaruh.
Bab 4. E2E Test dengan Supertest (§12.5)
Materi: E2E test dengan Supertest
E2E test membangun aplikasi Nest sungguhan dari AppModule, lalu menembak endpoint lewat HTTP memakai Supertest. Semua lapisan ikut berjalan: guard, pipe, filter, controller, service, Prisma, dan PostgreSQL.
Jebakan klasik: main.ts tidak dijalankan oleh test runner. Konfigurasi global di sana (ValidationPipe, HttpExceptionFilter) harus dipasang ulang di test. Tanpa itu, test yang mengharapkan 400 gagal karena validasi tidak aktif.
Aturan kebersihan E2E
Alasan
Data unik per-run (randomUUID())
Test bisa diulang tanpa bentrok kendala @unique
Bersihkan di afterAll, hanya data milik test
Database dev tidak tercemar dan data asli tidak ikut terhapus
Selalu app.close()
Menutup koneksi Prisma; bila lupa, proses test menggantung
Shared state yang disengaja (accessToken, productId)
Menguji satu alur utuh; konsekuensinya satu test gagal membuat test sesudahnya ikut merah
Tujuan: menguji aplikasi utuh lewat HTTP: guard JWT, validasi, filter error, controller, service, Prisma, sampai PostgreSQL. Alurnya sama seperti modul: proteksi, register, login, CRUD, lalu 404.
Keputusan yang dipakai: E2E memakai database dev dengan data unik per-run dan cleanup terbatas pada data milik test sendiri (seperti modul, tanpa database test terpisah).
File yang diubah atau ditambah:
• inventaris-be/vitest.config.e2e.ts (lama, ditambah setupFiles)
• inventaris-be/test/app.e2e-spec.ts (lama, isi diganti jadi smoke test)
• inventaris-be/test/inventaris.e2e-spec.ts (baru)
Folder test/ sudah ada, jadi tidak perlu mkdir. Service, controller, dan main.ts tidak diubah.
Kode: vitest.config.e2e.ts
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['**/*.e2e-spec.ts'],
    // Memuat .env (DATABASE_URL, JWT_SECRET) sebelum test berjalan
    setupFiles: ['dotenv/config'],
  },
});
Kode: test/app.e2e-spec.ts
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter.js';

describe('App (e2e smoke)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    // main.ts TIDAK ikut dijalankan: pasang ulang konfigurasi globalnya
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    app.useGlobalFilters(new HttpExceptionFilter());
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('aplikasi berhasil start & rute yang tidak ada -> 404 berformat filter', async () => {
    const res = await request(app.getHttpServer()).get('/').expect(404);

    expect(res.body.statusCode).toBe(404);
    expect(res.body.path).toBe('/');
    expect(res.body.timestamp).toEqual(expect.any(String));
  });
});
Kode: test/inventaris.e2e-spec.ts
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

describe('Auth + Inventaris (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  // Semua data unik per-run agar test bisa diulang tanpa bentrok @unique,
  // dan agar cleanup hanya menyentuh data milik test ini.
  const runId = randomUUID();
  const email = `e2e-${runId}@example.com`;
  const password = 'password123';
  const categoryName = `e2e-kategori-${runId}`;
  const sku = `E2E-${runId}`;

  let accessToken: string;
  let categoryId: string;
  let productId: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    // PENTING: konfigurasi global di main.ts TIDAK ikut otomatis, pasang ulang
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    app.useGlobalFilters(new HttpExceptionFilter());
    await app.init();

    prisma = moduleFixture.get(PrismaService);
  });

  afterAll(async () => {
    // Bersihkan HANYA data milik test ini (dicari lewat nilai unik per-run).
    // Urutan: produk dulu (relasi Restrict), baru kategori, lalu user.
    await prisma.product.deleteMany({ where: { sku } });
    await prisma.category.deleteMany({ where: { name: categoryName } });
    await prisma.user.deleteMany({ where: { email } });
    await app.close();
  });

  describe('proteksi & autentikasi', () => {
    it('GET /products tanpa token -> 401', async () => {
      await request(app.getHttpServer()).get('/products').expect(401);
    });

    it('GET /categories tanpa token -> 401', async () => {
      await request(app.getHttpServer()).get('/categories').expect(401);
    });

    it('POST /auth/register -> 201 berisi accessToken (tanpa passwordHash)', async () => {
      const res = await request(app.getHttpServer())
        .post('/auth/register')
        .send({ email, password })
        .expect(201);

      expect(res.body.accessToken).toEqual(expect.any(String));
      expect(res.body.user.email).toBe(email);
      expect(res.body.user).not.toHaveProperty('passwordHash');
    });

    it('POST /auth/register email duplikat -> 409', async () => {
      const res = await request(app.getHttpServer())
        .post('/auth/register')
        .send({ email, password })
        .expect(409);

      // bentuk error dari HttpExceptionFilter yang dibaca frontend (api.ts)
      expect(res.body.message.message).toBe('Email sudah terdaftar');
    });

    it('POST /auth/register password pendek -> 400', async () => {
      await request(app.getHttpServer())
        .post('/auth/register')
        .send({ email: `short-${runId}@example.com`, password: '123' })
        .expect(400);
    });

    it('POST /auth/login password salah -> 401', async () => {
      const res = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email, password: 'wrong-password' })
        .expect(401);

      expect(res.body.message.message).toBe('Email atau password salah');
    });

    it('POST /auth/login kredensial benar -> 200 berisi accessToken', async () => {
      const res = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email, password })
        .expect(200);

      expect(res.body.accessToken).toEqual(expect.any(String));
      accessToken = res.body.accessToken; // dipakai request berikutnya
    });

    it('GET /products dengan token yang diubah -> 401', async () => {
      await request(app.getHttpServer())
        .get('/products')
        .set('Authorization', `Bearer ${accessToken}x`)
        .expect(401);
    });
  });

  describe('categories', () => {
    it('POST /categories nama kosong -> 400', async () => {
      await request(app.getHttpServer())
        .post('/categories')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ name: '' })
        .expect(400);
    });

    it('POST /categories body valid + token -> 201', async () => {
      const res = await request(app.getHttpServer())
        .post('/categories')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ name: categoryName })
        .expect(201);

      expect(res.body.id).toEqual(expect.any(String));
      expect(res.body.name).toBe(categoryName);
      categoryId = res.body.id;
    });

    it('POST /categories nama sama -> 409', async () => {
      await request(app.getHttpServer())
        .post('/categories')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ name: categoryName })
        .expect(409);
    });
  });

  describe('products', () => {
    it('POST /products stok negatif -> 400', async () => {
      await request(app.getHttpServer())
        .post('/products')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ name: 'Uji', sku, price: 1000, stock: -1, categoryId })
        .expect(400);
    });

    it('POST /products field asing -> 400 (forbidNonWhitelisted)', async () => {
      await request(app.getHttpServer())
        .post('/products')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ name: 'Uji', sku, price: 1000, foo: 1, categoryId })
        .expect(400);
    });

    it('POST /products kategori tidak ada -> 400', async () => {
      await request(app.getHttpServer())
        .post('/products')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          name: 'Uji',
          sku,
          price: 1000,
          categoryId: '11111111-1111-4111-8111-111111111111',
        })
        .expect(400);
    });

    it('POST /products body valid + token -> 201', async () => {
      const res = await request(app.getHttpServer())
        .post('/products')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ name: 'Teh Botol E2E', sku, price: 5000, stock: 3, categoryId })
        .expect(201);

      expect(res.body.id).toEqual(expect.any(String));
      expect(res.body.sku).toBe(sku);
      expect(res.body.category.id).toBe(categoryId);
      productId = res.body.id;
    });

    it('POST /products SKU sama -> 409', async () => {
      await request(app.getHttpServer())
        .post('/products')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ name: 'Duplikat', sku, price: 1000, categoryId })
        .expect(409);
    });

    it('GET /products dengan token -> 200 dan memuat produk yang dibuat', async () => {
      const res = await request(app.getHttpServer())
        .get('/products')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      // kontrak Modul 9: array JSON langsung, bukan dibungkus objek
      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body.some((p: { id: string }) => p.id === productId)).toBe(
        true,
      );
    });

    it('GET /products?lowStock=true memuat produk dengan stok menipis (3 <= 5)', async () => {
      const res = await request(app.getHttpServer())
        .get('/products?lowStock=true')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      expect(res.body.some((p: { id: string }) => p.id === productId)).toBe(
        true,
      );
    });

    it('PATCH /products/:id mengubah stok -> 200', async () => {
      const res = await request(app.getHttpServer())
        .patch(`/products/${productId}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ stock: 50 })
        .expect(200);

      expect(res.body.stock).toBe(50);
    });

    it('GET /products?lowStock=true setelah stok 50 -> produk tidak ikut', async () => {
      const res = await request(app.getHttpServer())
        .get('/products?lowStock=true')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      expect(res.body.some((p: { id: string }) => p.id === productId)).toBe(
        false,
      );
    });
  });

  describe('penghapusan', () => {
    it('DELETE /categories/:id saat masih dipakai produk -> 409', async () => {
      await request(app.getHttpServer())
        .delete(`/categories/${categoryId}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(409);
    });

    it('DELETE /products/:id -> 204', async () => {
      await request(app.getHttpServer())
        .delete(`/products/${productId}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(204);
    });

    it('GET /products/:id setelah dihapus -> 404', async () => {
      await request(app.getHttpServer())
        .get(`/products/${productId}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(404);
    });

    it('DELETE /categories/:id setelah tidak dipakai -> 204', async () => {
      await request(app.getHttpServer())
        .delete(`/categories/${categoryId}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(204);
    });

    it('GET /categories/:id setelah dihapus -> 404', async () => {
      await request(app.getHttpServer())
        .get(`/categories/${categoryId}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(404);
    });
  });
});
Fungsi kode per bagian
Bagian kode
Fungsi
Test.createTestingModule({ imports: [AppModule] })
Membangun aplikasi sungguhan dari AppModule (Prisma, Auth, Categories, Products, ConfigModule, guard). Tidak ada yang dipalsukan
app.useGlobalPipes(...) dan app.useGlobalFilters(...)
Memasang ulang konfigurasi main.ts. main.ts tidak dijalankan oleh test runner, jadi tanpa dua baris ini validasi 400 dan format error tidak aktif
app.getHttpServer() + request(...)
Supertest menjalankan server di port acak dan mengirim request HTTP sungguhan. Tidak perlu npm run start:dev, tidak bentrok dengan port 3001
runId = randomUUID()
Email, nama kategori, dan SKU unik per-run, sehingga npm run test:e2e bisa diulang tanpa bentrok @unique
afterAll dengan deleteMany
Menghapus HANYA data milik test (dicari lewat nilai unik). Urutan: produk, kategori, user (relasi Restrict). app.close() menutup koneksi Prisma; bila lupa, proses test menggantung
accessToken, categoryId, productId
Shared state yang disengaja: diisi di test sebelumnya, dipakai berikutnya. Konsekuensinya, bila satu test gagal, test sesudahnya ikut merah. Baca error pertama saja
res.body.message.message
Bentuk error dari HttpExceptionFilter yang dibaca frontend (src/api.ts: body.message?.message ?? body.message)
setupFiles: ['dotenv/config']
Memuat .env sebelum test berjalan (padanan jest-e2e.json di modul)
Cara uji dan harapan
Prasyarat: .env di salinan demo berisi DATABASE_URL dan JWT_SECRET, dan database sudah termigrasi.
npm run test:e2e
Harapan pada tahap ini:
 ✓ test/app.e2e-spec.ts (1 test)
 ✓ test/inventaris.e2e-spec.ts (25 tests)
 Test Files  2 passed (2)
      Tests  26 passed (26)
(Setelah Bab 6 jumlahnya menjadi 32 karena ada 6 test pagination.)
Jalankan dua kali untuk membuktikan data unik per-run bisa diulang. Lalu buka npx prisma studio dan pastikan tidak ada baris sisa: tabel users dengan e2e-...@example.com, tabel categories dengan e2e-kategori-..., tabel products dengan SKU E2E-.... Data asli harus utuh.
Demo jebakan modul: komentari blok app.useGlobalPipes(...) di inventaris.e2e-spec.ts, jalankan npm run test:e2e, lihat banyak test merah (validasi 400 tidak aktif), lalu kembalikan. Itulah alasan konfigurasi global harus dipasang ulang.
Perbedaan dengan modul
• Jest menjadi Vitest. setupFiles pindah dari test/jest-e2e.json ke vitest.config.e2e.ts.
• tasks.e2e-spec.ts menjadi inventaris.e2e-spec.ts yang mencakup Category, Product, dan Auth.
• test/app.e2e-spec.ts bawaan mengharapkan GET / mengembalikan Hello World!, padahal AppController sudah tidak ada. Isinya diganti smoke test kecil.
• Cleanup memakai nilai unik (sku, name, email), bukan createdTaskId. Cleanup tetap jalan walau test berhenti sebelum id sempat tersimpan.
• Ditambah test untuk kasus nyata project: SKU kembar (409), field asing (400), filter lowStock, dan kategori yang masih dipakai (409).
Status pengujian
• Sudah diuji di sandbox: alur HTTP lengkap memakai Prisma palsu di memori. Uji mutasi: tanpa ValidationPipe sekitar belasan test merah; tanpa filter 2 test merah.
• Belum terbukti: perilaku PostgreSQL sungguhan (kode error P2002/P2003, default minStock, pemuatan .env, waktu koneksi). Ini hanya bisa dicek di komputer Anda.
CATATAN UNTUK ASLAB
• §12.5 menyebut tanpa setupFiles: dotenv/config maka JwtStrategy memakai secret kosong. Di project ini tidak begitu: ConfigModule.forRoot sendiri memuat .env dan menolak start bila JWT_SECRET kosong. setupFiles kemungkinan tidak wajib di sini; dipertahankan karena modul memintanya (belum dibuktikan, bisa dicoba dengan mengomentarinya).
• Konfigurasi ValidationPipe ditulis dua kali (di main.ts dan di tiap spec). Bila salah satu berubah, test bisa hijau padahal aplikasi berbeda. Solusi umum: satu fungsi configureApp(app) yang dipakai bersama. Ini akan mengubah main.ts, jadi tidak dilakukan tanpa izin.
• Output modul 12 passed tidak berlaku (jumlah test berbeda). Kode modul memakai from 'crypto' dan supertest/types tanpa .js; di project ESM ini dipakai node:crypto dan supertest/types.js.
• test.http G4 menulis harus 400 padahal yang dikembalikan 409. Test E2E ini memeriksa 409.
Bab 5. Coverage (§12.4.4)
Materi: membaca coverage
Coverage mengukur seberapa banyak kode dijalankan oleh test.
Kolom
Arti
% Stmts / % Lines
Persen baris kode yang dijalankan minimal sekali
% Branch
Persen cabang (if, ? :, ??) yang kedua sisinya diuji
% Funcs
Persen fungsi yang dipanggil minimal sekali
Uncovered Line #
Nomor baris yang belum pernah dijalankan: daftar tugas test berikutnya
Cakupan 100% bukan jaminan bebas bug, karena baris yang dijalankan belum tentu diperiksa hasilnya. Tetapi cakupan rendah pada service inti adalah tanda ada perilaku yang belum diuji. Perhatikan juga apa yang diukur: di project ini coverage hanya berasal dari unit test, sehingga kode yang hanya dijalankan lewat E2E (filter, strategy, main.ts) tampak 0%.
Tujuan: membaca seberapa banyak kode yang dijalankan oleh test.
File yang diubah: inventaris-be/vitest.config.ts. Skrip test:cov dan paket @vitest/coverage-v8 sudah ada di package.json.
Kode: vitest.config.ts
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Resolves the path aliases declared in tsconfig.json, including the ones
  // added by `nest g library`. Requires Vite 8, which ships this option.
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['**/*.spec.ts'],
    coverage: {
      provider: 'v8',
      // Padanan collectCoverageFrom di Jest: hitung semua file di src/,
      // termasuk yang belum pernah di-import oleh test
      include: ['src/**/*.ts'],
      exclude: ['src/**/*.spec.ts'],
      reporter: ['text', 'html'],
      reportsDirectory: './coverage',
    },
  },
});
Fungsi kode
Opsi
Fungsi
provider: 'v8'
Memakai pengukur cakupan bawaan Node (paket @vitest/coverage-v8)
include: ['src/**/*.ts']
Menghitung semua file di src/. Tanpa ini Vitest hanya menghitung file yang di-import test, sehingga file yang tidak pernah disentuh tidak muncul sama sekali
exclude: ['src/**/*.spec.ts']
File test tidak ikut dihitung
reporter: ['text', 'html']
Tabel di terminal dan laporan di coverage/index.html
reportsDirectory: './coverage'
Lokasi laporan. Folder ini sudah ada di .gitignore
Cara uji dan harapan
npm run test:cov
Harapan: semua test hijau, tabel cakupan tampil, dan folder coverage/ terbentuk (buka coverage/index.html di browser).
Hasil di sandbox (hanya unit test; E2E tidak ikut dihitung):
File
Hasil
Arti
keseluruhan
sekitar 53% Stmts
file yang hanya dijalankan lewat E2E ikut dihitung 0%
auth.service.ts, categories.service.ts
100% Stmts
logika inti teruji penuh
main.ts, http-exception.filter.ts, jwt.strategy.ts
0%
hanya dijalankan lewat E2E, tidak dihitung di sini
src/auth/strategies/jwt-auth.guard.ts
0%
duplikat tak terpakai dari guards/jwt-auth.guard.ts (temuan di luar modul)
Bahan diskusi: cakupan 100% bukan jaminan bebas bug, tetapi cakupan rendah pada service inti menandakan ada perilaku yang belum diuji. Kolom % Branch menghitung cabang if, ? :, ?? yang kedua sisinya diuji.
CATATAN UNTUK ASLAB
• Di Jest, collectCoverageFrom menghitung semua file. Di Vitest 4 default-nya hanya file yang dimuat test, jadi coverage.include wajib diisi agar sepadan dengan modul.
• Modul membahas test:cov hanya untuk service. Di project ini E2E tidak ikut dihitung, sehingga filter dan strategy tampak 0%. Jelaskan perbedaan ini ke mahasiswa.
Bab 6. Optimisasi Query: Filter di Database, Pagination, select (§12.6.1 sampai §12.6.4)
Materi: tiga masalah query dan cara mengatasinya
Query yang benar belum tentu cepat. Tiga masalah paling umum:
1.  Over-fetching: mengambil kolom yang tidak dipakai. Solusi: select untuk memilih kolom seperlunya (paling berguna untuk kolom besar seperti teks panjang).
2.  Mengambil terlalu banyak baris: satu respons berisi seluruh tabel tidak berskala. Solusi: pagination dengan skip (OFFSET) dan take (LIMIT), dengan batas atas keras agar take=9999999 ditolak.
3.  Menyaring di tempat yang salah: menarik semua baris ke aplikasi lalu menyaring di JavaScript berarti seluruh tabel ditransfer dari database lebih dulu. Solusi: kirim kondisi sebagai WHERE supaya database hanya mengembalikan baris yang cocok.
Perbandingan penyaringan:
// SALAH: menarik SEMUA produk ke memori aplikasi, lalu menyaring di JavaScript
const all = await this.prisma.product.findMany();
return all.filter((p) => p.stock <= p.minStock);

// BENAR: kondisi dikirim sebagai WHERE ke basis data
return this.prisma.product.findMany({
  where: { stock: { lte: this.prisma.product.fields.minStock } },
});
Nilai pada where dikirim Prisma sebagai parameter terpisah dari perintah SQL (parameterized query). Inilah alasan ORM aman dari SQL Injection secara bawaan (Modul 11). Karena pagination bekerja pada hasil query, filter harus ada di database sebelum skip dan take; bila disaring di JavaScript setelah take, hasilnya salah.
Tujuan: mengatasi tiga masalah performa query dan membuktikan perilaku tidak berubah lewat test.
Tiga masalah umum (§12.6.1)
Masalah
Gejala
Di project ini
Over-fetching
Respons besar walau UI butuh sedikit kolom
include: { category: true } mengambil seluruh kolom kategori. select disiapkan sebagai opsi (komentar)
Full table scan
Query makin lambat seiring tabel membesar
ORDER BY createdAt dan WHERE categoryId tanpa index (diatasi di Bab 7)
N+1 query
1 query daftar + N query kecil per baris
CategoriesService.findAll sudah memakai _count, jadi satu panggilan
Urutan pengerjaan berbeda dari modul: filter di database (§12.6.4) dikerjakan sebelum pagination (§12.6.3). Alasannya, lowStock sebelumnya disaring di JavaScript setelah data ditarik. Bila pagination dipasang lebih dulu, penyaringan terjadi di dalam satu halaman saja sehingga hasilnya salah.
File yang diubah:
• inventaris-be/src/products/products.service.ts
• inventaris-be/src/products/dto/query-product.dto.ts
• inventaris-be/src/products/products.service.spec.ts
• inventaris-be/test/inventaris.e2e-spec.ts
Kode: src/products/products.service.ts
Tambahkan satu baris const DEFAULT_TAKE = 20; tepat di atas @Injectable(), lalu ganti seluruh method findAll dengan ini (hapus async dan await lama):
  findAll(query: QueryProductDto) {
    return this.prisma.product.findMany({
      where: {
        categoryId: query.categoryId,
        name: query.search
          ? { contains: query.search, mode: 'insensitive' }
          : undefined,
        // lowStock disaring di basis data: stock <= minStock (bandingkan 2 kolom)
        stock: query.lowStock
          ? { lte: this.prisma.product.fields.minStock }
          : undefined,
      },
      include: { category: true },
      // Opsi 12.6.2: ambil kolom seperlunya. HATI-HATI: form edit di frontend
      // memakai description & categoryId, jangan dihilangkan.
      // select: {
      //   id: true, name: true, sku: true, description: true, price: true,
      //   stock: true, minStock: true, categoryId: true,
      //   createdAt: true, updatedAt: true,
      //   category: { select: { id: true, name: true } },
      // },
      orderBy: { createdAt: 'desc' },
      skip: query.skip ?? 0,
      take: query.take ?? DEFAULT_TAKE,
    });
  }
Kode: src/products/dto/query-product.dto.ts (ganti seluruh isi)
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
} from 'class-validator';

export class QueryProductDto {
  @IsOptional()
  @IsUUID()
  categoryId?: string;

  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  lowStock?: boolean;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  skip?: number; // berapa baris dilewati (offset)

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100) // batas atas keras: cegah take=1000000
  take?: number; // berapa baris diambil (limit)
}
Kode: src/products/products.service.spec.ts (ganti bagian atas)
Ganti bagian atas file, dari baris pertama sampai penutup describe('findAll'), dengan kode berikut. Bagian findOne, create, update, dan remove di bawahnya tidak berubah.
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import type { Mock } from 'vitest';
import { PrismaService } from '../prisma/prisma.service.js';
import { ProductsService } from './products.service.js';

function prismaError(code: string) {
  return new Prisma.PrismaClientKnownRequestError('mock error', {
    code,
    clientVersion: 'test',
  });
}

const dto = {
  name: 'Teh Botol',
  sku: 'TB-001',
  price: 5000,
  stock: 3,
  categoryId: '11111111-1111-4111-8111-111111111111',
};

describe('ProductsService', () => {
  let service: ProductsService;
  let prisma: {
    product: {
      findMany: Mock;
      findUnique: Mock;
      create: Mock;
      update: Mock;
      delete: Mock;
      fields: { minStock: unknown };
    };
  };

  // Penanda palsu untuk kolom minStock (pada Prisma asli: FieldRef)
  const minStockRef = { fieldRef: 'minStock' };

  beforeEach(async () => {
    prisma = {
      product: {
        findMany: vi.fn(),
        findUnique: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
        fields: { minStock: minStockRef },
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProductsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = module.get<ProductsService>(ProductsService);
  });

  describe('findAll', () => {
    it('tanpa filter: pagination default (skip 0, take 20), terbaru dulu, menyertakan kategori', async () => {
      prisma.product.findMany.mockResolvedValue([]);

      await service.findAll({});

      expect(prisma.product.findMany).toHaveBeenCalledWith({
        where: { categoryId: undefined, name: undefined, stock: undefined },
        include: { category: true },
        orderBy: { createdAt: 'desc' },
        skip: 0,
        take: 20,
      });
    });

    it('memakai categoryId, pencarian nama (tidak peka huruf besar) & pagination kustom', async () => {
      prisma.product.findMany.mockResolvedValue([]);

      await service.findAll({
        categoryId: 'cat-1',
        search: 'teh',
        skip: 10,
        take: 5,
      });

      expect(prisma.product.findMany).toHaveBeenCalledWith({
        where: {
          categoryId: 'cat-1',
          name: { contains: 'teh', mode: 'insensitive' },
          stock: undefined,
        },
        include: { category: true },
        orderBy: { createdAt: 'desc' },
        skip: 10,
        take: 5,
      });
    });

    it('lowStock=true menyaring di basis data: stock <= kolom minStock', async () => {
      prisma.product.findMany.mockResolvedValue([]);

      await service.findAll({ lowStock: true });

      expect(prisma.product.findMany).toHaveBeenCalledWith({
        where: {
          categoryId: undefined,
          name: undefined,
          stock: { lte: minStockRef },
        },
        include: { category: true },
        orderBy: { createdAt: 'desc' },
        skip: 0,
        take: 20,
      });
    });

    it('meneruskan hasil dari basis data apa adanya (tanpa penyaringan di JavaScript)', async () => {
      const rows = [
        { id: '1', stock: 2, minStock: 5 },
        { id: '3', stock: 50, minStock: 5 },
      ];
      prisma.product.findMany.mockResolvedValue(rows);

      await expect(service.findAll({ lowStock: true })).resolves.toEqual(rows);
    });
  });
Kode: blok pagination di test/inventaris.e2e-spec.ts
Sisipkan blok ini tepat sebelum describe('penghapusan', ...):
  describe('pagination (skip/take)', () => {
    it('GET /products?take=1 -> paling banyak 1 baris', async () => {
      const res = await request(app.getHttpServer())
        .get('/products?take=1')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      expect(res.body).toHaveLength(1);
    });

    it('GET /products?categoryId=...&take=1 -> produk milik kategori test', async () => {
      const res = await request(app.getHttpServer())
        .get(`/products?categoryId=${categoryId}&skip=0&take=1`)
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      expect(res.body).toHaveLength(1);
      expect(res.body[0].id).toBe(productId);
    });

    it('GET /products?categoryId=...&skip=1 -> kosong (hanya ada 1 produk)', async () => {
      const res = await request(app.getHttpServer())
        .get(`/products?categoryId=${categoryId}&skip=1`)
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      expect(res.body).toEqual([]);
    });

    it('GET /products?take=101 -> 400 (melebihi @Max(100))', async () => {
      await request(app.getHttpServer())
        .get('/products?take=101')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(400);
    });

    it('GET /products?skip=-1 -> 400', async () => {
      await request(app.getHttpServer())
        .get('/products?skip=-1')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(400);
    });

    it('GET /products?take=abc -> 400 (bukan angka)', async () => {
      await request(app.getHttpServer())
        .get('/products?take=abc')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(400);
    });
  });
Fungsi kode per bagian
Bagian kode
Fungsi
stock: { lte: this.prisma.product.fields.minStock }
Field reference Prisma: membandingkan dua kolom di basis data. SQL-nya WHERE stock <= minStock. Sebelumnya data ditarik semua lalu disaring di JavaScript (§12.6.4 menyebutnya cara yang salah)
skip: query.skip ?? 0, take: query.take ?? DEFAULT_TAKE
Pagination: Prisma menerjemahkannya menjadi OFFSET dan LIMIT. Default 20 baris
@Type(() => Number) dan @Transform
Query string selalu berupa teks (10, true). Dekorator ini mengubahnya sebelum divalidasi, dibantu transform: true di ValidationPipe
@Max(100)
Batas atas keras: mencegah ?take=9999999 membebani database dan jaringan
// select: {...} (komentar)
Opsi §12.6.2: ambil kolom seperlunya. Prisma tidak boleh memakai select dan include sekaligus di level atas, jadi kategori memakai select bersarang. Dikomentari karena form edit frontend memakai description dan categoryId
fields: { minStock: minStockRef } di spec
Mock menyediakan penanda palsu untuk kolom minStock, karena service memanggil this.prisma.product.fields.minStock
Test pagination di E2E
Memakai kategori unik milik test sehingga hasilnya pasti dan tidak bergantung isi database
Cara uji dan harapan
npm test
npm run test:e2e
Harapan:
• npm test: Test Files 5 passed (5) dan Tests 37 passed (37).
• npm run test:e2e: Test Files 2 passed (2) dan Tests 32 passed (32) (1 smoke + 31).
Uji manual dengan REST Client (isi token dari login):
GET http://localhost:3001/products?skip=0&take=10
Authorization: Bearer <token>

GET http://localhost:3001/products?lowStock=true
Authorization: Bearer <token>

GET http://localhost:3001/products?take=101
Authorization: Bearer <token>
Harapan: yang pertama 200 dengan maksimal 10 baris, yang kedua 200 hanya berisi produk dengan stock <= minStock, yang ketiga 400.
Demo test bisa merah: ubah DEFAULT_TAKE = 20 menjadi 21, jalankan npm test -- products.service, lihat test default pagination merah, lalu kembalikan.
Status pengujian
• Sudah diuji di sandbox: unit test (37 hijau) dan E2E dengan Prisma palsu (32 hijau).
• Belum terbukti: fields.minStock pada Prisma 6.19.3 asli. Ini contoh yang sama dengan dokumentasi field reference Prisma, tetapi sandbox tidak punya engine Prisma. Test E2E lowStock di komputer Anda adalah bukti satu-satunya. Bila gagal dengan error Prisma, laporkan.
CATATAN UNTUK ASLAB
• Urutan modul (pagination §12.6.3 sebelum filter §12.6.4) tidak masalah untuk contoh done yang sederhana, tetapi salah bila filter dilakukan di JavaScript setelah take.
• Konsekuensi untuk frontend: App.tsx memanggil /products tanpa skip/take, jadi DEFAULT_TAKE = 20 membuat UI hanya menampilkan 20 produk terbaru secara diam-diam. Pada modul, Task Manager mengalami hal yang sama. Jelaskan sebagai trade-off pagination.
• Pagination yang mengembalikan array tidak memberi tahu total data, jadi UI tidak bisa membuat nomor halaman. OFFSET yang besar juga tetap harus melewati baris-baris sebelumnya.
• §12.6.2 hanya menampilkan select tanpa menjelaskan bahwa select dan include tidak bisa digabung di level atas Prisma.
Bab 7. Index Basis Data lewat Migrasi (§12.6.5)
Materi: index basis data
Index adalah struktur tambahan (B-tree pada PostgreSQL) yang menyimpan nilai kolom dalam urutan terurut beserta letak barisnya, seperti daftar isi buku. Tanpa index, WHERE categoryId = ... memaksa PostgreSQL memindai seluruh tabel (Seq Scan), dan ORDER BY createdAt DESC memaksanya mengurutkan seluruh hasil.
Aspek
Penjelasan
Manfaat
Pencarian, filter, dan pengurutan pada kolom ter-index jauh lebih cepat pada tabel besar
Biaya
Setiap INSERT dan UPDATE ikut memperbarui index, dan index memakan ruang disk
Kapan dipakai
Kolom yang sering muncul di WHERE dan ORDER BY
Kapan kurang berguna
Kolom dengan sedikit nilai berbeda (boolean), dan pencarian berpola %teks%
Siapa yang memutuskan
Query planner PostgreSQL memilih memakai index atau tidak berdasarkan statistik data (Bab 8)
Index dibentuk lewat migrasi Prisma sehingga riwayatnya ikut di Git: tim lain dan server produksi memperoleh index yang sama lewat npx prisma migrate deploy.
Tujuan: mempercepat filter dan pengurutan dengan index, dan membentuknya lewat migrasi Prisma agar tim lain dan server produksi memperoleh index yang sama.
File yang diubah dan ditambah:
• inventaris-be/prisma/schema.prisma (diubah, tambah 2 baris @@index)
• inventaris-be/prisma/migrations/<timestamp>_add_product_indexes/migration.sql (baru, dibuat otomatis oleh migrate dev)
Kode: prisma/schema.prisma (model Product)
Tambahkan dua baris @@index di model Product, sebelum @@map:
  updatedAt   DateTime @updatedAt

  @@index([categoryId]) // dipakai filter ?categoryId=, count per kategori, relasi
  @@index([createdAt]) // dipakai ORDER BY createdAt DESC (default daftar produk)
  @@map("products")
}
Perintah migrasi
npx prisma migrate dev --name add_product_indexes
Isi migration.sql yang diharapkan (urutan bisa berbeda):
-- CreateIndex
CREATE INDEX "products_categoryId_idx" ON "products"("categoryId");

-- CreateIndex
CREATE INDEX "products_createdAt_idx" ON "products"("createdAt");
PERHATIAN: bila migrate dev menampilkan peringatan drift atau menawarkan reset (All data will be lost), jawab No dan salin pesannya. Migrasi yang normal hanya menambah index dan tidak menghapus data.
Fungsi kode
Bagian
Fungsi
@@index([createdAt])
Index untuk ORDER BY createdAt DESC LIMIT n: PostgreSQL menelusuri index dari belakang tanpa mengurutkan seluruh tabel
@@index([categoryId])
Index untuk WHERE categoryId = ..., untuk count per kategori (dipakai saat hapus kategori), dan untuk _count di daftar kategori. PostgreSQL tidak membuat index otomatis pada kolom foreign key
Kolom name tidak di-index
Pencarian contains dengan ILIKE berpola %teh% tidak bisa memakai index biasa
Folder prisma/migrations/
Wajib di-commit. Riwayat inilah yang membuat tim lain dan server produksi membentuk struktur yang sama lewat npx prisma migrate deploy
Index mempercepat baca, tetapi sedikit memperlambat tulis (setiap INSERT dan UPDATE ikut memperbarui index) dan memakan ruang disk. Beri index hanya pada kolom yang benar-benar dipakai.
Cara uji dan harapan
1.  Setelah migrate dev, periksa bahwa folder prisma/migrations/<timestamp>_add_product_indexes/ terbentuk dan isinya dua CREATE INDEX.
2.  Di pgAdmin (database webpro) jalankan:
SELECT indexname FROM pg_indexes WHERE tablename = 'products';
Harapan: daftar memuat products_pkey, products_sku_key, products_categoryId_idx, dan products_createdAt_idx.
3.  Jalankan ulang npm test dan npm run test:e2e. Harapan: tetap 37 dan 32 test hijau (perilaku aplikasi tidak berubah, hanya lebih cepat).
Status pengujian
• Sudah diuji di sandbox: SQL CREATE INDEX setara dijalankan di PostgreSQL 16 dan berhasil. Tabel products hasil migrasi asli project memang belum punya index selain products_pkey dan products_sku_key.
• Belum terbukti: teks SQL yang dihasilkan prisma migrate dev dan validasi schema oleh Prisma (engine diblokir di sandbox). Nama index mengikuti pola migrasi lama (products_sku_key).
CATATAN UNTUK ASLAB
• §12.6.5 menulis migrasi dengan nama tabel "Task" dan index Task_done_idx. Itu keliru karena @@map("tasks") membuat nama tabel dan index menjadi tasks_.... Di project ini nama tabelnya products.
• @@index([done]) pada kolom boolean umumnya jarang dipakai planner PostgreSQL karena selektivitasnya rendah. Ini pengetahuan umum yang belum diuji di sini; modul sebaiknya mencatatnya.
• Bagian modul tentang index hanya menyebut dampaknya secara umum, tanpa bukti. Bab 8 menambahkan buktinya.
Bab 8. Bukti Dampak: EXPLAIN ANALYZE, Query Logging, dan N+1 (Tujuan 6 dan 8)
Materi: mengukur sebelum mengoptimalkan
Dugaan tentang performa sering keliru, jadi ukur. EXPLAIN menampilkan rencana query tanpa menjalankannya. EXPLAIN ANALYZE benar-benar menjalankan query lalu menampilkan rencana beserta waktu dan jumlah baris yang nyata (aman untuk SELECT, hati-hati untuk INSERT, UPDATE, DELETE). Rencana dibaca dari node terdalam ke luar: yang paling menjorok adalah langkah pertama.
Dua hal yang dicari: jenis pemindaian (Seq Scan berarti seluruh tabel dibaca, Index Scan berarti index dipakai) dan Rows Removed by Filter (baris yang dibaca lalu dibuang: kerja sia-sia).
N+1 query terjadi saat satu query daftar diikuti N query kecil di dalam perulangan, misalnya menghitung produk tiap kategori satu per satu. Solusinya mengambil data relasi dalam satu panggilan (include, _count, atau join). Query log (bagian B) membuat jumlah query terlihat.
Catatan: isi modul tidak memuat kode untuk EXPLAIN ANALYZE, query logging, maupun contoh N+1. Bab ini tambahan dari penyusun dan sudah ditandai di Bab 10.
File project yang berubah: tidak ada untuk EXPLAIN ANALYZE (dijalankan di pgAdmin). src/prisma/prisma.service.ts hanya berubah bila query logging dipakai (opsional).
A. Bukti dengan EXPLAIN ANALYZE
Jalankan di pgAdmin (Query Tool pada database webpro), bagian demi bagian. Skrip memakai schema terpisah bench, jadi tabel products asli tidak tersentuh dan migrasi Prisma tidak terganggu. EXPLAIN ANALYZE pada SELECT hanya membaca data.
Bagian 1. Siapkan 200.000 baris contoh (tanpa index):
CREATE SCHEMA bench;
CREATE TABLE bench.products (LIKE public.products INCLUDING DEFAULTS);

INSERT INTO bench.products (id, name, sku, description, price, stock, "minStock", "categoryId", "createdAt", "updatedAt")
SELECT gen_random_uuid()::text, 'Produk ' || g, 'SKU-' || g, repeat('x', 200),
       (random() * 100000)::int, (random() * 100)::int, 5, 'cat-' || (g % 20),
       now() - (g || ' seconds')::interval, now()
FROM generate_series(1, 200000) g;
ANALYZE bench.products;
Bagian 2. Ukur SEBELUM index (jalankan tiap query 2 sampai 3 kali, ambil yang stabil):
EXPLAIN ANALYZE SELECT * FROM bench.products WHERE "categoryId" = 'cat-3' ORDER BY "createdAt" DESC LIMIT 20 OFFSET 0;
EXPLAIN ANALYZE SELECT * FROM bench.products ORDER BY "createdAt" DESC LIMIT 20 OFFSET 0;
EXPLAIN ANALYZE SELECT * FROM bench.products WHERE stock <= "minStock" ORDER BY "createdAt" DESC LIMIT 20 OFFSET 0;
EXPLAIN ANALYZE SELECT count(*) FROM bench.products WHERE "categoryId" = 'cat-3';
Bagian 3. Pasang index yang sama dengan migrasi, lalu ukur lagi:
CREATE INDEX "products_categoryId_idx" ON bench.products("categoryId");
CREATE INDEX "products_createdAt_idx" ON bench.products("createdAt");
ANALYZE bench.products;
-- jalankan ulang keempat EXPLAIN ANALYZE di Bagian 2
Bagian 4. Bersihkan setelah selesai:
DROP SCHEMA bench CASCADE;
Hasil yang diharapkan
Hasil di sandbox saya (PostgreSQL 16.15, 200.000 baris). Angka milidetik di komputer Anda pasti berbeda; yang perlu dicocokkan adalah jenis node pada rencana query.
Query
Sebelum index
Sesudah index
Filter kategori + urut terbaru, LIMIT 20
Parallel Seq Scan + Sort, sekitar 34 ms, Rows Removed by Filter: 63333
Index Scan Backward using products_createdAt_idx, sekitar 0,19 ms
Tanpa filter, urut terbaru
Parallel Seq Scan + Sort, sekitar 45 ms
Index Scan Backward, sekitar 0,02 ms
lowStock (stock <= minStock)
Parallel Seq Scan + Sort, sekitar 32 ms
Index Scan Backward + Filter, sekitar 0,10 ms
count per kategori
Parallel Seq Scan, sekitar 51 ms
Bitmap Index Scan on products_categoryId_idx, sekitar 8,9 ms
Temuan yang perlu diketahui sebelum mengajar: pada query pertama, PostgreSQL memilih index createdAt (menelusuri dari yang terbaru sampai dapat 20 baris), bukan index categoryId, karena kategori itu memuat sekitar 5% baris. Untuk kategori langka (20 baris dari 200.000) planner memakai Bitmap Index Scan on products_categoryId_idx. Jadi index categoryId membantu kategori yang jarang dan count, sedangkan untuk kategori yang umum yang bekerja adalah index createdAt.
Cara membaca rencana query
Istilah
Arti
Seq Scan
Memindai seluruh tabel baris demi baris
Rows Removed by Filter
Jumlah baris yang dibaca lalu dibuang: tanda kerja sia-sia
Sort / top-N heapsort
Mengurutkan hasil sebelum LIMIT
Index Scan Backward
Menelusuri index dari belakang: urutan DESC tanpa Sort
Bitmap Index Scan
Memakai index untuk menandai baris, lalu mengambilnya sekaligus
Execution Time
Waktu eksekusi sebenarnya
B. Query logging Prisma (opsional)
Perubahannya satu konstruktor yang tidak mengubah perilaku selama variabel PRISMA_LOG_QUERY tidak diset. Bila tidak ingin menyentuh file ini, lewati bagian B.
File yang diubah: inventaris-be/src/prisma/prisma.service.ts. Tambahkan konstruktor ini di dalam kelas, sebelum onModuleInit:
  constructor() {
    // PRISMA_LOG_QUERY=true -> cetak SQL tiap query ke terminal (untuk belajar/debug)
    super({ log: process.env.PRISMA_LOG_QUERY === 'true' ? ['query'] : [] });
  }
Aktifkan hanya untuk sesi PowerShell itu:
$env:PRISMA_LOG_QUERY = "true"
npm run start:dev
Lalu panggil GET /products?lowStock=true&take=5 dari REST Client dan lihat SQL-nya di terminal. Yang perlu dicari: klausa WHERE ... stock <= minStock, ORDER BY ... DESC, serta LIMIT dan OFFSET. Format log Prisma belum bisa dilihat di sandbox, jadi cocokkan dengan hasil di komputer Anda.
C. N+1 query (penjelasan, tidak ditambahkan ke project)
// BURUK: N+1 (1 query daftar + N query hitung)
const categories = await prisma.category.findMany();
for (const c of categories) {
  c.total = await prisma.product.count({ where: { categoryId: c.id } });
}

// BAIK (dipakai CategoriesService.findAll): satu panggilan
await prisma.category.findMany({
  include: { _count: { select: { products: true } } },
});
Dengan query log aktif, mahasiswa bisa memanggil GET /categories dan menghitung jumlah query di terminal, lalu membandingkannya dengan contoh buruk di atas.
CATATAN UNTUK ASLAB
• Tujuan 6 dan 8 menyebut N+1, EXPLAIN ANALYZE, dan query logging, tetapi isi modul tidak memuat satu pun contohnya.
• Bagian B memodifikasi file lama (prisma.service.ts) dan bersifat opsional. Perilaku default tidak berubah.
Bab 9. Ringkasan: File, Perbedaan, Demo Kelas, dan Sintaks Penting
Semua file yang ditambah atau diubah (relatif terhadap inventaris-be/)
File
Status
Bab
src/categories/categories.service.spec.ts
diganti isinya
2
src/products/products.service.spec.ts
diganti (Bab 2), diubah (Bab 6)
2, 6
src/auth/auth.service.spec.ts
baru
3
src/categories/categories.controller.spec.ts
diganti
3
src/products/products.controller.spec.ts
diganti
3
vitest.config.e2e.ts
diubah (tambah setupFiles)
4
test/app.e2e-spec.ts
diganti jadi smoke test
4
test/inventaris.e2e-spec.ts
baru (Bab 4), tambah blok pagination (Bab 6)
4, 6
vitest.config.ts
diubah (tambah coverage)
5
src/products/products.service.ts
diubah: hanya findAll dan satu konstanta
6
src/products/dto/query-product.dto.ts
diubah (tambah skip dan take)
6
prisma/schema.prisma
diubah (tambah 2 @@index)
7
prisma/migrations/<timestamp>_add_product_indexes/
baru, dibuat otomatis
7
src/prisma/prisma.service.ts
diubah, opsional (query logging)
8
Frontend, controller, service kategori, dan auth tidak diubah. Zip bersih untuk mahasiswa tidak diubah.
Ringkasan perbedaan dengan modul
1.  Stack: Jest menjadi Vitest (vi.fn, Mock, setupFiles, coverage.provider: 'v8'), ESLint menjadi oxlint, import berakhiran .js, dan /tasks menjadi Category, Product, Auth.
2.  Unit test mengikuti kode project: update dan remove memakai error P2025, bukan findOne dulu. Karena itu error Prisma di test dibuat dengan new Prisma.PrismaClientKnownRequestError(...).
3.  Tambahan: unit test controller, termasuk test metadata guard (spec bawaan merah dan modul tidak membahasnya).
4.  E2E: app.e2e-spec.ts menjadi smoke test. Cleanup memakai nilai unik per-run, bukan id. Database memakai database dev (pilihan yang diambil), hanya menyentuh data milik test.
5.  Urutan §12.6: filter di database dikerjakan sebelum pagination, karena lowStock sebelumnya di JavaScript.
6.  Field reference (fields.minStock) dipakai karena lowStock membandingkan dua kolom. Modul hanya punya where: { done } yang sederhana.
7.  Tambahan (tidak ada kodenya di modul): EXPLAIN ANALYZE di schema bench, query logging (opsional), dan contoh N+1.
8.  Index: categoryId dan createdAt (bukan done dan createdAt). Nama index mengikuti @@map.
Langkah demo kelas yang urut
1.  npm test pada kondisi awal: tunjukkan error PrismaService at index [0]. Jelaskan Dependency Injection dan alasan memakai mock.
2.  Jelaskan Arrange-Act-Assert lewat satu test di categories.service.spec.ts, lalu jalankan npm test -- service.
3.  Demo test bisa merah: hapus @UseGuards(JwtAuthGuard) dari salah satu controller dan jalankan npm test -- controller. Lalu ubah DEFAULT_TAKE menjadi 21 dan lihat test pagination merah. Kembalikan keduanya.
4.  AuthService dengan bcrypt asli: tunjukkan bahwa hash tidak sama dengan password tetapi lolos bcrypt.compare.
5.  npm run test:e2e: tunjukkan alur 401, register, login, CRUD, dan 404. Buka npx prisma studio untuk membuktikan tidak ada sisa data. Komentari useGlobalPipes untuk memperlihatkan jebakan main.ts tidak ikut berjalan.
6.  npm run test:cov: baca tabel, buka coverage/index.html, dan diskusikan mengapa filter dan strategy tampak 0% (hanya diuji lewat E2E).
7.  Performa: jalankan skrip EXPLAIN ANALYZE Bagian 1 dan 2, lalu npx prisma migrate dev --name add_product_indexes, lalu Bagian 3. Bandingkan Seq Scan dan Index Scan Backward. Opsional: aktifkan PRISMA_LOG_QUERY dan baca SQL dari GET /products?lowStock=true&take=5.
8.  REST Client: GET /products?skip=0&take=10 (200), GET /products?take=101 (400), dan GET /products tanpa token (401).
Sintaks penting dan fungsinya
Sintaks
Fungsi
describe / it / expect
Mengelompokkan kasus uji, satu kasus uji, dan asersi
beforeEach / beforeAll / afterAll
Menyiapkan dan membersihkan, per kasus atau sekali per file
vi.fn(), Mock
Fungsi palsu yang mencatat pemanggilan
mockResolvedValue / mockRejectedValue / mockImplementation
Mengatur hasil sukses, gagal, atau logika palsu
toHaveBeenCalledWith / not.toHaveBeenCalled
Memeriksa argumen dan memastikan sesuatu tidak dipanggil
rejects.toThrow(X) / resolves.toEqual
Menguji promise yang gagal atau berhasil
Test.createTestingModule({...}).compile()
Membuat DI container mini untuk test
{ provide: PrismaService, useValue: prisma }
Mengganti dependency dengan objek palsu
new Reflector().get('__guards__', Kelas)
Membaca metadata yang diisi @UseGuards
request(app.getHttpServer()).get(..).set(..).send(..).expect(..)
Supertest: kirim request HTTP ke aplikasi
app.useGlobalPipes / useGlobalFilters
Memasang ulang konfigurasi main.ts di E2E
randomUUID()
Membuat nilai unik per-run
setupFiles: ['dotenv/config']
Memuat .env sebelum test berjalan
coverage.include / reporter
Menentukan file yang dihitung dan format laporan
@Type(() => Number) / @Transform
Mengubah teks dari query string sebelum divalidasi
@IsInt / @Min / @Max
Validasi angka dan batasnya
skip / take
Offset dan limit (OFFSET dan LIMIT di SQL)
prisma.product.fields.minStock
Field reference: membandingkan dua kolom di WHERE
@@index([kolom])
Membuat index lewat migrasi
EXPLAIN ANALYZE
Menjalankan query dan menampilkan rencana serta waktu sebenarnya
Seq Scan / Index Scan Backward / Bitmap Index Scan
Memindai seluruh tabel, menelusuri index mundur, atau memakai index lalu mengambil baris
log: ['query']
Mencetak SQL yang dihasilkan Prisma
Bab 10. Catatan untuk Aslab, Keputusan Tertunda, dan Cek Akhir
Rekap CATATAN UNTUK ASLAB (perbaiki sebelum mengajar)
Tentang modul:
• Menyebut Jest, ts-jest, blok jest di package.json, dan src/app.controller.spec.ts, padahal project Nest 12 memakai Vitest dan tidak punya file-file itu.
• Blok kode dan output di PDF banyak yang duplikat (halaman 2 sampai 3, 5 sampai 7, 10 sampai 12, 15 sampai 17, 20 sampai 22).
• §12.4 menguji kode yang baru dibuat di §12.6, dan keterangannya menyebut update dan remove memanggil findOne padahal kodenya tidak.
• Klaim setupFiles (secret kosong) tidak tepat untuk project yang memakai @nestjs/config.
• §12.6.5: migrasi memakai "Task" padahal tabel hasil @@map bernama tasks. @@index([done]) pada kolom boolean umumnya tidak efektif.
• Tujuan 6 dan 8 (N+1, EXPLAIN ANALYZE, query logging) tidak ada isinya.
• Tabel 12-2 menulis pola *.e2espec.ts yang terpotong, dan regex .e2e-spec.ts$ pada jest-e2e.json tidak meng-escape titik.
• Beberapa rujukan nomor bagian keliru (misalnya 12.6.5 tanpa tanda bagian dan 11.3.7 yang tidak ada).
Tentang project (di luar modul, tidak diubah tanpa izin):
• @Controller('products') dan @Controller('categories') ditulis dua kali di masing-masing controller.
• Ada duplikat src/auth/strategies/jwt-auth.guard.ts yang identik dengan guards/jwt-auth.guard.ts (coverage 0%).
• npm ci gagal dengan npm 10.9.9 karena package-lock.json tidak sinkron (Missing: magicast).
• AGENTS.md menyebut ObserveModule di app.module.ts, tetapi modulnya tidak ada di sana.
• test.http: G4 menulis harus 400 padahal 409, dan #9 mendaftarkan andi@ sedangkan #10 login sebagai budi@.
• npm run lint menyisakan satu error lama: no-floating-promises di src/main.ts (bootstrap();).
Komentar pada beberapa potongan kode di dokumen ini sedikit dipersingkat (tanda kutip di dalam komentar dihilangkan). Fungsi kodenya sama.
Keputusan yang masih menunggu
1.  Frontend hanya menampilkan 20 produk terbaru. App.tsx memanggil /products tanpa skip/take. Pilihan: diterima sebagai bahan diskusi trade-off pagination, DEFAULT_TAKE dinaikkan (misalnya 100), atau frontend diubah.
2.  void bootstrap(); di main.ts untuk menghilangkan satu error lint lama.
3.  Query logging (Bab 8 bagian B) dipertahankan atau dilewati.
4.  app.e2e-spec.ts tetap sebagai smoke test atau dihapus.
Cek akhir (semua pengujian ditunda ke sini)
Jalankan di inventaris-be, berurutan:
Perintah
Hasil yang diharapkan
npm test
Test Files 5 passed (5), Tests 37 passed (37)
npx tsc --noEmit
tanpa output
npm run lint
hanya 1 error lama di src/main.ts
npm run test:cov
tabel cakupan dan coverage/index.html. Service 100%, main.ts, filter, dan strategy 0%
npx prisma migrate dev --name add_product_indexes
folder migrasi baru berisi dua CREATE INDEX. Jawab No bila diminta reset
npm run test:e2e
Test Files 2 passed (2), Tests 32 passed (32). Jalankan dua kali, lalu periksa Prisma Studio bahwa tidak ada sisa e2e-...
Skrip EXPLAIN ANALYZE (Bab 8)
Seq Scan berubah menjadi Index Scan Backward atau Bitmap Index Scan
Bila ada yang merah, salin error pertamanya saja, karena test E2E saling berantai. Titik paling berisiko adalah test lowStock di E2E, karena itu satu-satunya bukti bahwa fields.minStock bekerja di Prisma asli, dan hasil prisma migrate dev yang belum bisa diuji di sandbox.