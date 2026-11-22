import { Controller, Get } from '@nestjs/common';
import { ObservabilityService, ObservabilitySnapshot } from '@modules/shared';
import { AppService } from './app.service';

@Controller()
export class AppController {
  constructor(
    private readonly appService: AppService,
    private readonly observability: ObservabilityService,
  ) {}

  @Get()
  getHello(): string {
    return this.appService.getHello();
  }

  @Get('health')
  getHealth(): { status: string; timestamp: string } {
    return this.appService.getHealth();
  }

  @Get('metrics')
  getMetrics(): ObservabilitySnapshot {
    return this.observability.snapshot();
  }
}
