import {PrismaClient,Role} from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';

const prisma = new PrismaClient();
const rl = createInterface({ input: stdin, output: stdout });

async function main() {
  const databaseUrl = process.env.DATABASE_URL;
  const password = process.env.ACCOUNT_PASSWORD;

  if (!databaseUrl || !password) {
    throw new Error('Set DATABASE_URL and ACCOUNT_PASSWORD first.');
  }
  if (password.length < 12) {
    throw new Error('Use a password of at least 12 characters.');
  }

  let databaseHost: string;
  try {
    databaseHost = new URL(databaseUrl).hostname;
  } catch {
    throw new Error('DATABASE_URL is not valid. Check the URL in Render.');
  }

  console.log(`Database host: ${databaseHost}`);
  const confirm = await rl.question(
    'Check that this is your Render database, then type CREATE: ',
  );
  if (confirm !== 'CREATE') {
    throw new Error('Cancelled. No account was created.');
  }

  const email = (await rl.question('Account email: ')).trim().toLowerCase();
  const name = (await rl.question('Name: ')).trim();
  const ward = (await rl.question('Ward: ')).trim();
  const roleInput = (await rl.question('Role (ADMIN or TECHNICIAN): '))
    .trim()
    .toUpperCase();

  const role =
    roleInput === 'ADMIN'
      ? Role.ADMIN
      : roleInput === 'TECHNICIAN'
        ? Role.TECHNICIAN
        : null;

  if (!email.includes('@') || !name || !ward || !role) {
    throw new Error('Enter a valid email, name, ward, and role.');
  }

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    throw new Error(`An account already exists for ${email}; nothing changed.`);
  }

  await prisma.user.create({
    data: {
      email,
      name,
      ward,
      role,
      passwordHash: await bcrypt.hash(password, 10),
    },
  });

  console.log(`Created ${role} account for ${email}.`);
}

main()
  .catch((error: unknown) => {
    console.error('Provisioning failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    rl.close();
    await prisma.$disconnect();
  });