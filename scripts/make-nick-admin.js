const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function makeNickAdmin() {
  try {
    const updatedUser = await prisma.user.update({
      where: {
        email: 'nick.edwards@autoparts.uk.com'
      },
      data: {
        isAdmin: true
      }
    });

    console.log('✅ Successfully updated Nick Edwards to admin role:');
    console.log({
      id: updatedUser.id,
      name: updatedUser.name,
      email: updatedUser.email,
      isAdmin: updatedUser.isAdmin
    });
  } catch (error) {
    if (error.code === 'P2025') {
      console.error('❌ User with email nick.edwards@autoparts.uk.com not found');
    } else {
      console.error('❌ Error updating user:', error.message);
    }
  } finally {
    await prisma.$disconnect();
  }
}

makeNickAdmin();
