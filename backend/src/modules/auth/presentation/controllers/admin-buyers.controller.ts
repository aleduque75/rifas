import { Body, Controller, Param, Patch, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole } from '../../domain/enums/user-role.enum';
import { Roles } from '../decorators/roles.decorator';
import { JwtAuthGuard } from '../guards/jwt-auth.guard';
import { RolesGuard } from '../guards/roles.guard';
import { UpdateBuyerDto } from '../../application/dtos/update-buyer.dto';
import { UpdateBuyerUseCase } from '../../application/use-cases/update-buyer.use-case';

@ApiTags('Admin - Compradores')
@Controller('admin/buyers')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
@ApiBearerAuth()
export class AdminBuyersController {
  constructor(private readonly updateBuyerUseCase: UpdateBuyerUseCase) {}

  @Patch(':id')
  @ApiOperation({
    summary: 'Editar dados do comprador (nome, WhatsApp e e-mail)',
  })
  updateBuyer(@Param('id') id: string, @Body() dto: UpdateBuyerDto) {
    return this.updateBuyerUseCase.execute(id, dto);
  }
}
