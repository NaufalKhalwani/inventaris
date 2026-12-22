import { GoogleGenAI } from '@google/genai';
import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service.js';

const GEMINI_MODEL = 'gemini-3.5-flash-lite';

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  async ask(prompt: string) {
    const apiKey = this.config.get<string>('GEMINI_API_KEY')?.trim();
    if (!apiKey) {
      throw new ServiceUnavailableException(
        'GEMINI_API_KEY belum dikonfigurasi di .env backend',
      );
    }

    const [categories, products] = await Promise.all([
      this.prisma.category.findMany({
        orderBy: { name: 'asc' },
        include: { _count: { select: { products: true } } },
      }),
      this.prisma.product.findMany({
        orderBy: { stock: 'asc' },
        take: 50,
        select: {
          name: true,
          sku: true,
          price: true,
          stock: true,
          minStock: true,
          category: { select: { name: true } },
        },
      }),
    ]);

    const lowStockCount = products.filter((p) => p.stock <= p.minStock).length;

    const categoryLines = categories
      .map((c) => `- ${c.name}: ${c._count.products} produk`)
      .join('\n');

    const productLines = products
      .map(
        (p) =>
          `- ${p.name} (SKU: ${p.sku}, Kategori: ${p.category.name}, Harga: Rp${p.price}, Stok: ${p.stock}, MinStok: ${p.minStock}${p.stock <= p.minStock ? ' [MENIPIS]' : ''})`,
      )
      .join('\n');

    const fullPrompt = [
      'Kamu adalah asisten AI untuk aplikasi Inventaris Toko.',
      'Jawablah pertanyaan pengguna dalam Bahasa Indonesia yang ringkas, jelas, dan akurat hanya berdasarkan data inventaris berikut.',
      'Jika ada produk dengan stok <= minStock (ditandai [MENIPIS]), prioritaskan untuk disebutkan saat relevan.',
      '',
      '=== KATEGORI ===',
      categoryLines || '(Belum ada kategori)',
      '',
      '=== PRODUK (maks 50, urut stok terendah) ===',
      productLines || '(Belum ada produk)',
      '',
      `Pertanyaan pengguna: ${prompt}`,
    ].join('\n');

    try {
      const ai = new GoogleGenAI({ apiKey });
      const response = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: fullPrompt,
      });

      const answer = response.text?.trim();
      if (!answer) {
        throw new ServiceUnavailableException(
          'AI tidak mengembalikan jawaban yang valid',
        );
      }

      return {
        answer,
        model: GEMINI_MODEL,
        summary: {
          totalProducts: products.length,
          lowStockCount,
        },
      };
    } catch (err) {
      if (err instanceof ServiceUnavailableException) {
        throw err;
      }
      this.logger.error('Gagal memanggil Gemini API', err);
      throw new ServiceUnavailableException(
        'Gagal menghubungi layanan Gemini AI. Periksa GEMINI_API_KEY atau koneksi internet.',
      );
    }
  }
}
