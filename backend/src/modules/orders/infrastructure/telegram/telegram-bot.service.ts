import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DomainError } from '../../../../shared/domain/domain-error';
import { GetPixSettingsUseCase } from '../../../settings/application/use-cases/get-pix-settings.use-case';
import { OrderStatus } from '../../domain/enums/order-status.enum';
import { OrderResponseDto } from '../../application/dtos/order-response.dto';
import { ApproveOrderUseCase } from '../../application/use-cases/approve-order.use-case';
import { RejectOrderUseCase } from '../../application/use-cases/reject-order.use-case';
import { ListAdminOrdersUseCase } from '../../application/use-cases/list-admin-orders.use-case';

interface TelegramConfig {
  botToken: string | null;
  adminChatIds: string[];
}

interface TelegramUser {
  id: number;
  first_name?: string;
  username?: string;
}

interface TelegramChat {
  id: number;
  type: string;
  title?: string;
}

interface TelegramMessage {
  message_id: number;
  chat: TelegramChat;
  from?: TelegramUser;
  text?: string;
  caption?: string;
  photo?: unknown[];
  document?: unknown;
}

interface TelegramCallbackQuery {
  id: string;
  from: TelegramUser;
  message?: TelegramMessage;
  data?: string;
}

interface TelegramUpdate {
  update_id: number;
  message?: TelegramMessage;
  callback_query?: TelegramCallbackQuery;
}

interface TelegramApiResponse<T = unknown> {
  ok: boolean;
  result?: T;
  error_code?: number;
  description?: string;
}

export interface ReceiptFilePayload {
  buffer: Buffer;
  mimetype: string;
  originalname: string;
}

export interface TelegramTestResult {
  ok: boolean;
  botUsername?: string;
  sentTo: string[];
  message: string;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function formatBRL(reais: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(reais);
}

function formatDateTimeBR(isoOrDate: string | Date): string {
  const date = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'America/Sao_Paulo',
  }).format(date);
}

function formatTicketsPreview(tickets: string[], maxItems = 25): string {
  const shown = tickets.slice(0, maxItems).map((n) => `#${n}`).join(', ');
  if (tickets.length > maxItems) {
    return `${shown} ... (+${tickets.length - maxItems} cotas)`;
  }
  return shown;
}

function normalizeWhatsAppPhoneBR(rawPhone: string): string | null {
  const digits = rawPhone.replace(/\D/g, '');
  if (digits.length < 10) return null;
  if (digits.startsWith('55') && digits.length >= 12) {
    return digits;
  }
  if (digits.length === 10 || digits.length === 11) {
    return `55${digits}`;
  }
  return digits;
}

function buildBuyerWhatsAppUrl(
  order: OrderResponseDto,
  kind: 'APPROVED' | 'PENDING',
): string | null {
  const phone = normalizeWhatsAppPhoneBR(order.buyer.phone);
  if (!phone) return null;

  const firstName = order.buyer.name.trim().split(/\s+/)[0] || 'Participante';
  const ticketsText = formatTicketsPreview(order.ticketNumbersFormatted, 40);

  const message =
    kind === 'APPROVED'
      ? `Olá, ${firstName}! ✅ Seu pagamento PIX da rifa "${order.raffle.title}" (Pedido ${order.code}) foi CONFIRMADO!\n\n🎟️ Seus números da sorte: ${ticketsText}\n\nObrigado por participar e boa sorte! 🍀`
      : `Olá, ${firstName}! Passando para confirmar sua reserva na rifa "${order.raffle.title}" (Pedido ${order.code} — ${formatBRL(order.totalAmountReais)}).\n\n🔢 Cotas reservadas: ${ticketsText}\n\nAssim que fizer o PIX, nos avise por aqui para liberarmos a confirmação!`;

  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}

@Injectable()
export class TelegramBotService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(TelegramBotService.name);

  private running = false;
  private lastUpdateOffset = 0;
  private webhookClearedForToken: string | null = null;
  private activeAbortController: AbortController | null = null;
  private wakeSleep: (() => void) | null = null;

  constructor(
    private readonly configService: ConfigService,
    private readonly getPixSettingsUseCase: GetPixSettingsUseCase,
    private readonly approveOrderUseCase: ApproveOrderUseCase,
    private readonly rejectOrderUseCase: RejectOrderUseCase,
    private readonly listAdminOrdersUseCase: ListAdminOrdersUseCase,
  ) {}

  onModuleInit(): void {
    if (this.configService.get<string>('NODE_ENV') === 'test') {
      return;
    }
    this.running = true;
    void this.pollingLoop();
  }

  onModuleDestroy(): void {
    this.running = false;
    this.activeAbortController?.abort();
    this.wakeSleep?.();
  }

  public reloadPolling(): void {
    this.webhookClearedForToken = null;
    this.activeAbortController?.abort();
    this.wakeSleep?.();
  }

  private async getConfig(): Promise<TelegramConfig> {
    let dbToken: string | null = null;
    let dbChatIds: string | null = null;
    try {
      const settings = await this.getPixSettingsUseCase.execute();
      dbToken = settings.telegramBotToken;
      dbChatIds = settings.telegramAdminChatId;
    } catch {
      // Fallback to environment variables if DB is temporarily unavailable
    }

    const botToken =
      dbToken?.trim() ||
      this.configService.get<string>('TELEGRAM_BOT_TOKEN')?.trim() ||
      null;

    const rawChatIds =
      dbChatIds?.trim() ||
      this.configService.get<string>('TELEGRAM_ADMIN_CHAT_ID')?.trim() ||
      '';

    const adminChatIds = rawChatIds
      .split(/[,\s;]+/)
      .map((item) => item.trim())
      .filter((item) => /^-?\d+$/.test(item));

    return { botToken, adminChatIds };
  }

  private isAuthorizedAdmin(
    chatId: number | string,
    fromId: number | string | undefined,
    adminChatIds: string[],
  ): boolean {
    if (adminChatIds.length === 0) return false;
    const chatStr = String(chatId);
    const fromStr = fromId !== undefined ? String(fromId) : '';
    return (
      adminChatIds.includes(chatStr) ||
      (fromStr !== '' && adminChatIds.includes(fromStr))
    );
  }

  private async callApi<T = unknown>(
    token: string,
    method: string,
    payload?: Record<string, unknown>,
    signal?: AbortSignal,
  ): Promise<TelegramApiResponse<T>> {
    const res = await fetch(
      `https://api.telegram.org/bot${token}/${method}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload ? JSON.stringify(payload) : undefined,
        signal,
      },
    );

    const data = (await res.json().catch(() => ({
      ok: false,
      error_code: res.status,
      description: res.statusText,
    }))) as TelegramApiResponse<T>;

    return data;
  }

  private async sendMediaWithButtons(
    token: string,
    chatId: string,
    file: ReceiptFilePayload,
    caption: string,
    replyMarkup: Record<string, unknown>,
  ): Promise<boolean> {
    const isPhoto = file.mimetype.startsWith('image/');
    const method = isPhoto ? 'sendPhoto' : 'sendDocument';
    const fieldName = isPhoto ? 'photo' : 'document';

    const formData = new FormData();
    formData.append('chat_id', chatId);
    formData.append('caption', caption.slice(0, 1020));
    formData.append('parse_mode', 'HTML');
    formData.append('reply_markup', JSON.stringify(replyMarkup));

    const blob = new Blob([new Uint8Array(file.buffer)], {
      type: file.mimetype || 'application/octet-stream',
    });
    formData.append(fieldName, blob, file.originalname || 'comprovante');

    const res = await fetch(
      `https://api.telegram.org/bot${token}/${method}`,
      {
        method: 'POST',
        body: formData,
      },
    );
    const data = (await res.json().catch(() => ({
      ok: false,
    }))) as TelegramApiResponse;

    if (!data.ok) {
      this.logger.warn(
        `Falha ao enviar mídia (${method}) ao Telegram chat ${chatId}: ${data.description ?? res.status}`,
      );
      return false;
    }
    return true;
  }

  private buildOrderActionKeyboard(order: OrderResponseDto) {
    const isReactivable =
      order.status === OrderStatus.EXPIRED ||
      order.status === OrderStatus.CANCELLED;

    const rows: Array<
      Array<{ text: string; callback_data?: string; url?: string }>
    > = [
      isReactivable
        ? [
            {
              text: '🔄 Reativar e Aprovar PIX',
              callback_data: `approve:${order.id}`,
            },
          ]
        : [
            { text: '✅ Aprovar PIX', callback_data: `approve:${order.id}` },
            { text: '❌ Recusar', callback_data: `reject:${order.id}` },
          ],
    ];
    const whatsappUrl = buildBuyerWhatsAppUrl(order, 'PENDING');
    if (whatsappUrl) {
      rows.push([{ text: '💬 Chamar no WhatsApp', url: whatsappUrl }]);
    }
    return { inline_keyboard: rows };
  }

  private buildApprovedWhatsAppKeyboard(order: OrderResponseDto) {
    const whatsappUrl = buildBuyerWhatsAppUrl(order, 'APPROVED');
    if (!whatsappUrl) {
      return { inline_keyboard: [] };
    }
    return {
      inline_keyboard: [
        [{ text: '📱 Enviar confirmação no WhatsApp', url: whatsappUrl }],
      ],
    };
  }

  private buildOrderSummaryHtml(
    order: OrderResponseDto,
    header: string,
    footer: string,
    extraNote?: string,
  ): string {
    const statusOrExpirationLine =
      order.status === OrderStatus.EXPIRED
        ? `⚠️ <b>Status:</b> Expirado (venceu em ${escapeHtml(formatDateTimeBR(order.expiresAt))})`
        : order.paymentNotifiedAt
          ? `🛡️ <b>Expiração pausada:</b> PIX informado em ${escapeHtml(formatDateTimeBR(order.paymentNotifiedAt))}`
          : `⏳ <b>Expira em:</b> ${escapeHtml(formatDateTimeBR(order.expiresAt))}`;

    const lines = [
      header,
      '',
      `📋 <b>Pedido:</b> <code>${escapeHtml(order.code)}</code>`,
      `🏆 <b>Rifa:</b> ${escapeHtml(order.raffle.title)}`,
      `👤 <b>Participante:</b> ${escapeHtml(order.buyer.name)}`,
      `📱 <b>WhatsApp:</b> <code>${escapeHtml(order.buyer.phone)}</code>`,
      `🔢 <b>Cotas (${order.quantity}):</b> ${escapeHtml(formatTicketsPreview(order.ticketNumbersFormatted))}`,
      `💰 <b>Valor PIX:</b> <b>${escapeHtml(formatBRL(order.totalAmountReais))}</b>`,
      statusOrExpirationLine,
    ];

    if (extraNote?.trim()) {
      lines.push(`📝 <b>Obs. comprador:</b> ${escapeHtml(extraNote.trim())}`);
    }

    lines.push('', footer);
    return lines.join('\n');
  }

  public async notifyOrderCreated(order: OrderResponseDto): Promise<void> {
    try {
      const { botToken, adminChatIds } = await this.getConfig();
      if (!botToken || adminChatIds.length === 0) return;

      const text = this.buildOrderSummaryHtml(
        order,
        '🎟️ <b>NOVA RESERVA DE COTAS</b>',
        'Aguardando pagamento PIX. Você pode aprovar assim que cair na conta:',
      );
      const replyMarkup = this.buildOrderActionKeyboard(order);

      await Promise.all(
        adminChatIds.map(async (chatId) => {
          const res = await this.callApi(botToken, 'sendMessage', {
            chat_id: chatId,
            text,
            parse_mode: 'HTML',
            reply_markup: replyMarkup,
          });
          if (!res.ok) {
            this.logger.warn(
              `Erro ao notificar nova reserva no Telegram (${chatId}): ${res.description}`,
            );
          }
        }),
      );
    } catch (err) {
      this.logger.warn(
        `Exceção ao enviar notificação de reserva ao Telegram: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }

  public async notifyPaymentClaimed(
    order: OrderResponseDto,
    receiptFile?: ReceiptFilePayload,
    buyerNote?: string,
  ): Promise<boolean> {
    try {
      const { botToken, adminChatIds } = await this.getConfig();
      if (!botToken || adminChatIds.length === 0) return false;

      const isExpired = order.status === OrderStatus.EXPIRED;
      const text = this.buildOrderSummaryHtml(
        order,
        isExpired
          ? '⚠️ <b>PIX INFORMADO EM PEDIDO EXPIRADO!</b>'
          : '💸 <b>PAGAMENTO PIX INFORMADO!</b>',
        isExpired
          ? 'O participante informou que pagou após a expiração. Confira o extrato e clique abaixo para reativar e aprovar as cotas:'
          : 'Reserva protegida contra expiração automática. Confira no extrato do seu banco e clique abaixo para dar baixa:',
        buyerNote,
      );
      const replyMarkup = this.buildOrderActionKeyboard(order);

      let sentAny = false;
      for (const chatId of adminChatIds) {
        if (receiptFile) {
          const ok = await this.sendMediaWithButtons(
            botToken,
            chatId,
            receiptFile,
            text,
            replyMarkup,
          );
          if (ok) {
            sentAny = true;
            continue;
          }
        }

        const res = await this.callApi(botToken, 'sendMessage', {
          chat_id: chatId,
          text,
          parse_mode: 'HTML',
          reply_markup: replyMarkup,
        });
        if (res.ok) {
          sentAny = true;
        } else {
          this.logger.warn(
            `Erro ao notificar pagamento no Telegram (${chatId}): ${res.description}`,
          );
        }
      }

      return sentAny;
    } catch (err) {
      this.logger.warn(
        `Exceção ao enviar aviso de pagamento ao Telegram: ${err instanceof Error ? err.message : String(err)}`,
      );
      return false;
    }
  }

  public async notifyOrderStatusChanged(
    order: OrderResponseDto,
    action: 'APPROVED' | 'REJECTED',
  ): Promise<void> {
    try {
      const { botToken, adminChatIds } = await this.getConfig();
      if (!botToken || adminChatIds.length === 0) return;

      const badge =
        action === 'APPROVED'
          ? order.wasReactivated
            ? '✅ <b>PIX APROVADO (PEDIDO REATIVADO) PELO PAINEL WEB</b>'
            : '✅ <b>PIX APROVADO PELO PAINEL WEB</b>'
          : '❌ <b>PEDIDO RECUSADO PELO PAINEL WEB</b>';

      const lines = [
        badge,
        '',
        `📋 <b>Pedido:</b> <code>${escapeHtml(order.code)}</code>`,
        `👤 <b>Participante:</b> ${escapeHtml(order.buyer.name)}`,
        `💰 <b>Valor:</b> ${escapeHtml(formatBRL(order.totalAmountReais))}`,
        `🔢 <b>Cotas (${order.quantity}):</b> ${escapeHtml(formatTicketsPreview(order.ticketNumbersFormatted))}`,
      ];

      if (order.replacedTickets && order.replacedTickets.length > 0) {
        const replacedSummary = order.replacedTickets
          .map((p) => `#${p.originalFormatted}→#${p.replacementFormatted}`)
          .join(', ');
        lines.push(`🔄 <b>Cotas substituídas:</b> ${escapeHtml(replacedSummary)}`);
      }

      const text = lines.join('\n');

      const replyMarkup =
        action === 'APPROVED'
          ? this.buildApprovedWhatsAppKeyboard(order)
          : undefined;

      await Promise.all(
        adminChatIds.map((chatId) =>
          this.callApi(botToken, 'sendMessage', {
            chat_id: chatId,
            text,
            parse_mode: 'HTML',
            ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
          }),
        ),
      );
    } catch (err) {
      this.logger.warn(
        `Erro ao notificar alteração de status no Telegram: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }

  public async sendTestMessage(): Promise<TelegramTestResult> {
    const { botToken, adminChatIds } = await this.getConfig();
    if (!botToken) {
      return {
        ok: false,
        sentTo: [],
        message:
          'Token do bot do Telegram não configurado. Salve o token antes de testar.',
      };
    }

    this.reloadPolling();

    const me = await this.callApi<{ username?: string; first_name?: string }>(
      botToken,
      'getMe',
    );
    if (!me.ok || !me.result) {
      return {
        ok: false,
        sentTo: [],
        message: `Token inválido ou erro ao conectar no Telegram: ${me.description ?? 'desconhecido'}`,
      };
    }

    const botUsername = me.result.username
      ? `@${me.result.username}`
      : me.result.first_name || 'Bot';

    if (adminChatIds.length === 0) {
      return {
        ok: false,
        botUsername,
        sentTo: [],
        message: `Bot ${botUsername} conectado! Agora abra o bot no Telegram, envie /id e cole seu Chat ID nas configurações.`,
      };
    }

    const sentTo: string[] = [];
    const errors: string[] = [];

    for (const chatId of adminChatIds) {
      const res = await this.callApi(botToken, 'sendMessage', {
        chat_id: chatId,
        parse_mode: 'HTML',
        text: [
          '✅ <b>Bot conectado com sucesso!</b>',
          '',
          `🤖 <b>Bot:</b> ${escapeHtml(botUsername)}`,
          'A partir de agora você receberá alertas de novas reservas e pagamentos PIX aqui, com botões para aprovar ou recusar em 1 clique.',
          '',
          'Comandos disponíveis: /pendentes, /expirados e /id',
        ].join('\n'),
      });
      if (res.ok) {
        sentTo.push(chatId);
      } else {
        errors.push(`${chatId}: ${res.description ?? 'erro'}`);
      }
    }

    if (sentTo.length === 0) {
      return {
        ok: false,
        botUsername,
        sentTo: [],
        message: `Bot ${botUsername} válido, mas não foi possível enviar mensagem (${errors.join('; ')}). Verifique se você já clicou em "Começar" (/start) no bot.`,
      };
    }

    return {
      ok: true,
      botUsername,
      sentTo,
      message: `Mensagem de teste enviada pelo ${botUsername} para Chat ID ${sentTo.join(', ')}!`,
    };
  }

  private async pollingLoop(): Promise<void> {
    while (this.running) {
      try {
        const config = await this.getConfig();
        if (!config.botToken) {
          await this.sleep(15_000);
          continue;
        }

        if (this.webhookClearedForToken !== config.botToken) {
          const delRes = await this.callApi(config.botToken, 'deleteWebhook', {
            drop_pending_updates: false,
          });
          if (delRes.ok) {
            this.webhookClearedForToken = config.botToken;
            this.logger.log('Telegram Bot polling iniciado e pronto para receber comandos e aprovações.');
          } else {
            this.logger.warn(
              `Falha ao preparar polling do Telegram: ${delRes.description}`,
            );
            await this.sleep(10_000);
            continue;
          }
        }

        this.activeAbortController = new AbortController();
        const updatesRes = await this.callApi<TelegramUpdate[]>(
          config.botToken,
          'getUpdates',
          {
            offset: this.lastUpdateOffset,
            timeout: 25,
            allowed_updates: ['message', 'callback_query'],
          },
          this.activeAbortController.signal,
        );
        this.activeAbortController = null;

        if (!updatesRes.ok) {
          if (updatesRes.error_code === 409) {
            this.logger.warn(
              'Conflito de polling no Telegram (outra instância ativa). Aguardando 5s...',
            );
            await this.sleep(5_000);
          } else {
            this.logger.warn(
              `Erro no getUpdates do Telegram: ${updatesRes.description}`,
            );
            await this.sleep(5_000);
          }
          continue;
        }

        const updates = updatesRes.result ?? [];
        for (const update of updates) {
          this.lastUpdateOffset = Math.max(
            this.lastUpdateOffset,
            update.update_id + 1,
          );
          await this.handleUpdate(config, update);
        }
      } catch (err) {
        this.activeAbortController = null;
        if (!this.running) break;
        const isAbort =
          err instanceof Error &&
          (err.name === 'AbortError' || err.message.includes('aborted'));
        if (!isAbort) {
          this.logger.warn(
            `Erro temporário no polling do Telegram: ${err instanceof Error ? err.message : String(err)}`,
          );
          await this.sleep(5_000);
        }
      }
    }
  }

  private async handleUpdate(
    config: TelegramConfig,
    update: TelegramUpdate,
  ): Promise<void> {
    if (!config.botToken) return;

    if (update.callback_query) {
      await this.handleCallbackQuery(config, update.callback_query);
      return;
    }

    if (update.message?.text) {
      await this.handleTextMessage(config, update.message);
    }
  }

  private async handleTextMessage(
    config: TelegramConfig,
    message: TelegramMessage,
  ): Promise<void> {
    const token = config.botToken!;
    const chatId = message.chat.id;
    const fromId = message.from?.id;
    const rawText = (message.text || '').trim();
    const command = rawText.split(/\s+/)[0].split('@')[0].toLowerCase();

    const isAdmin = this.isAuthorizedAdmin(chatId, fromId, config.adminChatIds);

    if (command === '/start' || command === '/id') {
      if (config.adminChatIds.length === 0) {
        await this.callApi(token, 'sendMessage', {
          chat_id: chatId,
          parse_mode: 'HTML',
          text: [
            '👋 <b>Olá! Bot das Rifas ativo.</b>',
            '',
            `🆔 Seu <b>Chat ID</b> é: <code>${chatId}</code>`,
            '',
            'Cole este número em <b>Admin → Configurações → Chat ID do Telegram</b> (ou na variável <code>TELEGRAM_ADMIN_CHAT_ID</code>) para ativar os alertas e a baixa de PIX por aqui!',
          ].join('\n'),
        });
        return;
      }

      if (!isAdmin) {
        await this.callApi(token, 'sendMessage', {
          chat_id: chatId,
          text: '🤖 Este bot é de uso exclusivo da administração das rifas.',
        });
        return;
      }

      await this.callApi(token, 'sendMessage', {
        chat_id: chatId,
        parse_mode: 'HTML',
        text: [
          '✅ <b>Você está autenticado como administrador!</b>',
          '',
          `🆔 Chat ID: <code>${chatId}</code>`,
          '',
          '📌 <b>Comandos disponíveis:</b>',
          '• /pendentes — listar reservas aguardando aprovação PIX',
          '• /expirados — listar pedidos expirados para reativar se o PIX caiu',
          '• /id — exibir o Chat ID desta conversa',
        ].join('\n'),
      });
      return;
    }

    if (command === '/pendentes') {
      if (!isAdmin) {
        await this.callApi(token, 'sendMessage', {
          chat_id: chatId,
          text: '⛔ Sem permissão para consultar pedidos.',
        });
        return;
      }

      const pendingOrders = await this.listAdminOrdersUseCase.execute({
        status: OrderStatus.PENDING,
      });

      if (pendingOrders.length === 0) {
        await this.callApi(token, 'sendMessage', {
          chat_id: chatId,
          text: '✅ Nenhum pedido pendente de aprovação PIX no momento.',
        });
        return;
      }

      const slice = pendingOrders.slice(0, 10);
      await this.callApi(token, 'sendMessage', {
        chat_id: chatId,
        parse_mode: 'HTML',
        text: `⏳ <b>${pendingOrders.length} pedido(s) pendente(s)</b>${pendingOrders.length > 10 ? ' (mostrando os 10 mais recentes)' : ''}:`,
      });

      for (const order of slice) {
        const text = this.buildOrderSummaryHtml(
          order,
          order.paymentNotifiedAt
            ? '💸 <b>PEDIDO PENDENTE (PIX INFORMADO)</b>'
            : '⏳ <b>PEDIDO PENDENTE</b>',
          'Escolha uma ação abaixo:',
        );
        await this.callApi(token, 'sendMessage', {
          chat_id: chatId,
          text,
          parse_mode: 'HTML',
          reply_markup: this.buildOrderActionKeyboard(order),
        });
      }
      return;
    }

    if (command === '/expirados') {
      if (!isAdmin) {
        await this.callApi(token, 'sendMessage', {
          chat_id: chatId,
          text: '⛔ Sem permissão para consultar pedidos.',
        });
        return;
      }

      const expiredOrders = await this.listAdminOrdersUseCase.execute({
        status: OrderStatus.EXPIRED,
      });

      if (expiredOrders.length === 0) {
        await this.callApi(token, 'sendMessage', {
          chat_id: chatId,
          text: '✅ Nenhum pedido expirado encontrado.',
        });
        return;
      }

      // Prioritize expired orders where the buyer explicitly notified payment
      const sorted = [...expiredOrders].sort((a, b) => {
        if (a.paymentNotifiedAt && !b.paymentNotifiedAt) return -1;
        if (!a.paymentNotifiedAt && b.paymentNotifiedAt) return 1;
        return 0;
      });
      const slice = sorted.slice(0, 10);

      await this.callApi(token, 'sendMessage', {
        chat_id: chatId,
        parse_mode: 'HTML',
        text: `⚠️ <b>${expiredOrders.length} pedido(s) expirado(s)</b>${expiredOrders.length > 10 ? ' (mostrando os 10 principais)' : ''}:`,
      });

      for (const order of slice) {
        const text = this.buildOrderSummaryHtml(
          order,
          order.paymentNotifiedAt
            ? '⚠️ <b>EXPIRADO (CLIENTE INFORMOU PIX)</b>'
            : '⌛ <b>PEDIDO EXPIRADO</b>',
          'Se o PIX caiu na conta, clique abaixo para reativar e aprovar:',
        );
        await this.callApi(token, 'sendMessage', {
          chat_id: chatId,
          text,
          parse_mode: 'HTML',
          reply_markup: this.buildOrderActionKeyboard(order),
        });
      }
    }
  }

  private async handleCallbackQuery(
    config: TelegramConfig,
    query: TelegramCallbackQuery,
  ): Promise<void> {
    const token = config.botToken!;
    const chatId = query.message?.chat.id;
    const fromId = query.from.id;

    if (
      chatId === undefined ||
      !this.isAuthorizedAdmin(chatId, fromId, config.adminChatIds)
    ) {
      await this.callApi(token, 'answerCallbackQuery', {
        callback_query_id: query.id,
        text: '⛔ Você não tem permissão para esta ação.',
        show_alert: true,
      });
      return;
    }

    const data = query.data || '';
    const [action, orderId] = data.split(':');
    if (
      !orderId ||
      (action !== 'approve' &&
        action !== 'approve_replace' &&
        action !== 'reject')
    ) {
      await this.callApi(token, 'answerCallbackQuery', {
        callback_query_id: query.id,
        text: 'Ação inválida.',
      });
      return;
    }

    const actorLabel = query.from.username
      ? `@${query.from.username}`
      : query.from.first_name || String(fromId);
    const adminId = `telegram:${fromId}`;

    let statusLine = '';
    let toastText = '';
    let showAlert = false;
    let nextReplyMarkup: { inline_keyboard: unknown[] } = {
      inline_keyboard: [],
    };

    try {
      if (action === 'approve' || action === 'approve_replace') {
        const replaceUnavailableTickets = action === 'approve_replace';
        const updated = await this.approveOrderUseCase.execute(
          orderId,
          adminId,
          `Aprovado via Telegram (${actorLabel})`,
          { replaceUnavailableTickets },
        );

        const replacedNote =
          updated.replacedTickets && updated.replacedTickets.length > 0
            ? `\n🔄 <b>Cotas substituídas:</b> ${escapeHtml(
                updated.replacedTickets
                  .map(
                    (p) => `#${p.originalFormatted}→#${p.replacementFormatted}`,
                  )
                  .join(', '),
              )}\n🎟️ <b>Cotas finais:</b> ${escapeHtml(formatTicketsPreview(updated.ticketNumbersFormatted))}`
            : '';

        toastText = updated.wasReactivated
          ? `✅ Pedido ${updated.code} reativado e aprovado!`
          : `✅ PIX do pedido ${updated.code} aprovado!`;
        const label = updated.wasReactivated
          ? 'PIX APROVADO (PEDIDO REATIVADO)'
          : 'PIX APROVADO';
        statusLine = `\n\n✅ <b>${label}</b> por ${escapeHtml(actorLabel)} em ${escapeHtml(formatDateTimeBR(new Date()))}${replacedNote}`;
        nextReplyMarkup = this.buildApprovedWhatsAppKeyboard(updated);
      } else {
        const updated = await this.rejectOrderUseCase.execute(
          orderId,
          adminId,
          `Recusado via Telegram (${actorLabel})`,
        );
        toastText = `❌ Pedido ${updated.code} recusado e cotas liberadas.`;
        statusLine = `\n\n❌ <b>PEDIDO RECUSADO</b> por ${escapeHtml(actorLabel)} em ${escapeHtml(formatDateTimeBR(new Date()))} — cotas liberadas.`;
      }
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Não foi possível processar o pedido.';
      toastText = msg;

      if (
        err instanceof DomainError &&
        err.code === 'EXPIRED_ORDER_TICKETS_CONFLICT'
      ) {
        showAlert = true;
        statusLine = `\n\n⚠️ <i>${escapeHtml(msg)}</i>`;
        nextReplyMarkup = {
          inline_keyboard: [
            [
              {
                text: '🔄 Aprovar substituindo cotas ocupadas',
                callback_data: `approve_replace:${orderId}`,
              },
            ],
          ],
        };
      } else {
        statusLine = `\n\nℹ️ <i>${escapeHtml(msg)}</i>`;
      }
    }

    await this.callApi(token, 'answerCallbackQuery', {
      callback_query_id: query.id,
      text: toastText.slice(0, 190),
      show_alert: showAlert,
    });

    if (query.message) {
      const hasMedia = Boolean(
        query.message.photo || query.message.document,
      );
      if (hasMedia) {
        const baseCaption = escapeHtml(query.message.caption || '');
        const nextCaption = `${baseCaption}${statusLine}`.slice(0, 1020);
        await this.callApi(token, 'editMessageCaption', {
          chat_id: chatId,
          message_id: query.message.message_id,
          caption: nextCaption,
          parse_mode: 'HTML',
          reply_markup: nextReplyMarkup,
        });
      } else {
        const baseText = escapeHtml(query.message.text || '');
        await this.callApi(token, 'editMessageText', {
          chat_id: chatId,
          message_id: query.message.message_id,
          text: `${baseText}${statusLine}`,
          parse_mode: 'HTML',
          reply_markup: nextReplyMarkup,
        });
      }
    }
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => {
      const done = () => {
        this.wakeSleep = null;
        clearTimeout(timer);
        resolve();
      };
      const timer = setTimeout(done, ms);
      if (typeof timer === 'object' && 'unref' in timer) {
        timer.unref();
      }
      this.wakeSleep = done;
    });
  }
}
