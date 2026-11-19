import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
} from '@nestjs/common';
import {
  IPlatformAdminQueryPort,
  type CurrentUserPayload,
} from '@modules/shared';

@Injectable()
export class PlatformSuperAdminGuard implements CanActivate {
  constructor(
    @Inject(IPlatformAdminQueryPort)
    private readonly platformAdminQueryPort: IPlatformAdminQueryPort,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const user = request.user as CurrentUserPayload | undefined;
    const userId = user?.userId ?? user?.sub;

    if (!userId) {
      throw new ForbiddenException('Authenticated user identity is required');
    }

    const isSuperAdmin =
      await this.platformAdminQueryPort.isPlatformSuperAdmin(userId);
    if (!isSuperAdmin) {
      throw new ForbiddenException(
        'Platform super-admin privileges are required for this action',
      );
    }

    return true;
  }
}
