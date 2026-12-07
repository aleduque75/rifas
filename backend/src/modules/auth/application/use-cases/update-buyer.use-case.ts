import { Inject, Injectable } from '@nestjs/common';
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from '../../../../shared/domain/domain-error';
import { Email } from '../../domain/value-objects/email.vo';
import { Phone } from '../../domain/value-objects/phone.vo';
import {
  IUserRepository,
  USER_REPOSITORY,
} from '../../domain/repositories/user.repository.interface';
import { UserMapper } from '../../infrastructure/mappers/user.mapper';
import { UserResponseDto } from '../dtos/auth-response.dto';
import { UpdateBuyerDto } from '../dtos/update-buyer.dto';

@Injectable()
export class UpdateBuyerUseCase {
  constructor(
    @Inject(USER_REPOSITORY)
    private readonly userRepository: IUserRepository,
  ) {}

  async execute(
    buyerId: string,
    dto: UpdateBuyerDto,
  ): Promise<UserResponseDto> {
    const user = await this.userRepository.findById(buyerId);
    if (!user) {
      throw new NotFoundError('Comprador não encontrado.', 'BUYER_NOT_FOUND');
    }

    const trimmedEmail = dto.email?.trim();
    const hasNameUpdate = dto.name !== undefined;
    const hasPhoneUpdate = dto.phone !== undefined;
    const hasExplicitEmailUpdate = Boolean(trimmedEmail && trimmedEmail.length > 0);

    if (!hasNameUpdate && !hasPhoneUpdate && !hasExplicitEmailUpdate) {
      throw new ValidationError(
        'Informe ao menos um campo (nome, WhatsApp ou e-mail) para atualizar.',
        'EMPTY_BUYER_UPDATE',
      );
    }

    const nextPhone = hasPhoneUpdate ? Phone.create(dto.phone!) : undefined;
    let nextEmail: Email | undefined;

    if (hasExplicitEmailUpdate) {
      const candidateEmail = Email.create(trimmedEmail!);
      if (candidateEmail.value !== user.email.value) {
        if (user.isAdmin()) {
          throw new ForbiddenError(
            'Não é permitido alterar o e-mail de uma conta administrativa por este atalho.',
            'CANNOT_CHANGE_ADMIN_EMAIL',
          );
        }

        const existingByEmail = await this.userRepository.findByEmail(
          candidateEmail.value,
        );
        if (
          existingByEmail &&
          existingByEmail.id.toString() !== user.id.toString()
        ) {
          throw new ConflictError(
            'Este e-mail já está em uso por outro comprador.',
            'EMAIL_ALREADY_IN_USE',
          );
        }

        nextEmail = candidateEmail;
      }
    }

    // Keep auto-generated WhatsApp placeholder email aligned with the corrected phone
    // when no custom email was set and the target placeholder email is available.
    if (
      !nextEmail &&
      nextPhone &&
      nextPhone.value !== user.phone.value &&
      user.hasSyntheticWhatsAppEmail()
    ) {
      const syncedSyntheticEmail = Email.create(
        `wa.${nextPhone.value}@cliente.rifas.local`,
      );
      const conflict = await this.userRepository.findByEmail(
        syncedSyntheticEmail.value,
      );
      if (!conflict || conflict.id.toString() === user.id.toString()) {
        nextEmail = syncedSyntheticEmail;
      }
    }

    user.updateBuyerProfile({
      name: dto.name,
      phone: nextPhone,
      email: nextEmail,
    });

    const saved = await this.userRepository.save(user);
    return UserMapper.toResponseDto(saved);
  }
}
