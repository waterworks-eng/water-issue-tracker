import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RolesGuard } from './roles.guard';

describe('RolesGuard', () => {
  const reflector = {
    getAllAndOverride: jest.fn(),
  };
  const makeContext = (role?: string) =>
    ({
      getHandler: jest.fn(),
      getClass: jest.fn(),
      switchToHttp: () => ({
        getRequest: () => (role ? { user: { role } } : { user: undefined }),
      }),
    }) as unknown as ExecutionContext;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('allows requests when no role restriction is declared', () => {
    reflector.getAllAndOverride.mockReturnValue(undefined);
    const guard = new RolesGuard(reflector as unknown as Reflector);

    expect(guard.canActivate(makeContext('CITIZEN'))).toBe(true);
  });

  it('allows users whose role is explicitly required', () => {
    reflector.getAllAndOverride.mockReturnValue(['ADMIN']);
    const guard = new RolesGuard(reflector as unknown as Reflector);

    expect(guard.canActivate(makeContext('ADMIN'))).toBe(true);
  });

  it('denies users whose role is not permitted', () => {
    reflector.getAllAndOverride.mockReturnValue(['ADMIN']);
    const guard = new RolesGuard(reflector as unknown as Reflector);

    expect(guard.canActivate(makeContext('CITIZEN'))).toBe(false);
    expect(guard.canActivate(makeContext())).toBe(false);
  });
});
