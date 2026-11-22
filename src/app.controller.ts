import { Controller, Get, Res } from '@nestjs/common';
import type { Response } from 'express';
import { ObservabilityService } from '@modules/shared';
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
  async getMetrics(@Res() res: Response): Promise<void> {
    res.setHeader('Content-Type', this.observability.contentType());
    res.send(await this.observability.prometheusMetrics());
  }
}
