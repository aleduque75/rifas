import { Body, Controller, Get, Put, UseGuards } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../auth/presentation/guards/jwt-auth.guard';
import { RolesGuard } from '../../../auth/presentation/guards/roles.guard';
import { Roles } from '../../../auth/presentation/decorators/roles.decorator';
import { UserRole } from '../../../auth/domain/enums/user-role.enum';
import { GetPixSettingsUseCase } from '../../application/use-cases/get-pix-settings.use-case';
import { UpdatePixSettingsUseCase } from '../../application/use-cases/update-pix-settings.use-case';
import { UpdatePixSettingsDto } from '../../application/dtos/update-pix-settings.dto';
import { PixSettingsMapper } from '../../infrastructure/mappers/pix-settings.mapper';

@ApiTags('Admin - Configurações PIX')
@Controller('admin/settings/pix')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
@ApiBearerAuth()
export class AdminSettingsController {
  constructor(
    private readonly getPixSettingsUseCase: GetPixSettingsUseCase,
    private readonly updatePixSettingsUseCase: UpdatePixSettingsUseCase,
    private readonly configService: ConfigService,
  ) {}

  private getEnvFlags() {
    return {
      telegramTokenFromEnv: Boolean(
        this.configService.get<string>('TELEGRAM_BOT_TOKEN')?.trim(),
      ),
      telegramChatIdFromEnv: Boolean(
        this.configService.get<string>('TELEGRAM_ADMIN_CHAT_ID')?.trim(),
      ),
    };
  }

  @Get()
  @ApiOperation({ summary: 'Obter configurações atuais do PIX estático e Telegram' })
  async get() {
    const settings = await this.getPixSettingsUseCase.execute();
    return PixSettingsMapper.toResponseDto(settings, this.getEnvFlags());
  }

  @Put()
  @ApiOperation({ summary: 'Atualizar chave PIX, recebedor e integração Telegram' })
  async update(@Body() dto: UpdatePixSettingsDto) {
    const updated = await this.updatePixSettingsUseCase.execute(dto);
    return {
      ...updated,
      ...this.getEnvFlags(),
    };
  }
}
