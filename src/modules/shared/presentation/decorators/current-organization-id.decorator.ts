import { createParamDecorator, ExecutionContext } from '@nestjs/common';

export const CurrentOrganizationId = createParamDecorator(
  (_data: undefined, ctx: ExecutionContext): string | undefined => {
    const request = ctx.switchToHttp().getRequest();
    return (
      (request.organizationId as string | undefined) ??
      (request.params?.organizationId as string | undefined) ??
      (request.params?.orgId as string | undefined) ??
      (request.query?.orgId as string | undefined) ??
      (request.body?.orgId as string | undefined) ??
      (request.headers?.['x-organization-id'] as string | undefined) ??
      (request.headers?.['x-org-id'] as string | undefined)
    );
  },
);
