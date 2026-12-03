import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../infrastructure/database/prisma.service';
import { IUserRepository } from '../../domain/repositories/user.repository.interface';
import { User } from '../../domain/entities/user.entity';
import { UserMapper } from '../mappers/user.mapper';

@Injectable()
export class PrismaUserRepository implements IUserRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findById(id: string): Promise<User | null> {
    const raw = await this.prisma.user.findUnique({ where: { id } });
    return raw ? UserMapper.toDomain(raw) : null;
  }

  async findByEmail(email: string): Promise<User | null> {
    const raw = await this.prisma.user.findUnique({
      where: { email: email.toLowerCase().trim() },
    });
    return raw ? UserMapper.toDomain(raw) : null;
  }

  async findByPhone(phoneDigits: string): Promise<User | null> {
    const clean = phoneDigits.replace(/\D/g, '');
    if (!clean) return null;
    const raw = await this.prisma.user.findFirst({
      where: { phone: clean },
      orderBy: { createdAt: 'asc' },
    });
    return raw ? UserMapper.toDomain(raw) : null;
  }

  async findByEmailOrPhone(query: string): Promise<User[]> {
    const trimmed = query.trim().toLowerCase();
    const digits = trimmed.replace(/\D/g, '');

    const rawUsers = await this.prisma.user.findMany({
      where: {
        OR: [
          { email: trimmed },
          ...(digits.length >= 8 ? [{ phone: { endsWith: digits.slice(-9) } }] : []),
        ],
      },
      take: 5,
    });

    return rawUsers.map(UserMapper.toDomain);
  }

  async save(user: User): Promise<User> {
    const data = UserMapper.toPersistence(user);
    const saved = await this.prisma.user.upsert({
      where: { id: data.id },
      update: {
        name: data.name,
        email: data.email,
        phone: data.phone,
        passwordHash: data.passwordHash,
        role: data.role,
      },
      create: data,
    });
    return UserMapper.toDomain(saved);
  }
}
