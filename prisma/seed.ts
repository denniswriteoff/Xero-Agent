import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

function randomEmail(): string {
  const id = Math.random().toString(36).slice(2, 10);
  return `seed_${id}@example.com`;
}

async function main() {
  // Create Jamie Bryant with provided encoded password
  const jamiePasswordHash = '$2b$10$2R7.LjOZdep6TY5/uvIQi.auWSYyql0nc5cufkyTJcChUQi6Muw7y';
  
  const jamie = await prisma.user.create({
    data: {
      name: 'Jamie Bryant',
      email: 'jamie.bryant@autoparts.uk.com',
      passwordHash: jamiePasswordHash,
    },
  });

  // Create Nick Edwards with encoded password
  const nickPassword = 'change_me_admin';
  const nickPasswordHash = await bcrypt.hash(nickPassword, 10);
  
  const nick = await prisma.user.create({
    data: {
      name: 'Nick Edwards',
      email: 'nick.edwards@autoparts.uk.com',
      passwordHash: nickPasswordHash,
    },
  });

  console.log('\nSeeded users:');
  console.log('Jamie Bryant:', { email: jamie.email, id: jamie.id });
  console.log('Nick Edwards:', { email: nick.email, password: nickPassword, id: nick.id });
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });


