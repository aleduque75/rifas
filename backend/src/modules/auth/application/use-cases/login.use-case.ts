import { Inject, Injectable } from '@nestjs/common';
import { UnauthorizedError } from '../../../../shared/domain/domain-error';
import { Email } from '../../domain/value-objects/email.vo';
import {
  IUserRepository,
  USER_REPOSITORY,
} from '../../domain/repositories/user.repository.interface';
import { IPasswordHasher, PASSWORD_HASHER } from '../ports/hasher.port';
import {
  ITokenProvider,
  TOKEN_PROVIDER,
} from '../ports/token-provider.port';
import { LoginDto } from '../dtos/login.dto';
import { AuthResponseDto } from '../dtos/auth-response.dto';
import { UserMapper } from '../../infrastructure/mappers/user.mapper';

@Injectable()
export class LoginUseCase {
  constructor(
    @Inject(USER_REPOSITORY)
    private readonly userRepository: IUserRepository,
    @Inject(PASSWORD_HASHER)
    private readonly passwordHasher: IPasswordHasher,
    @Inject(TOKEN_PROVIDER)
    private readonly tokenProvider: ITokenProvider,
  ) {}

  async execute(dto: LoginDto): Promise<AuthResponseDto> {
    const email = Email.create(dto.email);
    const user = await this.userRepository.findByEmail(email.value);

    if (!user) {
      throw new UnauthorizedError(
        'E-mail ou senha inválidos.',
        'INVALID_CREDENTIALS',
      );
    }

    const passwordMatches = await this.passwordHasher.compare(
      dto.password,
      user.passwordHash,
    );
    if (!passwordMatches) {
      throw new UnauthorizedError(
        'E-mail ou senha inválidos.',
        'INVALID_CREDENTIALS',
      );
    }

    const accessToken = await this.tokenProvider.sign({
      sub: user.id.toString(),
      email: user.email.value,
      role: user.role,
    });

    return {
      accessToken,
      user: UserMapper.toResponseDto(user),
    };
  }
}
