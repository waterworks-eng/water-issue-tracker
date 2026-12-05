import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';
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
        ward: true,
        createdAt: true,
      },
    });

    return this.signToken(user.id, user.email, user.role, user);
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