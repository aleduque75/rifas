import { Module } from '@nestjs/common';
import { PIX_SETTINGS_REPOSITORY } from './domain/repositories/pix-settings.repository.interface';
import { PrismaPixSettingsRepository } from './infrastructure/repositories/prisma-pix-settings.repository';
import { GetPixSettingsUseCase } from './application/use-cases/get-pix-settings.use-case';
import { UpdatePixSettingsUseCase } from './application/use-cases/update-pix-settings.use-case';
import { AdminSettingsController } from './presentation/controllers/admin-settings.controller';

@Module({
  controllers: [AdminSettingsController],
  providers: [
    { provide: PIX_SETTINGS_REPOSITORY, useClass: PrismaPixSettingsRepository },
    GetPixSettingsUseCase,
    UpdatePixSettingsUseCase,
  ],
  exports: [GetPixSettingsUseCase, PIX_SETTINGS_REPOSITORY],
})
export class SettingsModule {}
