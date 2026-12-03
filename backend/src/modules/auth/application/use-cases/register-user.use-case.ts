import { Inject, Injectable } from '@nestjs/common';
import { ConflictError } from '../../../../shared/domain/domain-error';
import { User } from '../../domain/entities/user.entity';
import { Email } from '../../domain/value-objects/email.vo';
import { Phone } from '../../domain/value-objects/phone.vo';
import { UserRole } from '../../domain/enums/user-role.enum';
import {
  IUserRepository,
  USER_REPOSITORY,
} from '../../domain/repositories/user.repository.interface';
import { IPasswordHasher, PASSWORD_HASHER } from '../ports/hasher.port';
import {
  ITokenProvider,
  TOKEN_PROVIDER,
} from '../ports/token-provider.port';
import { RegisterUserDto } from '../dtos/register-user.dto';
import { AuthResponseDto } from '../dtos/auth-response.dto';
import { UserMapper } from '../../infrastructure/mappers/user.mapper';

@Injectable()
export class RegisterUserUseCase {
  constructor(
    @Inject(USER_REPOSITORY)
    private readonly userRepository: IUserRepository,
    @Inject(PASSWORD_HASHER)
    private readonly passwordHasher: IPasswordHasher,
    @Inject(TOKEN_PROVIDER)
    private readonly tokenProvider: ITokenProvider,
  ) {}

  async execute(dto: RegisterUserDto): Promise<AuthResponseDto> {
    const email = Email.create(dto.email);
    const phone = Phone.create(dto.phone);

    const existing = await this.userRepository.findByEmail(email.value);
    if (existing) {
      throw new ConflictError(
        'Já existe uma conta cadastrada com este e-mail.',
        'EMAIL_ALREADY_EXISTS',
      );
    }

    const passwordHash = await this.passwordHasher.hash(dto.password);
    const user = User.create({
      name: dto.name,
      email,
      phone,
      passwordHash,
      role: UserRole.USER,
    });

    const saved = await this.userRepository.save(user);
    const accessToken = await this.tokenProvider.sign({
      sub: saved.id.toString(),
      email: saved.email.value,
      role: saved.role,
    });

    return {
      accessToken,
      user: UserMapper.toResponseDto(saved),
    };
  }
}
