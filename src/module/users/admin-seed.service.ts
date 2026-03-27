import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { Repository } from 'typeorm';
import { QueryDeepPartialEntity } from 'typeorm/query-builder/QueryPartialEntity';
import { EUserRole } from '../../core/entities/enum.entity';
import { UserEntity } from '../../core/entities/user.entity';

const ADMIN_USERNAME = 'admin';
const ADMIN_EMAIL = 'admin@gmail.com';
const ADMIN_PASSWORD = 'admin';
const ADMIN_DISPLAY_NAME = 'Admin';
const ADMIN_AVATAR_URL = 'https://res.cloudinary.com/dwlqrdwnm/image/upload/v1774603040/admin-avatar-manager-profile-user-260nw-2670442955_gverre.webp';

@Injectable()
export class AdminSeedService implements OnApplicationBootstrap {
  private readonly logger = new Logger(AdminSeedService.name);

  constructor(
    @InjectRepository(UserEntity)
    private readonly userRepository: Repository<UserEntity>,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    const byUsername = await this.userRepository.findOne({
      where: { username: ADMIN_USERNAME },
    });
    const byEmail = await this.userRepository.findOne({
      where: { email: ADMIN_EMAIL },
    });

    if (byUsername && byEmail && byUsername.id !== byEmail.id) {
      this.logger.warn(
        'Cannot auto-seed admin: username and email are used by different accounts.',
      );
      return;
    }

    const existingAdmin = byUsername ?? byEmail;
    if (!existingAdmin) {
      const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, 10);
      const entity = this.userRepository.create({
        username: ADMIN_USERNAME,
        email: ADMIN_EMAIL,
        displayName: ADMIN_DISPLAY_NAME,
        avatarUrl: ADMIN_AVATAR_URL,
        role: EUserRole.ADMIN,
        passwordHash,
      });
      await this.userRepository.save(entity);
      this.logger.log('Admin account has been seeded successfully.');
      return;
    }

    const existingWithPassword = await this.userRepository
      .createQueryBuilder('user')
      .addSelect('user.passwordHash')
      .where('user.id = :id', { id: existingAdmin.id })
      .getOne();

    if (!existingWithPassword) {
      this.logger.warn('Cannot auto-update admin account: target user not found.');
      return;
    }

    const shouldResetPassword = !(await bcrypt.compare(
      ADMIN_PASSWORD,
      existingWithPassword.passwordHash,
    ));

    const patch: QueryDeepPartialEntity<UserEntity> = {};
    if (existingWithPassword.username !== ADMIN_USERNAME) {
      patch.username = ADMIN_USERNAME;
    }
    if (existingWithPassword.email !== ADMIN_EMAIL) {
      patch.email = ADMIN_EMAIL;
    }
    if (existingWithPassword.displayName !== ADMIN_DISPLAY_NAME) {
      patch.displayName = ADMIN_DISPLAY_NAME;
    }
    if (existingWithPassword.avatarUrl !== ADMIN_AVATAR_URL) {
      patch.avatarUrl = ADMIN_AVATAR_URL;
    }
    if (existingWithPassword.role !== EUserRole.ADMIN) {
      patch.role = EUserRole.ADMIN;
    }
    if (shouldResetPassword) {
      patch.passwordHash = await bcrypt.hash(ADMIN_PASSWORD, 10);
    }

    if (Object.keys(patch).length === 0) {
      this.logger.log('Admin account already exists and is up to date.');
      return;
    }

    await this.userRepository.update(existingWithPassword.id, patch);
    this.logger.log('Admin account has been updated successfully.');
  }
}
