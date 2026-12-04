import { Controller, HttpCode, HttpStatus, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../auth/presentation/guards/jwt-auth.guard';
import { RolesGuard } from '../../../auth/presentation/guards/roles.guard';
import { Roles } from '../../../auth/presentation/decorators/roles.decorator';
import { UserRole } from '../../../auth/domain/enums/user-role.enum';
import { TelegramBotService } from '../../infrastructure/telegram/telegram-bot.service';

@ApiTags('Admin - Bot Telegram')
@Controller('admin/telegram')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
@ApiBearerAuth()
export class AdminTelegramController {
  constructor(private readonly telegramBotService: TelegramBotService) {}

  @Post('test')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Recarregar configuração do bot e enviar mensagem de teste no Telegram',
  })
  testConnection() {
    return this.telegramBotService.sendTestMessage();
  }
}
