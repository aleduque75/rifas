import { PrismaClient, RaffleStatus, UserRole } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  const adminEmail = (process.env.ADMIN_EMAIL || 'admin@rifas.com')
    .trim()
    .toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD || 'Admin@123456';
  const adminName = process.env.ADMIN_NAME || 'Administrador';
  const adminPhone = (process.env.ADMIN_PHONE || '11999999999').replace(
    /\D/g,
    '',
  );

  const passwordHash = await bcrypt.hash(adminPassword, 10);

  await prisma.user.upsert({
    where: { email: adminEmail },
    update: {
      role: UserRole.ADMIN,
    },
    create: {
      name: adminName,
      email: adminEmail,
      phone: adminPhone,
      passwordHash,
      role: UserRole.ADMIN,
    },
  });

  await prisma.pixSettings.upsert({
    where: { id: 'default' },
    update: {},
    create: {
      id: 'default',
      pixKey: process.env.PIX_KEY || '11999999999',
      merchantName: process.env.PIX_MERCHANT_NAME || 'RIFAS PREMIADAS',
      merchantCity: process.env.PIX_MERCHANT_CITY || 'SAO PAULO',
      expirationMinutes: Number(process.env.PIX_EXPIRATION_MINUTES || 30),
      whatsappSupport: process.env.PIX_WHATSAPP_SUPPORT || '5511999999999',
      paymentInstructions:
        'Pague usando o QR Code ou PIX Copia e Cola acima. Após o pagamento, o administrador confirmará suas cotas manualmente. Guarde seu comprovante!',
    },
  });

  const sampleRaffles = [
    {
      title: 'iPhone 16 Pro Max 256GB ou R$ 8.500 no PIX',
      slug: 'iphone-16-pro-max-256gb',
      description:
        'Concorra a um iPhone 16 Pro Max 256GB Lacrado com Nota Fiscal e 1 ano de garantia Apple, ou escolha receber R$ 8.500,00 direto na sua conta via PIX! Sorteio transparente pela Loteria Federal.',
      prizeDescription:
        '1º Prêmio: iPhone 16 Pro Max 256GB Titânio Deserto (lacrado) ou R$ 8.500,00 via PIX na hora.',
      imageUrl:
        'https://images.unsplash.com/photo-1695048133142-1a20484d2569?auto=format&fit=crop&w=1000&q=80',
      ticketPriceCents: 1500,
      totalTickets: 200,
      minTicketsPerOrder: 1,
      maxTicketsPerOrder: 50,
      status: RaffleStatus.ACTIVE,
      drawDate: new Date(Date.now() + 20 * 24 * 60 * 60 * 1000),
      packages: [
        { name: 'Combo 5 Cotas', quantity: 5, totalPriceCents: 6500, isPopular: false },
        { name: 'Combo 10 Cotas', quantity: 10, totalPriceCents: 12000, isPopular: true },
        { name: 'Combo 25 Cotas', quantity: 25, totalPriceCents: 27500, isPopular: false },
      ],
    },
    {
      title: 'PlayStation 5 Slim + 2 Controles DualSense',
      slug: 'playstation-5-slim-dualsense',
      description:
        'Ação especial gamer! Leve para casa um PlayStation 5 Slim 1TB Edição com leitor de disco + 2 controles DualSense originais + entrega grátis para todo o Brasil.',
      prizeDescription:
        '1x Console PS5 Slim 1TB + 2x Controles DualSense + Frete Grátis ou R$ 4.000,00 no PIX.',
      imageUrl:
        'https://images.unsplash.com/photo-1606813907291-d86efa9b94db?auto=format&fit=crop&w=1000&q=80',
      ticketPriceCents: 500,
      totalTickets: 500,
      minTicketsPerOrder: 1,
      maxTicketsPerOrder: 100,
      status: RaffleStatus.ACTIVE,
      drawDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      packages: [
        { name: 'Pacote 10 Cotas', quantity: 10, totalPriceCents: 4500, isPopular: false },
        { name: 'Pacote 25 Cotas', quantity: 25, totalPriceCents: 10000, isPopular: true },
        { name: 'Pacote 50 Cotas', quantity: 50, totalPriceCents: 18500, isPopular: false },
      ],
    },
  ];

  for (const r of sampleRaffles) {
    const existing = await prisma.raffle.findUnique({ where: { slug: r.slug } });
    if (!existing) {
      await prisma.raffle.create({
        data: {
          title: r.title,
          slug: r.slug,
          description: r.description,
          prizeDescription: r.prizeDescription,
          imageUrl: r.imageUrl,
          ticketPriceCents: r.ticketPriceCents,
          totalTickets: r.totalTickets,
          minTicketsPerOrder: r.minTicketsPerOrder,
          maxTicketsPerOrder: r.maxTicketsPerOrder,
          status: r.status,
          drawDate: r.drawDate,
          packages: {
            create: r.packages,
          },
        },
      });
    }
  }

  console.log(`Seed concluído! Admin: ${adminEmail}`);
}

main()
  .catch((err) => {
    console.error('Erro ao executar seed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
