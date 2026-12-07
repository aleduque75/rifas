import { Entity } from '../../../../shared/domain/entity.base';
import { UniqueEntityId } from '../../../../shared/domain/unique-entity-id.vo';
import { ValidationError } from '../../../../shared/domain/domain-error';
import { Email } from '../value-objects/email.vo';
import { Phone } from '../value-objects/phone.vo';
import { UserRole } from '../enums/user-role.enum';

export interface UserProps {
  name: string;
  email: Email;
  phone: Phone;
  passwordHash: string;
  role: UserRole;
  createdAt: Date;
  updatedAt: Date;
}

export class User extends Entity<UserProps> {
  private constructor(props: UserProps, id?: UniqueEntityId) {
    super(props, id);
  }

  public static create(
    params: {
      name: string;
      email: Email;
      phone: Phone;
      passwordHash: string;
      role?: UserRole;
      createdAt?: Date;
      updatedAt?: Date;
    },
    id?: UniqueEntityId,
  ): User {
    const trimmedName = params.name.trim();
    if (trimmedName.length < 2) {
      throw new ValidationError(
        'O nome deve ter pelo menos 2 caracteres.',
        'INVALID_USER_NAME',
      );
    }

    const now = new Date();
    return new User(
      {
        name: trimmedName,
        email: params.email,
        phone: params.phone,
        passwordHash: params.passwordHash,
        role: params.role ?? UserRole.USER,
        createdAt: params.createdAt ?? now,
        updatedAt: params.updatedAt ?? now,
      },
      id,
    );
  }

  public get name(): string {
    return this.props.name;
  }

  public get email(): Email {
    return this.props.email;
  }

  public get phone(): Phone {
    return this.props.phone;
  }

  public get passwordHash(): string {
    return this.props.passwordHash;
  }

  public get role(): UserRole {
    return this.props.role;
  }

  public get createdAt(): Date {
    return this.props.createdAt;
  }

  public get updatedAt(): Date {
    return this.props.updatedAt;
  }

  public isAdmin(): boolean {
    return this.props.role === UserRole.ADMIN;
  }

  public hasSyntheticWhatsAppEmail(): boolean {
    return /^wa\.\d+@cliente\.rifas\.local$/i.test(this.props.email.value);
  }

  public updateBuyerProfile(params: {
    name?: string;
    phone?: Phone;
    email?: Email;
  }): void {
    if (params.name !== undefined) {
      const trimmedName = params.name.trim();
      if (trimmedName.length < 2) {
        throw new ValidationError(
          'O nome deve ter pelo menos 2 caracteres.',
          'INVALID_USER_NAME',
        );
      }
      this.props.name = trimmedName;
    }

    if (params.phone !== undefined) {
      this.props.phone = params.phone;
    }

    if (params.email !== undefined) {
      this.props.email = params.email;
    }

    this.props.updatedAt = new Date();
  }
}
