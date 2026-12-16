import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Prisma, Role } from '@prisma/client';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';
import { CreateTechnicianDto } from './dto/create-technician.dto';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  async register(dto: RegisterDto) {
    const existing = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });
    if (existing) {
      throw new ConflictException('Email is already registered');
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);
    const user = await this.prisma.user.create({
      data: {
        email: dto.email,
        passwordHash,
        name: dto.name,
        ward: dto.ward,
      },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        technicianId: true,
        ward: true,
        createdAt: true,
      },
    });

    return this.signToken(user.id, user.email, user.role, user);
  }

  async createTechnician(dto: CreateTechnicianDto) {
    const existing = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });
    if (existing) {
      throw new ConflictException('Email is already registered');
    }

    try {
      return await this.prisma.user.create({
        data: {
          email: dto.email,
          passwordHash: await bcrypt.hash(dto.password, 10),
          name: dto.name,
          role: Role.TECHNICIAN,
          ward: dto.ward,
        },
        select: {
          id: true,
          technicianId: true,
          email: true,
          name: true,
          role: true,
          ward: true,
          createdAt: true,
        },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('Email is already registered');
      }
      throw error;
    }
  }

  findTechnicians() {
    return this.prisma.user.findMany({
      where: { role: Role.TECHNICIAN },
      select: {
        id: true,
        technicianId: true,
        email: true,
        name: true,
        role: true,
        ward: true,
        createdAt: true,
      },
      orderBy: { name: 'asc' },
    });
  }

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });
    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const valid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const safeUser = {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      technicianId: user.technicianId,
      ward: user.ward,
      createdAt: user.createdAt,
    };

    return this.signToken(user.id, user.email, user.role, safeUser);
  }

  private async signToken(
    userId: string,
    email: string,
    role: string,
    user: Record<string, unknown>,
  ) {
    const accessToken = await this.jwtService.signAsync({
      sub: userId,
      email,
      role,
    });
    return { accessToken, user };
  }
}