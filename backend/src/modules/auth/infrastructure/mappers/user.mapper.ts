import { User as PrismaUser, UserRole as PrismaUserRole } from '@prisma/client';
import { UniqueEntityId } from '../../../../shared/domain/unique-entity-id.vo';
import { User } from '../../domain/entities/user.entity';
import { Email } from '../../domain/value-objects/email.vo';
import { Phone } from '../../domain/value-objects/phone.vo';
import { UserRole } from '../../domain/enums/user-role.enum';
import { UserResponseDto } from '../../application/dtos/auth-response.dto';

export class UserMapper {
  public static toDomain(raw: PrismaUser): User {
    return User.create(
      {
        name: raw.name,
        email: Email.create(raw.email),
        phone: Phone.create(raw.phone),
        passwordHash: raw.passwordHash,
        role: raw.role as unknown as UserRole,
        createdAt: raw.createdAt,
        updatedAt: raw.updatedAt,
      },
      UniqueEntityId.create(raw.id),
    );
  }

  public static toPersistence(user: User) {
    return {
      id: user.id.toString(),
      name: user.name,
      email: user.email.value,
      phone: user.phone.value,
      passwordHash: user.passwordHash,
      role: user.role as unknown as PrismaUserRole,
    };
  }

  public static toResponseDto(user: User): UserResponseDto {
    return {
      id: user.id.toString(),
      name: user.name,
      email: user.email.value,
      phone: user.phone.value,
      phoneFormatted: user.phone.formatted,
      role: user.role,
      createdAt: user.createdAt.toISOString(),
    };
  }
}
