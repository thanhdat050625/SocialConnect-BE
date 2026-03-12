import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { InjectDataSource } from '@nestjs/typeorm';
import { UserEntity } from '../../core/entities/user';

@Injectable()
export class UsersRepository {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  private get repo() {
    return this.dataSource.getRepository(UserEntity);
  }

  async findForLogin(identifier: string) {
    return this.repo.createQueryBuilder('user')
      .where('user.username = :identifier', { identifier })
      .orWhere('user.email = :identifier', { identifier })
      .addSelect('user.passwordHash')
      .getOne();
  }

  async findById(id: string) {
    return this.repo.findOne({ where: { id } });
  }

  async findByUsername(username: string) {
    return this.repo.findOne({ where: { username } });
  }

  async findByEmail(email: string) {
    return this.repo.findOne({ where: { email } });
  }

  async createAndSave(data: Partial<UserEntity>) {
    const entity = this.repo.create(data);
    return this.repo.save(entity);
  }

  async update(id: string, partial: Partial<UserEntity>) {
    await this.repo.update(id, partial);
    return this.findById(id);
  }

  async delete(id: string) {
    return this.repo.delete(id);
  }

  async list(limit = 20, offset = 0) {
    return this.repo.find({ take: limit, skip: offset });
  }
}
