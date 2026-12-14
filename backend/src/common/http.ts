import {
  ArgumentsHost,
  CallHandler,
  Catch,
  ExceptionFilter,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  NestInterceptor,
  StreamableFile,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Observable, map, tap } from 'rxjs';
import { PrismaService } from '../prisma/prisma.module';

export class Paged<T> {
  constructor(
    public items: T[],
    public total: number,
    public page: number,
    public pageSize: number,
  ) {}
}

/** Converts Prisma Decimals to numbers on the way out. */
export function plain(value: unknown): unknown {
  if (value === null || typeof value !== 'object') return value;
  if (value instanceof Prisma.Decimal) return value.toNumber();
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map(plain);
  return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, plain(v)]));
}

@Injectable()
export class ResponseInterceptor implements NestInterceptor {
  intercept(_: ExecutionContext, next: CallHandler): Observable<unknown> {
    return next.handle().pipe(
      map((data) => {
        if (data instanceof StreamableFile) return data;
        if (data instanceof Paged)
          return {
            success: true,
            data: plain(data.items),
            meta: {
              total: data.total,
              page: data.page,
              pageSize: data.pageSize,
              pageCount: Math.ceil(data.total / data.pageSize),
            },
          };
        return { success: true, data: plain(data ?? null) };
      }),
    );
  }
}

/** Request logging, plus an audit row for every successful mutation. */
@Injectable()
export class AuditInterceptor implements NestInterceptor {
  private logger = new Logger('HTTP');
  constructor(private prisma: PrismaService) {}

  intercept(ctx: ExecutionContext, next: CallHandler): Observable<unknown> {
    const req = ctx.switchToHttp().getRequest();
    const started = Date.now();
    return next.handle().pipe(
      tap((result) => {
        const path: string = req.route?.path ?? req.path;
        this.logger.log({ method: req.method, path: req.path, ms: Date.now() - started, userId: req.user?.id });
        if (req.method === 'GET' || !req.user || path.includes('/auth/')) return;
        const body = { ...(req.body ?? {}) };
        for (const key of Object.keys(body)) if (/password|token|logo/i.test(key)) body[key] = '[redacted]';
        const projectId = req.params?.projectId ?? (path.startsWith('/api/projects') ? req.params?.id : null);
        const created = (result as { id?: string } | undefined)?.id;
        const resolved = projectId ?? (req.method === 'POST' && path === '/api/projects' ? created : null);
        this.prisma.projectActivityLog
          .create({
            data: {
              userId: req.user.id,
              projectId: req.method === 'DELETE' && path === '/api/projects/:id' ? null : resolved,
              action: `${req.method} ${path}`,
              details: { params: req.params, body },
            },
          })
          .catch((e) => this.logger.error(`Audit write failed: ${e.message}`));
      }),
    );
  }
}

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private logger = new Logger('Exception');

  catch(exception: unknown, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse();
    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = 'Unexpected server error';
    let details: unknown;

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const body = exception.getResponse() as string | { message?: string | string[] };
      const raw = typeof body === 'string' ? body : body.message;
      if (Array.isArray(raw)) {
        message = 'Validation failed';
        details = raw;
      } else message = raw ?? exception.message;
    } else if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      const known: Record<string, [number, string]> = {
        P2002: [409, 'A record with the same unique value already exists'],
        P2003: [409, 'The record is referenced by, or references, another record'],
        P2025: [404, 'Record not found'],
        P2034: [409, 'The data changed while saving; please retry'],
      };
      [status, message] = known[exception.code] ?? [400, 'Database request failed'];
      details = exception.meta?.target;
    } else if (exception instanceof Prisma.PrismaClientValidationError) {
      status = HttpStatus.BAD_REQUEST;
      message = 'A required value is missing or has the wrong type';
    } else {
      this.logger.error(exception instanceof Error ? exception.stack : String(exception));
    }

    res.status(status).json({ success: false, error: { code: HttpStatus[status], message, details } });
  }
}
