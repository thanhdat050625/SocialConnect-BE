import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Cron, CronExpression } from '@nestjs/schedule';
import { JwtPayload } from 'jsonwebtoken';
import { DataSource } from 'typeorm';
import { TokenBlacklistEntity } from '../../core/entities/token-black-list.entity';

@Injectable()
export class TokenBlacklistCleanupService implements OnModuleInit {
  private readonly logger = new Logger(TokenBlacklistCleanupService.name);
  private readonly batchSize = 500;

  constructor(
    private readonly dataSource: DataSource,
    private readonly jwtService: JwtService,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.cleanupExpiredTokens('startup');
  }

  @Cron(CronExpression.EVERY_2_HOURS)
  async handleEvery2Hours(): Promise<void> {
    await this.cleanupExpiredTokens('schedule');
  }

  private async cleanupExpiredTokens(trigger: 'startup' | 'schedule'): Promise<void> {
    const blacklistRepo = this.dataSource.getRepository(TokenBlacklistEntity);
    const now = Math.floor(Date.now() / 1000);

    let lastId = 0;
    let scannedCount = 0;
    let deletedCount = 0;

    while (true) {
      const rows = await blacklistRepo
        .createQueryBuilder('token_blacklist')
        .select(['token_blacklist.id', 'token_blacklist.token'])
        .where('token_blacklist.id > :lastId', { lastId })
        .orderBy('token_blacklist.id', 'ASC')
        .take(this.batchSize)
        .getMany();

      if (rows.length === 0) {
        break;
      }

      lastId = rows[rows.length - 1].id;
      scannedCount += rows.length;

      const expiredIds: number[] = [];
      for (const row of rows) {
        const payload = this.jwtService.decode(row.token) as JwtPayload | string | null;
        const exp =
          typeof payload === 'object' && payload !== null && typeof payload.exp === 'number'
            ? payload.exp
            : null;

        if (exp !== null && exp <= now) {
          expiredIds.push(row.id);
        }
      }

      if (expiredIds.length > 0) {
        await blacklistRepo.delete(expiredIds);
        deletedCount += expiredIds.length;
      }
    }

    this.logger.log(
      `[${trigger}] scanned ${scannedCount} blacklisted token(s), deleted ${deletedCount} expired token(s)`,
    );
  }
}
