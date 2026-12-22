import { ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import type { Mock } from 'vitest';
import { PrismaService } from '../prisma/prisma.service.js';
import { AiService } from './ai.service.js';

const mockGenerateContent = vi.fn();

vi.mock('@google/genai', () => ({
  GoogleGenAI: vi.fn().mockImplementation(function () {
    return {
      models: {
        generateContent: mockGenerateContent,
      },
    };
  }),
}));

describe('AiService', () => {
  let service: AiService;
  let prisma: {
    category: { findMany: Mock };
    product: { findMany: Mock };
  };
  let config: { get: Mock };

  beforeEach(async () => {
    vi.clearAllMocks();

    prisma = {
      category: { findMany: vi.fn().mockResolvedValue([]) },
      product: { findMany: vi.fn().mockResolvedValue([]) },
    };
    config = {
      get: vi.fn().mockReturnValue('test-gemini-key'),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AiService,
        { provide: PrismaService, useValue: prisma },
        { provide: ConfigService, useValue: config },
      ],
    }).compile();

    service = module.get<AiService>(AiService);
  });

  it('melempar ServiceUnavailableException jika GEMINI_API_KEY kosong', async () => {
    config.get.mockReturnValue('');

    await expect(service.ask('Cek stok')).rejects.toThrow(
      ServiceUnavailableException,
    );
    expect(prisma.product.findMany).not.toHaveBeenCalled();
  });

  it('mengambil konteks inventaris dan mengembalikan jawaban Gemini', async () => {
    prisma.category.findMany.mockResolvedValue([
      { id: 'c1', name: 'Minuman', _count: { products: 1 } },
    ]);
    prisma.product.findMany.mockResolvedValue([
      {
        name: 'Teh Botol',
        sku: 'TB-001',
        price: 5000,
        stock: 2,
        minStock: 5,
        category: { name: 'Minuman' },
      },
    ]);
    mockGenerateContent.mockResolvedValue({
      text: 'Produk menipis: Teh Botol (stok 2).',
    });

    const result = await service.ask('Produk apa yang menipis?');

    expect(mockGenerateContent).toHaveBeenCalledWith(
      expect.objectContaining({
        model: 'gemini-3.5-flash-lite',
        contents: expect.stringContaining('Teh Botol'),
      }),
    );
    expect(result).toEqual({
      answer: 'Produk menipis: Teh Botol (stok 2).',
      model: 'gemini-3.5-flash-lite',
      summary: {
        totalProducts: 1,
        lowStockCount: 1,
      },
    });
  });
});
