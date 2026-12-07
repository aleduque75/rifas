import { UniqueEntityId } from '../src/shared/domain/unique-entity-id.vo';
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from '../src/shared/domain/domain-error';
import { User } from '../src/modules/auth/domain/entities/user.entity';
import { UserRole } from '../src/modules/auth/domain/enums/user-role.enum';
import { Email } from '../src/modules/auth/domain/value-objects/email.vo';
import { Phone } from '../src/modules/auth/domain/value-objects/phone.vo';
import { IUserRepository } from '../src/modules/auth/domain/repositories/user.repository.interface';
import { UpdateBuyerUseCase } from '../src/modules/auth/application/use-cases/update-buyer.use-case';

class InMemoryUserRepository implements IUserRepository {
  public users = new Map<string, User>();

  constructor(initial: User[] = []) {
    for (const user of initial) {
      this.users.set(user.id.toString(), user);
    }
  }

  async findById(id: string): Promise<User | null> {
    return this.users.get(id) ?? null;
  }

  async findByEmail(email: string): Promise<User | null> {
    const normalized = email.trim().toLowerCase();
    for (const user of this.users.values()) {
      if (user.email.value === normalized) return user;
    }
    return null;
  }

  async findByPhone(phoneDigits: string): Promise<User | null> {
    const clean = phoneDigits.replace(/\D/g, '');
    for (const user of this.users.values()) {
      if (user.phone.value === clean) return user;
    }
    return null;
  }

  async findByEmailOrPhone(query: string): Promise<User[]> {
    const trimmed = query.trim().toLowerCase();
    const digits = trimmed.replace(/\D/g, '');
    return Array.from(this.users.values()).filter(
      (u) =>
        u.email.value === trimmed ||
        (digits.length >= 8 && u.phone.value.endsWith(digits.slice(-9))),
    );
  }

  async save(user: User): Promise<User> {
    this.users.set(user.id.toString(), user);
    return user;
  }
}

describe('UpdateBuyerUseCase', () => {
  it('updates buyer phone and syncs synthetic WhatsApp email when available', async () => {
    const buyer = User.create(
      {
        name: 'João Silva',
        email: Email.create('wa.11999998888@cliente.rifas.local'),
        phone: Phone.create('11999998888'),
        passwordHash: 'hash',
        role: UserRole.USER,
      },
      UniqueEntityId.create('buyer-1'),
    );

    const repo = new InMemoryUserRepository([buyer]);
    const useCase = new UpdateBuyerUseCase(repo);

    const updated = await useCase.execute('buyer-1', {
      name: 'João Pedro Silva',
      phone: '(11) 98888-7777',
    });

    expect(updated.name).toBe('João Pedro Silva');
    expect(updated.phone).toBe('11988887777');
    expect(updated.phoneFormatted).toBe('(11) 98888-7777');
    expect(updated.email).toBe('wa.11988887777@cliente.rifas.local');
  });

  it('updates phone without failing when target synthetic email already belongs to another buyer', async () => {
    const existingBuyer = User.create(
      {
        name: 'João Original',
        email: Email.create('wa.11988887777@cliente.rifas.local'),
        phone: Phone.create('11988887777'),
        passwordHash: 'hash',
        role: UserRole.USER,
      },
      UniqueEntityId.create('buyer-original'),
    );

    const typoBuyer = User.create(
      {
        name: 'João Typo',
        email: Email.create('wa.11988887778@cliente.rifas.local'),
        phone: Phone.create('11988887778'),
        passwordHash: 'hash',
        role: UserRole.USER,
      },
      UniqueEntityId.create('buyer-typo'),
    );

    const repo = new InMemoryUserRepository([existingBuyer, typoBuyer]);
    const useCase = new UpdateBuyerUseCase(repo);

    const updated = await useCase.execute('buyer-typo', {
      phone: '(11) 98888-7777',
    });

    expect(updated.phone).toBe('11988887777');
    expect(updated.email).toBe('wa.11988887778@cliente.rifas.local');
  });

  it('updates custom email and rejects email already used by another buyer', async () => {
    const buyer1 = User.create(
      {
        name: 'Maria',
        email: Email.create('wa.11911112222@cliente.rifas.local'),
        phone: Phone.create('11911112222'),
        passwordHash: 'hash',
        role: UserRole.USER,
      },
      UniqueEntityId.create('buyer-1'),
    );
    const buyer2 = User.create(
      {
        name: 'Carlos',
        email: Email.create('carlos@exemplo.com'),
        phone: Phone.create('11933334444'),
        passwordHash: 'hash',
        role: UserRole.USER,
      },
      UniqueEntityId.create('buyer-2'),
    );

    const repo = new InMemoryUserRepository([buyer1, buyer2]);
    const useCase = new UpdateBuyerUseCase(repo);

    await expect(
      useCase.execute('buyer-1', { email: 'carlos@exemplo.com' }),
    ).rejects.toThrow(ConflictError);

    const updated = await useCase.execute('buyer-1', {
      email: 'maria@exemplo.com',
    });
    expect(updated.email).toBe('maria@exemplo.com');
  });

  it('prevents changing an admin account email via buyer edit shortcut', async () => {
    const admin = User.create(
      {
        name: 'Admin',
        email: Email.create('admin@rifas.com'),
        phone: Phone.create('11999990000'),
        passwordHash: 'hash',
        role: UserRole.ADMIN,
      },
      UniqueEntityId.create('admin-1'),
    );

    const repo = new InMemoryUserRepository([admin]);
    const useCase = new UpdateBuyerUseCase(repo);

    await expect(
      useCase.execute('admin-1', { email: 'outro@rifas.com' }),
    ).rejects.toThrow(ForbiddenError);

    const updatedPhone = await useCase.execute('admin-1', {
      phone: '11999991111',
    });
    expect(updatedPhone.phone).toBe('11999991111');
    expect(updatedPhone.email).toBe('admin@rifas.com');
  });

  it('rejects unknown buyer, empty update, or invalid phone', async () => {
    const buyer = User.create(
      {
        name: 'Ana',
        email: Email.create('ana@exemplo.com'),
        phone: Phone.create('11955556666'),
        passwordHash: 'hash',
        role: UserRole.USER,
      },
      UniqueEntityId.create('buyer-1'),
    );

    const repo = new InMemoryUserRepository([buyer]);
    const useCase = new UpdateBuyerUseCase(repo);

    await expect(
      useCase.execute('missing-id', { phone: '11955556666' }),
    ).rejects.toThrow(NotFoundError);

    await expect(useCase.execute('buyer-1', {})).rejects.toThrow(
      ValidationError,
    );

    await expect(
      useCase.execute('buyer-1', { phone: '12345' }),
    ).rejects.toThrow(ValidationError);
  });
});
