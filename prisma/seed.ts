import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {

  // Create Nick Edwards with encoded password
  const nickPassword = 'change_me_admin';
  const nickPasswordHash = await bcrypt.hash(nickPassword, 10);
  
  const nick = await prisma.user.create({
    data: {
      name: 'Pavlo Ivashchenko',
      email: 'admim@admin.com',
      passwordHash: nickPasswordHash,
      isAdmin: true,
    },
  });

  console.log('\nSeeded users:');
  console.log('Pavlo Ivashchenko:', { email: nick.email, password: nickPassword, id: nick.id });
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });


