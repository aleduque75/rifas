import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiConsumes,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../auth/presentation/guards/jwt-auth.guard';
import { CurrentUser } from '../../../auth/presentation/decorators/current-user.decorator';
import { AuthenticatedUser } from '../../../auth/infrastructure/strategies/jwt.strategy';
import {
  CreateOrderDto,
  QuickCreateOrderDto,
} from '../../application/dtos/create-order.dto';
import { CreateOrderUseCase } from '../../application/use-cases/create-order.use-case';
import { QuickCreateOrderUseCase } from '../../application/use-cases/quick-create-order.use-case';
import { GetOrderByIdUseCase } from '../../application/use-cases/get-order-by-id.use-case';
import { ListUserOrdersUseCase } from '../../application/use-cases/list-user-orders.use-case';
import { LookupTicketsUseCase } from '../../application/use-cases/lookup-tickets.use-case';
import { NotifyOrderPaymentUseCase } from '../../application/use-cases/notify-order-payment.use-case';

@ApiTags('Pedidos & PIX')
@Controller('orders')
export class OrdersController {
  constructor(
    private readonly createOrderUseCase: CreateOrderUseCase,
    private readonly quickCreateOrderUseCase: QuickCreateOrderUseCase,
    private readonly getOrderByIdUseCase: GetOrderByIdUseCase,
    private readonly listUserOrdersUseCase: ListUserOrdersUseCase,
    private readonly lookupTicketsUseCase: LookupTicketsUseCase,
    private readonly notifyOrderPaymentUseCase: NotifyOrderPaymentUseCase,
  ) {}

  @Post('quick')
  @ApiOperation({
    summary:
      'Checkout rápido sem senha: cria/identifica comprador por WhatsApp e gera o PIX na hora',
  })
  quickCreate(@Body() dto: QuickCreateOrderDto) {
    return this.quickCreateOrderUseCase.execute(dto);
  }

  @Get('lookup')
  @ApiOperation({
    summary: 'Consulta pública rápida de bilhetes por e-mail, WhatsApp ou código RF-...',
  })
  @ApiQuery({ name: 'query', required: true })
  lookup(@Query('query') query: string) {
    return this.lookupTicketsUseCase.execute(query || '');
  }

  @Post()
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Reservar cotas (manual ou aleatório) e gerar PIX Estático BR Code',
  })
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateOrderDto,
  ) {
    return this.createOrderUseCase.execute(user.id, dto);
  }

  @Get('my')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Listar meus pedidos e bilhetes' })
  listMine(@CurrentUser() user: AuthenticatedUser) {
    return this.listUserOrdersUseCase.execute(user.id);
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Obter detalhes do pedido e QR Code PIX' })
  getById(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.getOrderByIdUseCase.execute(id, user.id, user.role);
  }

  @Post(':id/notify-payment')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiConsumes('multipart/form-data', 'application/json')
  @ApiOperation({
    summary:
      'Avisar o administrador (via Telegram) que o PIX foi pago, com comprovante opcional',
  })
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 5 * 1024 * 1024 },
    }),
  )
  notifyPayment(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @UploadedFile() file?: Express.Multer.File,
    @Body('note') note?: string,
  ) {
    const receiptFile = file
      ? {
          buffer: file.buffer,
          mimetype: file.mimetype,
          originalname: file.originalname,
        }
      : undefined;
    return this.notifyOrderPaymentUseCase.execute(
      id,
      user.id,
      user.role,
      receiptFile,
      typeof note === 'string' ? note : undefined,
    );
  }
}
