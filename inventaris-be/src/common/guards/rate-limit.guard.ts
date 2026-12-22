import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';

const THROTTLE_METADATA = 'throttle_options';

export interface ThrottleOptions {
  default?: { limit: number; ttl: number };
}

export const Throttle = (options: ThrottleOptions) =>
  SetMetadata(THROTTLE_METADATA, options);

@Injectable()
export class RateLimitGuard implements CanActivate {
  private readonly hits = new Map<string, { count: number; resetAt: number }>();

  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<Request>();
    const meta = this.reflector.getAllAndOverride<ThrottleOptions | undefined>(
      THROTTLE_METADATA,
      [context.getHandler(), context.getClass()],
    );

    const limit = meta?.default?.limit ?? 60;
    const ttl = meta?.default?.ttl ?? 60_000;
    const key = `${req.ip ?? 'unknown'}:${req.method}:${req.path}`;
    const now = Date.now();
    const entry = this.hits.get(key);

    if (!entry || now >= entry.resetAt) {
      this.hits.set(key, { count: 1, resetAt: now + ttl });
      return true;
    }

    if (entry.count >= limit) {
      throw new HttpException(
        'Too Many Requests',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    entry.count += 1;
    return true;
  }
}
