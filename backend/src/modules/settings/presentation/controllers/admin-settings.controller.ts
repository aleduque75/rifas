import { Body, Controller, Get, Put, UseGuards } from '@nestjs/common';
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
  ) {}

  @Get()
  @ApiOperation({ summary: 'Obter configurações atuais do PIX estático' })
  async get() {
    const settings = await this.getPixSettingsUseCase.execute();
    return PixSettingsMapper.toResponseDto(settings);
  }

  @Put()
  @ApiOperation({ summary: 'Atualizar chave PIX e dados do recebedor' })
  update(@Body() dto: UpdatePixSettingsDto) {
    return this.updatePixSettingsUseCase.execute(dto);
  }
}
