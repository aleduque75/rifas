import { Inject, Injectable } from '@nestjs/common';
import { randomBytes } from 'crypto';
import { ForbiddenError } from '../../../../shared/domain/domain-error';
import { User } from '../../../auth/domain/entities/user.entity';
import { Email } from '../../../auth/domain/value-objects/email.vo';
import { Phone } from '../../../auth/domain/value-objects/phone.vo';
import { UserRole } from '../../../auth/domain/enums/user-role.enum';
import {
  IUserRepository,
  USER_REPOSITORY,
} from '../../../auth/domain/repositories/user.repository.interface';
import {
  IPasswordHasher,
  PASSWORD_HASHER,
} from '../../../auth/application/ports/hasher.port';
import {
  ITokenProvider,
  TOKEN_PROVIDER,
} from '../../../auth/application/ports/token-provider.port';
import { UserResponseDto } from '../../../auth/application/dtos/auth-response.dto';
import { UserMapper } from '../../../auth/infrastructure/mappers/user.mapper';
import { QuickCreateOrderDto } from '../dtos/create-order.dto';
import { OrderResponseDto } from '../dtos/order-response.dto';
import { CreateOrderUseCase } from './create-order.use-case';

export interface QuickOrderResponseDto {
  accessToken: string;
  user: UserResponseDto;
  order: OrderResponseDto;
}

@Injectable()
export class QuickCreateOrderUseCase {
  constructor(
    @Inject(USER_REPOSITORY)
    private readonly userRepository: IUserRepository,
    @Inject(PASSWORD_HASHER)
    private readonly passwordHasher: IPasswordHasher,
    @Inject(TOKEN_PROVIDER)
    private readonly tokenProvider: ITokenProvider,
    private readonly createOrderUseCase: CreateOrderUseCase,
  ) {}

  async execute(dto: QuickCreateOrderDto): Promise<QuickOrderResponseDto> {
    const phone = Phone.create(dto.buyerPhone);
    const email = dto.buyerEmail?.trim()
      ? Email.create(dto.buyerEmail)
      : Email.create(`wa.${phone.value}@cliente.rifas.local`);

    let user =
      (dto.buyerEmail?.trim()
        ? await this.userRepository.findByEmail(email.value)
        : null) ?? (await this.userRepository.findByPhone(phone.value));

    // Security guard: never issue a quick-checkout token for an ADMIN account
    if (user && user.role === UserRole.ADMIN) {
      throw new ForbiddenError(
        'Este telefone/e-mail pertence a uma conta administrativa. Faça login com sua senha para reservar.',
        'ADMIN_REQUIRES_PASSWORD_LOGIN',
      );
    }

    if (!user) {
      const randomSecret = randomBytes(24).toString('hex');
      const passwordHash = await this.passwordHasher.hash(randomSecret);
      const newUser = User.create({
        name: dto.buyerName,
        email,
        phone,
        passwordHash,
        role: UserRole.USER,
      });
      user = await this.userRepository.save(newUser);
    }

    const order = await this.createOrderUseCase.execute(user.id.toString(), {
      raffleId: dto.raffleId,
      selectionMode: dto.selectionMode,
      selectedNumbers: dto.selectedNumbers,
      quantity: dto.quantity,
    });

    const accessToken = await this.tokenProvider.sign({
      sub: user.id.toString(),
      email: user.email.value,
      role: UserRole.USER,
    });

    return {
      accessToken,
      user: UserMapper.toResponseDto(user),
      order,
    };
  }
}
