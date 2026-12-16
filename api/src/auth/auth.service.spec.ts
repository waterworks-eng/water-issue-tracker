import { ConflictException } from '@nestjs/common';
import { Role } from '@prisma/client';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  const prismaMock = {
    user: {
      findUnique: jest.fn(),
      create: jest.fn(),
      findMany: jest.fn(),
    },
  };
  const jwtMock = { signAsync: jest.fn() };
  let service: AuthService;

  beforeEach(() => {
    jest.clearAllMocks();
    prismaMock.user.findUnique.mockResolvedValue(null);
    prismaMock.user.create.mockResolvedValue({
      id: 'user-uuid',
      email: 'citizen@example.com',
      name: 'Test Citizen',
      role: Role.CITIZEN,
      technicianId: null,
      ward: 'Galbet',
      createdAt: new Date('2026-12-08T00:00:00.000Z'),
    });
    jwtMock.signAsync.mockResolvedValue('signed-token');
    service = new AuthService(
      prismaMock as unknown as PrismaService,
      jwtMock as unknown as JwtService,
    );
  });

  it('registers a citizen with a hashed password and returns a token', async () => {
    const result = await service.register({
      name: 'Test Citizen',
      email: 'citizen@example.com',
      password: 'secure-password',
      ward: 'Galbet',
    });
    const createArgs = prismaMock.user.create.mock.calls[0][0];

    expect(await bcrypt.compare('secure-password', createArgs.data.passwordHash))
      .toBe(true);
    expect(createArgs.data.role).toBeUndefined();
    expect(createArgs.select.passwordHash).toBeUndefined();
    expect(result).toEqual(
      expect.objectContaining({ accessToken: 'signed-token' }),
    );
    expect(result.user).not.toHaveProperty('passwordHash');
  });

  it('rejects registration when the email already exists', async () => {
    prismaMock.user.findUnique.mockResolvedValue({ id: 'existing-user' });

    await expect(
      service.register({
        name: 'Test Citizen',
        email: 'existing@example.com',
        password: 'secure-password',
        ward: 'Galbet',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prismaMock.user.create).not.toHaveBeenCalled();
  });

  it('authenticates valid credentials without exposing the password hash', async () => {
    const passwordHash = await bcrypt.hash('secure-password', 4);
    prismaMock.user.findUnique.mockResolvedValue({
      id: 'user-uuid',
      email: 'citizen@example.com',
      name: 'Test Citizen',
      role: Role.CITIZEN,
      technicianId: null,
      ward: 'Galbet',
      passwordHash,
      createdAt: new Date('2026-12-08T00:00:00.000Z'),
    });

    const result = await service.login({
      email: 'citizen@example.com',
      password: 'secure-password',
    });

    expect(result.accessToken).toBe('signed-token');
    expect(result.user).not.toHaveProperty('passwordHash');
  });

  it('returns the same unauthorized error for an unknown account and wrong password', async () => {
    await expect(
      service.login({ email: 'missing@example.com', password: 'bad-password' }),
    ).rejects.toMatchObject({ status: 401, message: 'Invalid credentials' });

    const passwordHash = await bcrypt.hash('correct-password', 4);
    prismaMock.user.findUnique.mockResolvedValue({
      id: 'user-uuid',
      email: 'citizen@example.com',
      passwordHash,
    });

    await expect(
      service.login({
        email: 'citizen@example.com',
        password: 'bad-password',
      }),
    ).rejects.toMatchObject({ status: 401, message: 'Invalid credentials' });
    expect(jwtMock.signAsync).not.toHaveBeenCalled();
  });

  it('creates a technician and returns the generated technician ID', async () => {
    const createdAt = new Date('2026-12-08T00:00:00.000Z');
    const createdUser = {
      id: 'user-uuid',
      technicianId: 'TECH-0001',
      email: 'tech@example.com',
      name: 'Test Technician',
      role: Role.TECHNICIAN,
      ward: 'Galbet',
      createdAt,
    };
    prismaMock.user.create.mockResolvedValue(createdUser);

    const result = await service.createTechnician({
      name: 'Test Technician',
      email: 'tech@example.com',
      password: 'secure-password',
      ward: 'Galbet',
    });

    expect(result).toEqual(createdUser);
    expect(prismaMock.user.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          email: 'tech@example.com',
          role: Role.TECHNICIAN,
          passwordHash: expect.any(String),
        }),
        select: expect.objectContaining({ technicianId: true }),
      }),
    );
    const createData = prismaMock.user.create.mock.calls[0][0].data;
    expect(createData.passwordHash).not.toBe('secure-password');
  });

  it('rejects duplicate email addresses', async () => {
    prismaMock.user.findUnique.mockResolvedValue({ id: 'existing-user' });

    await expect(
      service.createTechnician({
        name: 'Test Technician',
        email: 'existing@example.com',
        password: 'secure-password',
        ward: 'Galbet',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prismaMock.user.create).not.toHaveBeenCalled();
  });

  it('lists only technician accounts without password hashes', async () => {
    const technicians = [
      {
        id: 'user-tech',
        technicianId: 'TECH-0001',
        email: 'tech@example.com',
        name: 'Test Technician',
        role: Role.TECHNICIAN,
        ward: 'Galbet',
      },
    ];
    prismaMock.user.findMany.mockResolvedValue(technicians);

    await expect(service.findTechnicians()).resolves.toEqual(technicians);
    expect(prismaMock.user.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { role: Role.TECHNICIAN },
        select: expect.not.objectContaining({ passwordHash: true }),
      }),
    );
  });
});
